import type { Client } from "pg";

/**
 * Fixed fixture data for the database tests: two tenants, each with an owner, plus a
 * second member in tenant A and a user with no membership at all.
 *
 * Every value interpolated into SQL below is a constant defined in this file, never
 * external input.
 */

const id = (suffix: string): string => `00000000-0000-4000-8000-${suffix.padStart(12, "0")}`;

export const IDS = {
  tenantA: id("a0"),
  tenantB: id("b0"),
  ownerA: id("a1"),
  memberA: id("a2"),
  ownerB: id("b1"),
  orphan: id("c1"),
  profileA: id("a10"),
  profileB: id("b10"),
  sourceA: id("a20"),
  sourceB: id("b20"),
  companyA: id("a30"),
  companyB: id("b30"),
  contactA: id("a40"),
  contactB: id("b40"),
  leadA1: id("a50"),
  leadA2: id("a51"),
  leadB1: id("b50"),
  rawA1: id("a60"),
  rawB1: id("b60"),
  searchA: id("a70"),
  searchB: id("b70"),
  outreachA: id("a80"),
} as const;

export const HASH = "a".repeat(64);

export async function seedDatabase(db: Client): Promise<void> {
  await db.query(`
    insert into auth.users (id) values
      ('${IDS.ownerA}'), ('${IDS.memberA}'), ('${IDS.ownerB}'), ('${IDS.orphan}');

    insert into public.tenants (id, name) values
      ('${IDS.tenantA}', 'Tenant A'), ('${IDS.tenantB}', 'Tenant B');

    insert into public.users (id, tenant_id, email, role) values
      ('${IDS.ownerA}', '${IDS.tenantA}', 'owner-a@example.com', 'owner'),
      ('${IDS.memberA}', '${IDS.tenantA}', 'member-a@example.com', 'member'),
      ('${IDS.ownerB}', '${IDS.tenantB}', 'owner-b@example.com', 'owner');

    insert into public.user_profiles (id, tenant_id, user_id, version, is_active, headline) values
      ('${IDS.profileA}', '${IDS.tenantA}', '${IDS.ownerA}', 1, true, 'Full-stack developer'),
      ('${IDS.profileB}', '${IDS.tenantB}', '${IDS.ownerB}', 1, true, 'Shopify developer');

    insert into public.sources (id, tenant_id, source_key, enabled) values
      ('${IDS.sourceA}', '${IDS.tenantA}', 'hacker_news', true),
      ('${IDS.sourceB}', '${IDS.tenantB}', 'hacker_news', true);

    insert into public.source_connections (tenant_id, source_id, account, encrypted_token) values
      ('${IDS.tenantA}', '${IDS.sourceA}', 'owner-a@example.com', decode('0102', 'hex'));

    insert into public.search_queries (id, tenant_id, name, phrases) values
      ('${IDS.searchA}', '${IDS.tenantA}', 'Website builds', array['need a website developer']),
      ('${IDS.searchB}', '${IDS.tenantB}', 'Shopify', array['shopify developer']);

    insert into public.companies (id, tenant_id, name, domain) values
      ('${IDS.companyA}', '${IDS.tenantA}', 'Acme', 'acme.example'),
      ('${IDS.companyB}', '${IDS.tenantB}', 'Bolt', 'bolt.example');

    insert into public.contacts (id, tenant_id, company_id, email, contact_source_url, contact_key) values
      ('${IDS.contactA}', '${IDS.tenantA}', '${IDS.companyA}', 'hr@acme.example', 'https://acme.example/contact', 'contact-a'),
      ('${IDS.contactB}', '${IDS.tenantB}', '${IDS.companyB}', 'hr@bolt.example', 'https://bolt.example/contact', 'contact-b');

    insert into public.leads (id, tenant_id, group_key, source_url, company_id) values
      ('${IDS.leadA1}', '${IDS.tenantA}', 'hn:1', 'https://news.ycombinator.com/item?id=1', '${IDS.companyA}'),
      ('${IDS.leadA2}', '${IDS.tenantA}', 'hn:2', 'https://news.ycombinator.com/item?id=2', null),
      ('${IDS.leadB1}', '${IDS.tenantB}', 'hn:3', 'https://news.ycombinator.com/item?id=3', '${IDS.companyB}');

    insert into public.raw_posts (id, tenant_id, source_id, source_item_id, source_url, text_hash, purge_after, lead_id) values
      ('${IDS.rawA1}', '${IDS.tenantA}', '${IDS.sourceA}', '1', 'https://news.ycombinator.com/item?id=1', '${HASH}', now() + interval '30 days', '${IDS.leadA1}'),
      ('${IDS.rawB1}', '${IDS.tenantB}', '${IDS.sourceB}', '3', 'https://news.ycombinator.com/item?id=3', '${HASH}', now() + interval '30 days', '${IDS.leadB1}');

    insert into public.lead_scores (tenant_id, lead_id, total, raw_total, cap, tier, factors, scoring_version) values
      ('${IDS.tenantA}', '${IDS.leadA1}', 62, 62, 100, 'medium', '[]', '1.0.0');

    insert into public.outreach_messages (id, tenant_id, lead_id, contact_id, channel, body, content_hash, profile_version, idempotency_key) values
      ('${IDS.outreachA}', '${IDS.tenantA}', '${IDS.leadA1}', '${IDS.contactA}', 'email', 'Hello from tenant A', '${HASH}', 1, 'outreach-a-1');

    insert into public.suppression_lists (tenant_id, kind, value_hash, reason, source) values
      ('${IDS.tenantA}', 'email', '${HASH}', 'opt_out', 'signed link');

    insert into public.user_settings (tenant_id) values ('${IDS.tenantA}'), ('${IDS.tenantB}');

    insert into public.activity_logs (tenant_id, actor_type, action, entity_type, entity_id) values
      ('${IDS.tenantA}', 'system', 'seed', 'lead', '${IDS.leadA1}');

    insert into public.worker_heartbeats (worker_id, version, queue_depth) values
      ('worker-1', '0.1.0', 0);
  `);
}
