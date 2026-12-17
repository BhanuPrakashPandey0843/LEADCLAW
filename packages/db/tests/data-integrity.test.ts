import { LEAD_STATUSES, LEAD_TRANSITIONS } from "@leadclaw/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase, rolledBack, type TestDatabase } from "./support/database";
import { HASH, IDS, seedDatabase } from "./support/fixtures";

/**
 * Rules the database enforces on its own, so they hold even when application code is
 * wrong. Every write runs inside a transaction that is rolled back, so tests stay
 * isolated from each other.
 */

const ADMIN_URL = process.env.TEST_DATABASE_URL;
const suite = ADMIN_URL ? describe : describe.skip;

const INSERT_SENT_OUTREACH = `
  insert into outreach_messages
    (tenant_id, lead_id, contact_id, channel, sequence_step, status, body, content_hash,
     profile_version, idempotency_key, approved_by, approved_at)
  values ($1, $2, $3, 'email', 0, 'sent', 'body', $4, 1, $5, $6, now())
`;

const INSERT_DRAFT_OUTREACH = `
  insert into outreach_messages
    (tenant_id, lead_id, contact_id, channel, sequence_step, status, body, content_hash,
     profile_version, idempotency_key)
  values ($1, $2, $3, 'email', 0, 'draft', 'body', $4, 1, $5)
`;

