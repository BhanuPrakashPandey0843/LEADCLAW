import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asRole, createTestDatabase, type TestDatabase } from "./support/database";
import { IDS, seedDatabase } from "./support/fixtures";

/**
 * Who can see and change what, checked through the same roles the app uses. The
 * browser role is `authenticated` with a user id; the worker is `service_role`.
 * Set TEST_DATABASE_URL to an admin connection string to run these tests.
 */

const ADMIN_URL = process.env.TEST_DATABASE_URL;
const suite = ADMIN_URL ? describe : describe.skip;

suite("tenant isolation (row level security and grants)", () => {
  let handle: TestDatabase | undefined;

  const db = () => {
    if (!handle) throw new Error("test database is not ready");
    return handle.client;
  };

  /** Rows a signed-in user sees through the browser role. */
  const rowsAs = <T extends object>(userId: string | null, sql: string, params: unknown[] = []): Promise<T[]> =>
    asRole(db(), "authenticated", userId, async () => (await db().query<T>(sql, params)).rows);

  beforeAll(async () => {
    handle = await createTestDatabase(ADMIN_URL ?? "");
    await seedDatabase(handle.client);
  }, 120_000);

  afterAll(async () => {
    await handle?.close();
  });

  describe("every table is protected", () => {
    it("enables row level security on every table in public", async () => {
      const { rows } = await db().query<{ relname: string }>(`
        select c.relname
        from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
      `);
      expect(rows.map((r) => r.relname)).toEqual([]);
    });

    it("gives every table that holds tenant data at least one policy", async () => {
      const { rows } = await db().query<{ relname: string }>(`
        select c.relname
        from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind = 'r'
          and exists (
            select 1 from pg_attribute a
            where a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped
          )
          and not exists (select 1 from pg_policy p where p.polrelid = c.oid)
      `);
      expect(rows.map((r) => r.relname)).toEqual([]);
    });

    it("gives the anonymous role no privileges on any public table", async () => {
      const { rows } = await db().query<{ relname: string }>(`
        select c.relname
        from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind = 'r'
          and (
            has_table_privilege('anon', c.oid, 'select')
            or has_table_privilege('anon', c.oid, 'insert')
            or has_table_privilege('anon', c.oid, 'update')
            or has_table_privilege('anon', c.oid, 'delete')
          )
      `);
      expect(rows.map((r) => r.relname)).toEqual([]);
    });
  });

  describe("a signed-in user sees only their own tenant", () => {
    it("lists only their own tenant's leads", async () => {
      const rows = await rowsAs<{ tenant_id: string }>(IDS.ownerA, "select tenant_id from leads");
      expect(rows).toHaveLength(2);
      expect(rows.every((r) => r.tenant_id === IDS.tenantA)).toBe(true);
    });

    it("lists the other tenant's leads for the other tenant's owner", async () => {
      const rows = await rowsAs<{ tenant_id: string }>(IDS.ownerB, "select tenant_id from leads");
      expect(rows).toHaveLength(1);
      expect(rows.every((r) => r.tenant_id === IDS.tenantB)).toBe(true);
    });

    it("returns nothing when another tenant's lead is requested by id", async () => {
      const rows = await rowsAs(IDS.ownerA, "select id from leads where id = $1", [IDS.leadB1]);
      expect(rows).toEqual([]);
    });

    it("lists only the users of their own tenant", async () => {
      const rows = await rowsAs<{ email: string }>(IDS.ownerA, "select email from users order by email");
      expect(rows.map((r) => r.email)).toEqual(["member-a@example.com", "owner-a@example.com"]);
    });

    it("gives a user with no membership no data at all", async () => {
      expect(await rowsAs(IDS.orphan, "select id from leads")).toEqual([]);
      expect(await rowsAs(IDS.orphan, "select id from tenants")).toEqual([]);
    });
  });

  describe("a signed-in user cannot write into another tenant", () => {
    it("refuses to create a lead in another tenant", async () => {
      await expect(
        asRole(db(), "authenticated", IDS.ownerA, () =>
          db().query(
            "insert into leads (tenant_id, group_key, source_url) values ($1, 'hn:999', 'https://example.com/x')",
            [IDS.tenantB],
          ),
        ),
      ).rejects.toThrow(/row-level security/);
    });

    it("cannot change another tenant's lead", async () => {
      const result = await asRole(db(), "authenticated", IDS.ownerA, () =>
        db().query("update leads set group_key = 'hijacked' where id = $1", [IDS.leadB1]),
      );
      expect(result.rowCount).toBe(0);

      const check = await db().query<{ group_key: string }>("select group_key from leads where id = $1", [
        IDS.leadB1,
      ]);
      expect(check.rows[0]?.group_key).toBe("hn:3");
    });

    it("cannot delete another tenant's search query", async () => {
      const result = await asRole(db(), "authenticated", IDS.ownerA, () =>
        db().query("delete from search_queries where id = $1", [IDS.searchB]),
      );
      expect(result.rowCount).toBe(0);
    });

    it("cannot move themselves into another tenant", async () => {
      await expect(
        asRole(db(), "authenticated", IDS.ownerA, () =>
          db().query("update users set tenant_id = $1 where id = $2", [IDS.tenantB, IDS.ownerA]),
        ),
      ).rejects.toThrow(/permission denied/);
    });

    it("cannot create a profile in another member's name", async () => {
      await expect(
        asRole(db(), "authenticated", IDS.ownerA, () =>
          db().query("insert into user_profiles (tenant_id, user_id, version) values ($1, $2, 2)", [
            IDS.tenantA,
            IDS.memberA,
          ]),
        ),
      ).rejects.toThrow(/row-level security/);
    });

    it("cannot record an approval in another member's name", async () => {
      await expect(
        asRole(db(), "authenticated", IDS.ownerA, () =>
          db().query(
            "update outreach_messages set status = 'approved', approved_by = $1, approved_at = now() where id = $2",
            [IDS.memberA, IDS.outreachA],
          ),
        ),
      ).rejects.toThrow(/row-level security/);
    });

    it("lets the owner approve a message in their own name", async () => {
      const result = await asRole(db(), "authenticated", IDS.ownerA, () =>
        db().query(
          "update outreach_messages set status = 'approved', approved_by = $1, approved_at = now() where id = $2",
          [IDS.ownerA, IDS.outreachA],
        ),
      );
      expect(result.rowCount).toBe(1);
    });
  });

  describe("sensitive data stays hidden from the browser role", () => {
    it("never lets a user read an encrypted source token", async () => {
      await expect(
        asRole(db(), "authenticated", IDS.ownerA, () => db().query("select encrypted_token from source_connections")),
      ).rejects.toThrow(/permission denied/);
    });

    it("still lets a user see that a connection exists", async () => {
      const rows = await rowsAs<{ account: string }>(IDS.ownerA, "select account from source_connections");
      expect(rows).toEqual([{ account: "owner-a@example.com" }]);
    });

    it("hides the worker heartbeat table from every user", async () => {
      await expect(rowsAs(IDS.ownerA, "select worker_id from worker_heartbeats")).rejects.toThrow(
        /permission denied/,
      );
    });

    it("stops a user deleting an opt-out record", async () => {
      await expect(
        asRole(db(), "authenticated", IDS.ownerA, () => db().query("delete from suppression_lists")),
      ).rejects.toThrow(/permission denied/);
    });

    it("stops a user deleting audit entries", async () => {
      await expect(
        asRole(db(), "authenticated", IDS.ownerA, () => db().query("delete from activity_logs")),
      ).rejects.toThrow(/permission denied/);
    });
  });

  describe("the audit trail records only the user's own actions", () => {
    it("lets a user record an action they took themselves", async () => {
      const result = await asRole(db(), "authenticated", IDS.ownerA, () =>
        db().query(
          "insert into activity_logs (tenant_id, actor_type, actor_id, action, entity_type, entity_id) values ($1, 'user', $2, 'lead.viewed', 'lead', $3)",
          [IDS.tenantA, IDS.ownerA, IDS.leadA1],
        ),
      );
      expect(result.rowCount).toBe(1);
    });

    it("refuses an audit entry forged as the worker", async () => {
      await expect(
        asRole(db(), "authenticated", IDS.ownerA, () =>
          db().query(
            "insert into activity_logs (tenant_id, actor_type, actor_id, action, entity_type, entity_id) values ($1, 'worker', $2, 'lead.sent', 'lead', $3)",
            [IDS.tenantA, IDS.ownerA, IDS.leadA1],
          ),
        ),
      ).rejects.toThrow(/row-level security/);
    });

    it("refuses an audit entry recorded in another member's name", async () => {
      await expect(
        asRole(db(), "authenticated", IDS.ownerA, () =>
          db().query(
            "insert into activity_logs (tenant_id, actor_type, actor_id, action, entity_type, entity_id) values ($1, 'user', $2, 'lead.viewed', 'lead', $3)",
            [IDS.tenantA, IDS.memberA, IDS.leadA1],
          ),
        ),
      ).rejects.toThrow(/row-level security/);
    });
  });

  describe("other roles", () => {
    it("denies the anonymous role access to leads", async () => {
      await expect(asRole(db(), "anon", null, () => db().query("select id from leads"))).rejects.toThrow(
        /permission denied/,
      );
    });

    it("lets the worker's service role see every tenant", async () => {
      const rows = await asRole(db(), "service_role", null, async () => {
        const result = await db().query<{ tenant_id: string }>("select tenant_id from leads");
        return result.rows;
      });
      expect(rows).toHaveLength(3);
    });
  });
});
