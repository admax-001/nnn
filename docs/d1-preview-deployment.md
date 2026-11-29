# Cloudflare Pages D1 preview deployment and auth test

This procedure only targets a **preview** environment. Do not bind a disposable preview database to production. Cloudflare credentials and secrets are not available to repository build scripts; the commands below must be run by an authorized operator in their local terminal or Cloudflare dashboard.

## 1. Create a separate preview D1 database

```sh
npx wrangler login
npx wrangler d1 create nnn-preview
```

Record the returned `database_id` privately. Apply both migrations to this preview database:

```sh
npx wrangler d1 execute nnn-preview --remote --file=migrations/0001_initial_schema.sql
npx wrangler d1 execute nnn-preview --remote --file=migrations/0002_auth_attempts.sql
npx wrangler d1 execute nnn-preview --remote --command="SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;"
```

Confirm the result includes `admin_users` and `auth_attempts`.

## 2. Bind D1 to the Pages preview environment

In Cloudflare Dashboard, open **Workers & Pages → your Pages project → Settings → Functions → D1 database bindings**. Add the binding to the **Preview** environment only:

- Variable name: `DB`
- D1 database: `nnn-preview`

Save the binding and trigger a new preview deployment. The repository's `wrangler.toml` contains a local placeholder database ID; do not use that placeholder as a real remote binding. If managing bindings through Wrangler config instead of the dashboard, use the actual ID in an uncommitted environment-specific config and ensure it is scoped to preview.

## 3. Add preview-only secrets

Generate two independent values locally:

```sh
openssl rand -base64 48
openssl rand -base64 48
```

In the Pages project **Settings → Variables and Secrets**, add both as **encrypted secrets for Preview only**:

- `ADMIN_SESSION_SECRET`
- `ADMIN_BOOTSTRAP_TOKEN`

Do not put these values in `wrangler.toml`, GitHub, build variables, source files, browser storage, or a terminal command argument. Save and redeploy the preview environment so the Functions receive them.

## 4. Bootstrap and test auth on the deployed preview

Use a disposable preview-only test account. The test password previously discussed (`654321`) is weak and must never be used in production. Supply credentials and the bootstrap token through temporary local environment variables; do not commit them. For example, in Bash:

```sh
read -r -p 'Preview origin (https://...): ' PREVIEW_ORIGIN
read -r -p 'Test username: ' ADMIN_TEST_USERNAME
read -r -s -p 'Test password: ' ADMIN_TEST_PASSWORD; echo
read -r -s -p 'Preview bootstrap token: ' ADMIN_BOOTSTRAP_TOKEN; echo
export PREVIEW_ORIGIN ADMIN_TEST_USERNAME ADMIN_TEST_PASSWORD ADMIN_BOOTSTRAP_TOKEN
node scripts/verify-admin-auth.mjs
unset ADMIN_TEST_PASSWORD ADMIN_BOOTSTRAP_TOKEN
```

The script sends the one-time bootstrap request, then checks login, the authenticated `/me` response, logout, and that `/me` rejects the session after logout. If bootstrap returns `409` because the preview administrator already exists, it proceeds to test login. It does not print the password or bootstrap token.

Expected checks:

- First bootstrap: HTTP 201; repeated bootstrap: HTTP 409.
- Login: HTTP 200 and a `canvas_admin` session cookie.
- `/me` with the cookie: HTTP 200 and the test username.
- Logout: HTTP 200; `/me` after logout: HTTP 401 with code `401001`.

After successful initialization, remove the `ADMIN_BOOTSTRAP_TOKEN` secret from the Preview environment and redeploy. Keep `ADMIN_SESSION_SECRET` configured. If the test password was `654321`, rotate it before exposing any production service; the current auth API has no password-change endpoint, so use a fresh preview database and bootstrap with a strong password for any later environment.

## Scope and limitations

This repository change provides a repeatable verification script and operator procedure; it cannot create Cloudflare resources, configure dashboard bindings/secrets, or run a real preview test because those actions require the owner's Cloudflare account and credentials. Do not claim deployment succeeded until the script has run successfully against the actual preview URL.
