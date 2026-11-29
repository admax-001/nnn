# D1 schema groundwork

The first D1 step is a schema migration only. It does not create an administrator, expose write endpoints, or move existing Markdown files into D1. The current static Markdown build remains the source of truth until a later migration step is implemented and deployed.

After creating a D1 database in the intended Cloudflare account, apply the schema to a preview database first, inspect it, and then apply to production:

```sh
npx wrangler d1 execute <DATABASE_NAME> --remote --file=migrations/0001_initial_schema.sql
```

Do not put database IDs, passwords, signing keys, or API tokens in this migration or in client-side code. There is intentionally no seeded admin account; the single-admin unique index is only a database safeguard, not an account bootstrap or authentication mechanism.

Tables cover administrator identity metadata, posts/notes, pages, comments, friend links, skills, key-value settings, anonymous daily visitor aggregates, API counters, Q&A logs, registered assets, moments, quick notes, and projects. Actual API routes should be added in later steps with server-side authorization and input validation before any write operation is enabled.
