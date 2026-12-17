import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asRole, createTestDatabase, type TestDatabase } from "./support/database";
import { IDS, seedDatabase } from "./support/fixtures";

/**
 * Sign-in workspaces, atomic profile versions and session-based tenant defaults. Every
 * call runs as the browser role inside a transaction that is rolled back.
 */

const ADMIN_URL = process.env.TEST_DATABASE_URL;
const suite = ADMIN_URL ? describe : describe.skip;

const PROFILE = {
  headline: "Full-stack developer",
  availability: "Part-time",
  minBudgetAmount: 500,
  minBudgetCurrency: "USD",
  countries: ["IN"],
  tone: "Direct",
  signature: "Asha, LeadClaw",
  optOutFooter: "Reply STOP to opt out",
  postalAddress: "12 Example Road, Kolkata",
};

const SERVICES = [
  { category: "Web", skill: "Next.js", level: "expert", portfolioUrl: "https://example.com/work", outcomeText: "" },
  { category: "Commerce", skill: "Shopify", level: null, portfolioUrl: null, outcomeText: "" },
];

suite("sign-in, profile versions and session defaults", () => {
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

  describe("a new sign-in gets its workspace exactly once", () => {
    it("creates the tenant, the owner membership and the default settings", async () => {
      await asRole(db(), "authenticated", IDS.orphan, async () => {
        const created = await db().query<{ id: string }>("select public.ensure_membership() as id");
        const tenantId = created.rows[0]?.id;
        expect(tenantId).toBeTruthy();

        const membership = await db().query<{ tenant_id: string; role: string; email: string }>(
          "select tenant_id, role, email from users where id = $1",
          [IDS.orphan],
        );
        expect(membership.rows).toEqual([{ tenant_id: tenantId, role: "owner", email: "unknown@invalid" }]);

        const settings = await db().query<{ n: number }>(
          "select count(*)::int as n from user_settings where tenant_id = $1",
          [tenantId],
        );
        expect(settings.rows[0]?.n).toBe(1);
      });
    });

    it("returns the same tenant when called again", async () => {
      await asRole(db(), "authenticated", IDS.orphan, async () => {
        const first = await db().query<{ id: string }>("select public.ensure_membership() as id");
        const second = await db().query<{ id: string }>("select public.ensure_membership() as id");
        expect(second.rows[0]?.id).toBe(first.rows[0]?.id);
      });
    });

    it("refuses to create a workspace for nobody", async () => {
      await expect(
        asRole(db(), "authenticated", null, () => db().query("select public.ensure_membership()")),
      ).rejects.toThrow(/not signed in/);
    });
  });

  describe("saving a profile creates a new version atomically", () => {
    it("retires version 1 and makes version 2 the only active one", async () => {
      await asRole(db(), "authenticated", IDS.ownerA, async () => {
        const saved = await db().query<{ id: string }>(
          "select public.save_profile_version($1::jsonb, $2::jsonb) as id",
          [JSON.stringify(PROFILE), JSON.stringify(SERVICES)],
        );
        expect(saved.rows[0]?.id).toBeTruthy();

        const versions = await db().query<{ version: number; is_active: boolean }>(
          "select version, is_active from user_profiles where user_id = $1 order by version",
          [IDS.ownerA],
        );
        expect(versions.rows).toEqual([
          { version: 1, is_active: false },
          { version: 2, is_active: true },
        ]);
      });
    });

    it("stores the services with the new version, not the old one", async () => {
      await asRole(db(), "authenticated", IDS.ownerA, async () => {
        await db().query("select public.save_profile_version($1::jsonb, $2::jsonb)", [
          JSON.stringify(PROFILE),
          JSON.stringify(SERVICES),
        ]);
        const active = await db().query<{ n: number }>(
          `select count(*)::int as n
           from user_services as s
           join user_profiles as p on p.id = s.profile_id
           where p.user_id = $1 and p.is_active`,
          [IDS.ownerA],
        );
        expect(active.rows[0]?.n).toBe(2);
      });
    });

    it("keeps exactly one active version after repeated saves", async () => {
      await asRole(db(), "authenticated", IDS.ownerA, async () => {
        await db().query("select public.save_profile_version($1::jsonb, $2::jsonb)", [
          JSON.stringify(PROFILE),
          JSON.stringify(SERVICES),
        ]);
        await db().query("select public.save_profile_version($1::jsonb, $2::jsonb)", [
          JSON.stringify(PROFILE),
          JSON.stringify(SERVICES),
        ]);
        const result = await db().query<{ active: number; newest: number }>(
          `select count(*) filter (where is_active)::int as active, max(version)::int as newest
           from user_profiles where user_id = $1`,
          [IDS.ownerA],
        );
        expect(result.rows[0]).toEqual({ active: 1, newest: 3 });
      });
    });

    it("leaves another member's profile untouched", async () => {
      await asRole(db(), "authenticated", IDS.ownerA, () =>
        db().query("select public.save_profile_version($1::jsonb, $2::jsonb)", [
          JSON.stringify(PROFILE),
          JSON.stringify(SERVICES),
        ]),
      );
      const other = await db().query<{ version: number; is_active: boolean }>(
        "select version, is_active from user_profiles where user_id = $1",
        [IDS.ownerB],
      );
      expect(other.rows).toEqual([{ version: 1, is_active: true }]);
    });

    it("refuses a save without a signed-in user", async () => {
      await expect(
        asRole(db(), "authenticated", null, () =>
          db().query("select public.save_profile_version($1::jsonb, $2::jsonb)", [
            JSON.stringify(PROFILE),
            JSON.stringify(SERVICES),
          ]),
        ),
      ).rejects.toThrow(/not signed in/);
    });

    it("refuses a payload that is not an object and a list", async () => {
      await expect(
        asRole(db(), "authenticated", IDS.ownerA, () =>
          db().query("select public.save_profile_version($1::jsonb, $2::jsonb)", ["[]", "{}"]),
        ),
      ).rejects.toThrow(/profile must be an object/);
    });
  });

  describe("writes take their tenant from the session", () => {
    it("places a search written without a tenant into the member's own tenant", async () => {
      await asRole(db(), "authenticated", IDS.ownerA, async () => {
        const inserted = await db().query<{ tenant_id: string }>(
          "insert into search_queries (name, phrases) values ('Session default', array['react dev']) returning tenant_id",
        );
        expect(inserted.rows[0]?.tenant_id).toBe(IDS.tenantA);
      });
    });

    it("still refuses a search written into another tenant by hand", async () => {
      await expect(
        asRole(db(), "authenticated", IDS.ownerA, () =>
          db().query(
            "insert into search_queries (tenant_id, name, phrases) values ($1, 'Forged', array['react dev'])",
            [IDS.tenantB],
          ),
        ),
      ).rejects.toThrow(/row-level security/);
    });

    it("leaves the worker without a tenant when it writes with no tenant, instead of guessing one", async () => {
      await expect(
        asRole(db(), "service_role", null, () =>
          db().query("insert into search_queries (name, phrases) values ('Worker', array['react dev'])"),
        ),
      ).rejects.toThrow(/tenant_id/);
    });
  });
});
