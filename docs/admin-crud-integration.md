# CRUD UI, public data, and reading reports

Apply migration `0004_post_reads.sql` after migrations 0001–0003. The admin content panel is injected on admin routes and supports article create/edit/draft/publish/soft-delete, friend and skill CRUD, and tag/category rename by updating associated articles. All edits require the same-origin administrator session.

The public canvas is enhanced from `/api/v1/canvas/data` when JavaScript and D1 are available; the generated inline JSON remains the fallback if the API is offline. Public post pages request the API for current title/summary/Markdown where a static page already exists. Cloudflare Pages Functions cannot write into deployed static assets, so changing a D1 record does not physically rebuild or create a missing static URL. A later GitHub-backed publish/deploy workflow is required for static artifact regeneration. Dynamic content is an enhancement; no-JS readers retain the build-time Markdown page.

The read-report endpoint `POST /api/v1/read` accepts `{ "nodeId": "post:<slug>" }`. It stores a daily unique, HMAC-hashed visitor marker and increments `read_count` once per visitor/post/day. No raw IP is persisted.

Run integration checks against an isolated preview deployment with migrations applied and an existing test admin:

```sh
PREVIEW_ORIGIN=https://<preview-origin> ADMIN_TEST_USERNAME=<user> ADMIN_TEST_PASSWORD=<password> node test/api-integration.mjs
```

This test writes a temporary post and moves it to the trash. It does not initialize accounts, deploy resources, or touch production data.