suite("data integrity (constraints and triggers)", () => {
  let handle: TestDatabase | undefined;

  const db = () => {
    if (!handle) throw new Error("test database is not ready");
    return handle.client;
  };

  beforeAll(async () => {
    handle = await createTestDatabase(ADMIN_URL ?? "");
    await seedDatabase(handle.client);
  }, 120_000);

  afterAll(async () => {
    await handle?.close();
  });

  describe("tenant boundaries hold even for the worker", () => {
    it("refuses a contact that points at another tenant's company", async () => {
      await expect(
        rolledBack(db(), () =>
          db().query(
            `insert into contacts (tenant_id, company_id, email, contact_source_url, contact_key)
             values ($1, $2, 'x@acme.example', 'https://acme.example/contact', 'cross-tenant')`,
            [IDS.tenantA, IDS.companyB],
          ),
        ),
      ).rejects.toThrow(/foreign key/);
    });

    it("refuses an approval recorded by a member of another tenant", async () => {
      await expect(
        rolledBack(db(), () =>
          db().query(
            `insert into outreach_messages
               (tenant_id, lead_id, contact_id, channel, status, body, content_hash, profile_version,
                idempotency_key, approved_by, approved_at)
             values ($1, $2, $3, 'email', 'approved', 'body', $4, 1, 'cross-approval', $5, now())`,
            [IDS.tenantA, IDS.leadA1, IDS.contactA, HASH, IDS.ownerB],
          ),
        ),
      ).rejects.toThrow(/foreign key/);
    });
  });

  describe("raw posts keep their provenance", () => {
    it("refuses to change the source URL", async () => {
      await expect(
        rolledBack(db(), () =>
          db().query("update raw_posts set source_url = 'https://evil.example/x' where id = $1", [IDS.rawA1]),
        ),
      ).rejects.toThrow(/immutable/);
    });

    it("refuses to change the discovery time", async () => {
      await expect(
        rolledBack(db(), () =>
          db().query("update raw_posts set discovered_at = now() - interval '1 year' where id = $1", [IDS.rawA1]),
        ),
      ).rejects.toThrow(/immutable/);
    });

    it("still allows the availability to be updated", async () => {
      const result = await rolledBack(db(), () =>
        db().query("update raw_posts set availability = 'gone' where id = $1", [IDS.rawA1]),
      );
      expect(result.rowCount).toBe(1);
    });

    it("keeps one copy of each source item per tenant and source", async () => {
      const duplicate = `
        insert into raw_posts (tenant_id, source_id, source_item_id, source_url, text_hash, purge_after)
        values ($1, $2, '1', 'https://news.ycombinator.com/item?id=1', $3, now() + interval '1 day')
      `;
      await rolledBack(db(), async () => {
        await expect(db().query(duplicate, [IDS.tenantA, IDS.sourceA, HASH])).rejects.toThrow(/duplicate key/);
      });
      const ignored = await rolledBack(db(), () =>
        db().query(`${duplicate} on conflict (tenant_id, source_id, source_item_id) do nothing`, [
          IDS.tenantA,
          IDS.sourceA,
          HASH,
        ]),
      );
      expect(ignored.rowCount).toBe(0);
    });
  });

  describe("lead status moves", () => {
    it("requires every new lead to start as discovered", async () => {
      await expect(
        rolledBack(db(), () =>
          db().query(
            "insert into leads (tenant_id, group_key, source_url, status) values ($1, 'hn:late', 'https://example.com/y', 'won')",
            [IDS.tenantA],
          ),
        ),
      ).rejects.toThrow(/must start as discovered/);
    });

    it("refuses a move the state machine does not allow", async () => {
      await expect(
        rolledBack(db(), () => db().query("update leads set status = 'won' where id = $1", [IDS.leadA2])),
      ).rejects.toThrow(/illegal lead status change/);
    });

    it("allows a move the state machine allows", async () => {
      const result = await rolledBack(db(), () =>
        db().query("update leads set status = 'qualified' where id = $1", [IDS.leadA2]),
      );
      expect(result.rowCount).toBe(1);
    });

    it("keeps the database's allowed moves identical to the core state machine", async () => {
      const { rows } = await db().query<{ from_status: string; to_status: string }>(
        "select from_status, to_status from app.lead_status_transitions",
      );
      const inDatabase = rows.map((r) => `${r.from_status}->${r.to_status}`).sort();
      const inCore = LEAD_STATUSES.flatMap((from) => LEAD_TRANSITIONS[from].map((to) => `${from}->${to}`)).sort();
      expect(inDatabase).toEqual(inCore);
    });

    it("keeps the database's status list identical to the core status list", async () => {
      const { rows } = await db().query<{ definition: string }>(`
        select pg_get_constraintdef(c.oid) as definition
        from pg_constraint c
        where c.conrelid = 'public.leads'::regclass
          and c.conname = 'leads_status_check'
      `);
      expect(rows).toHaveLength(1);
      const allowed = [...(rows[0]?.definition ?? "").matchAll(/'([a-z_]+)'/g)].map((m) => m[1] ?? "").sort();
      expect(allowed).toEqual([...LEAD_STATUSES].sort());
    });
  });

  describe("outreach can never skip approval or send twice", () => {
    it("refuses a message marked sent that nobody approved", async () => {
      await expect(
        rolledBack(db(), () =>
          db().query(
            `insert into outreach_messages
               (tenant_id, lead_id, contact_id, channel, status, body, content_hash, profile_version, idempotency_key)
             values ($1, $2, $3, 'email', 'sent', 'body', $4, 1, 'unapproved-send')`,
            [IDS.tenantA, IDS.leadA2, IDS.contactA, HASH],
          ),
        ),
      ).rejects.toThrow(/outreach_approval_required/);
    });

    it("allows drafts alongside one live message, then refuses a second live message", async () => {
      await rolledBack(db(), async () => {
        await db().query(INSERT_DRAFT_OUTREACH, [IDS.tenantA, IDS.leadA2, IDS.contactA, HASH, "draft-2"]);
        await db().query(INSERT_SENT_OUTREACH, [IDS.tenantA, IDS.leadA2, IDS.contactA, HASH, "first-send", IDS.ownerA]);
        await expect(
          db().query(INSERT_SENT_OUTREACH, [IDS.tenantA, IDS.leadA2, IDS.contactA, HASH, "second-send", IDS.ownerA]),
        ).rejects.toThrow(/outreach_at_most_once/);
      });
    });
  });

  describe("scores stay in range and explainable", () => {
    const INSERT_SCORE = `
      insert into lead_scores (tenant_id, lead_id, total, raw_total, cap, tier, factors, scoring_version)
      values ($1, $2, $3, $4, $5, 'high', '[]', '1.0.0')
    `;

    it("refuses a score above 100", async () => {
      await expect(
        rolledBack(db(), () => db().query(INSERT_SCORE, [IDS.tenantA, IDS.leadA2, 101, 101, 100])),
      ).rejects.toThrow(/check constraint/);
    });

    it("refuses a stored total that is not the lower of the raw total and the cap", async () => {
      await expect(
        rolledBack(db(), () => db().query(INSERT_SCORE, [IDS.tenantA, IDS.leadA2, 90, 62, 100])),
      ).rejects.toThrow(/lead_scores_total_is_capped/);
    });

    it("refuses to rewrite or delete a score record", async () => {
      await expect(
        rolledBack(db(), () => db().query("update lead_scores set total = 1 where lead_id = $1", [IDS.leadA1])),
      ).rejects.toThrow(/append-only/);
      await expect(
        rolledBack(db(), () => db().query("delete from lead_scores where lead_id = $1", [IDS.leadA1])),
      ).rejects.toThrow(/append-only/);
    });
  });

  describe("the audit trail is append-only, even for the owner", () => {
    it.each([
      ["update", "update activity_logs set action = 'edited'"],
      ["delete", "delete from activity_logs"],
      ["truncate", "truncate activity_logs"],
    ])("refuses %s on activity_logs", async (_label, sql) => {
      await expect(rolledBack(db(), () => db().query(sql))).rejects.toThrow(/append-only/);
    });
  });

  describe("contacts come only from reachable, sourced routes", () => {
    it("refuses a contact with no email, X handle or LinkedIn URL", async () => {
      await expect(
        rolledBack(db(), () =>
          db().query(
            `insert into contacts (tenant_id, contact_source_url, contact_key)
             values ($1, 'https://acme.example/team', 'no-route')`,
            [IDS.tenantA],
          ),
        ),
      ).rejects.toThrow(/contacts_has_route/);
    });

    it("refuses a contact without the page it was found on", async () => {
      await expect(
        rolledBack(db(), () =>
          db().query(
            `insert into contacts (tenant_id, email, contact_source_url, contact_key)
             values ($1, 'hr@acme.example', null, 'no-source')`,
            [IDS.tenantA],
          ),
        ),
      ).rejects.toThrow(/null value/);
    });
  });

  describe("profile facts must be confirmed before the AI may cite them", () => {
    it("refuses a fact that has not been confirmed", async () => {
      await expect(
        rolledBack(db(), () =>
          db().query(
            `insert into profile_facts (tenant_id, profile_id, fact_id, kind, statement, confirmed_at)
             values ($1, $2, 'react-apps', 'skill', 'Built React apps', null)`,
            [IDS.tenantA, IDS.profileA],
          ),
        ),
      ).rejects.toThrow(/null value/);
    });

    it("allows only one active profile version per user", async () => {
      await expect(
        rolledBack(db(), () =>
          db().query(
            "insert into user_profiles (tenant_id, user_id, version, is_active) values ($1, $2, 2, true)",
            [IDS.tenantA, IDS.ownerA],
          ),
        ),
      ).rejects.toThrow(/user_profiles_one_active_per_user/);
    });
  });

  describe("settings and lists", () => {
    it("keeps the search window between 1 and 720 hours", async () => {
      await expect(
        rolledBack(db(), () =>
          db().query(
            "insert into search_queries (tenant_id, name, phrases, max_age_hours) values ($1, 'too old', array['x'], 0)",
            [IDS.tenantA],
          ),
        ),
      ).rejects.toThrow(/check constraint/);
    });

    it("stores each opt-out only once per tenant", async () => {
      await expect(
        rolledBack(db(), () =>
          db().query(
            "insert into suppression_lists (tenant_id, kind, value_hash, reason, source) values ($1, 'email', $2, 'manual', 'again')",
            [IDS.tenantA, HASH],
          ),
        ),
      ).rejects.toThrow(/duplicate key/);
    });
  });

  describe("hot queries have their indexes", () => {
    it("creates the indexes the lead list, approval queue, scheduler and audit view depend on", async () => {
      const { rows } = await db().query<{ indexname: string }>(
        "select indexname from pg_indexes where schemaname = 'public'",
      );
      const present = new Set(rows.map((r) => r.indexname));
      const required = [
        "leads_ranking_idx",
        "leads_status_idx",
        "raw_posts_recent_idx",
        "outreach_at_most_once",
        "outreach_queue_idx",
        "follow_ups_due_idx",
        "user_profiles_one_active_per_user",
        "activity_logs_tenant_time_idx",
        "lead_scores_lead_idx",
      ];
      for (const name of required) {
        expect(present.has(name), `missing index ${name}`).toBe(true);
      }
    });
  });
});
