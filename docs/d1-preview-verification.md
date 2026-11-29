# D1 preview deployment and auth verification

Run the preview setup on a throwaway database before production.

## 1. Create and migrate local preview D1

```sh
npm install
npm run d1:init:preview
npm run d1:migrate:preview
npm run d1:verify:preview
npm run build
npm run pages:dev
```

The local database binding is named `DB`. The repository placeholder D1 ID must not be used for remote Pages deployment.

## 2. Configure deployed preview secrets

```sh
npx wrangler pages secret put ADMIN_SESSION_SECRET --project-name <pages-project-name>
npx wrangler pages secret put ADMIN_BOOTSTRAP_TOKEN --project-name <pages-project-name>
```

Generate separate random values:

```sh
openssl rand -base64 48
openssl rand -base64 48
```

## 3. Apply migrations remotely only to a preview database

```sh
npx wrangler d1 execute <preview-database-name> --remote --file=migrations/0001_initial_schema.sql
npx wrangler d1 execute <preview-database-name> --remote --file=migrations/0002_auth_attempts.sql
npx wrangler d1 execute <preview-database-name> --remote --command="SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;"
```

## 4. Bootstrap the disposable test administrator

```sh
curl -i --cookie-jar /tmp/canvas-preview-cookies.txt \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer <ADMIN_BOOTSTRAP_TOKEN>' \
  --data '{"username":"domedome","password":"654321"}' \
  'https://<preview-origin>/api/v1/auth/bootstrap'
```

The test password `654321` is intentionally only for an isolated preview environment.

## 5. Verify login, session, and logout

```sh
curl -i --cookie-jar /tmp/canvas-preview-cookies.txt \
  -H 'Content-Type: application/json' \
  --data '{"username":"domedome","password":"654321"}' \
  'https://<preview-origin>/api/v1/auth/login'

curl -i --cookie /tmp/canvas-preview-cookies.txt \
  'https://<preview-origin>/api/v1/auth/me'

curl -i --cookie /tmp/canvas-preview-cookies.txt \
  -H 'Content-Type: application/json' --data '{}' \
  'https://<preview-origin>/api/v1/auth/logout'
```

Expected unauthenticated `/me`: `401001`. Successful `/me`: `code: 0`. Repeat bootstrap must be rejected as `409`.

After verification, remove or rotate `ADMIN_BOOTSTRAP_TOKEN`. Never put bootstrap tokens or passwords in Git or build output.
