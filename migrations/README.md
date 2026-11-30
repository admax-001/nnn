# D1 schema and migration notes

Cloudflare Pages Functions use a D1 database binding named `DB`. Create a database in the target Cloudflare account, add it to the Pages project under **Settings → Functions → D1 database bindings**, and apply the SQL migrations in order. Never commit database credentials or secrets.

The initial schema does not create an administrator. After applying the required migrations and configuring Pages secrets, bootstrap the first admin using the one-time endpoint described in `docs/admin-auth.md`.

Apply SQL migrations to the selected remote database with Wrangler, for example:

```sh
npx wrangler d1 execute <DATABASE_NAME> --remote --file=migrations/0001_initial_schema.sql
```

Continue in migration order for the SQL migration files applicable to the deployed code. Review each migration before applying it to production and back up data where appropriate. Do not execute migrations against an unrelated database.

Tables cover administrator identity metadata, posts/notes, pages, comments, friend links, skills, settings, anonymous visitor aggregates, API counters, Q&A logs, registered external media metadata, moments, quick notes, and projects. The Pages deployment and binding workflow is documented in `docs/cloudflare-pages-deployment.md`.
