# D1 preview deployment and auth verification

This is the preview procedure for the D1-backed administrator bootstrap and login implementation. Apply migrations to a throwaway preview database first; do not run bootstrap against production before verification.

## 1. Install and authenticate Wrangler

```sh
npm install
npx wrangler login
```

## 2. Create a local/remote preview database

The repository currently includes a local preview configuration in `wrangler.toml`.

```sh
npm run d1:init:preview
npm run d1:migrate:preview
npm run d1:verify:preview
npm run build
npm run pages:dev
```

`npm run d1:init:preview` uses `--local` for isolated SQLite development and does not create a Cloudflare production D1 resource. The `nnn-preview-placeholder` value is deliberately not usable for remote deployment; replace it with a real D1 database ID only in a local `wrangler.toml` or environment-specific configuration if using a remote preview database.

## 3. Configure preview secrets

For a real Pages preview deployment, create a D1 database and bind it as `DB`, then set:

```sh
npx wrangler pages secret put ADMIN_SESSION_SECRET --project-name <pages-project-name>
npx wrangler pages secret put ADMIN_BOOTSTRAP_TOKEN --project-name <pages-project-name>
```

Use at least 32 random characters for `ADMIN_SESSION_SECRET`. Generate a separate bootstrap token:

```sh
openssl rand -base64 48
```

Never put these values in `wrangler.toml`, Git, browser JavaScript, or build output.

## 4. Verify the migration on remote preview D1

```sh
npx wrangler d1 execute <preview-database-name> --remote --file=migrations/0001_initial_schema.sql
npx wrangler d1 execute <preview-database-name> --remote --file=migrations/0002_auth_attempts.sql
npx wrangler d1 execute <preview-database-name> --remote --command="SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;"
```

The table set must include `admin_users`, `auth_attempts`, and the domain tables in the initial migration.

## 5. Bootstrap and verify once

On an isolated HTTPS preview origin, send the one-time request:

```sh
curl -i \
  --cookie-jar /tmp/canvas-preview-cookies.txt \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer <ADMIN_BOOTSTRAP_TOKEN>' \
  --data '{"username":"domedome","password":"654321"}' \
  'https://<preview-origin>/api/v1/auth/bootstrap'
```

The test password is only for disposable preview verification and must not be used in production.

Then test login and current-user/session endpoints:

```sh
curl -i \
  --cookie-jar /tmp/canvas-preview-cookies.txt \
  -H 'Content-Type: application/json' \
  --data '{"username":"domedome","password":"654321"}' \
  'https://<preview-origin>/api/v1/auth/login'

curl -i \
  --cookie /tmp/canvas-preview-cookies.txt \
  'https://<preview-origin>/api/v1/auth/me'

curl -i \
  --cookie /tmp/canvas-preview-cookies.txt \
  -H 'Content-Type: application/json' \
  --data '{}' \
  'https://<preview-origin>/api/v1/auth/logout'
```

Expected unauthenticated `/me` response:

```json
{"code":401001,"message":"请先登录管理员账号。","data":null}
```

After successful login, `/me` must return `code: 0` and the administrator username. A repeated bootstrap call must fail with `409`; unauthorized bootstrap calls must return `403`; `/login` wrong credentials must return `401001`.

Finally remove or rotate `ADMIN_BOOTSTRAP_TOKEN` after the preview account is created. Test passwords and bootstrap tokens must never be committed or included in build output.
