# API v1 CRUD and public data

This change adds authenticated D1-backed CRUD routes for posts, friends, and skills. Posts support draft/published state, scheduled timestamps, and soft-delete to trash. Categories/tags are derived from post tags and are changed through post CRUD. Friends and enabled skills are exposed by public read endpoints. The public canvas route now emits the same `nodes`/`edges` structure and includes metadata posts; public announcement reads the `settings` key.

Apply migrations 0001, 0002, and 0003 to a preview D1 before using the routes. All management endpoints require the existing same-origin administrator session. Public endpoints return cached read data for up to 60 seconds; static inline content remains an offline fallback. This commit adds API contracts and backend persistence only; it does not yet update the dashboard's visible CRUD forms or rewrite generated static article pages after a D1 edit.

Admin routes:
- `GET/POST /api/v1/admin/posts`
- `GET/PUT/PATCH/DELETE /api/v1/admin/posts/:slug`
- `GET/POST /api/v1/admin/friends`, `GET/PUT/PATCH/DELETE /api/v1/admin/friends/:id`
- `GET/POST /api/v1/admin/skills`, `GET/PUT/PATCH/DELETE /api/v1/admin/skills/:id`

Public routes:
- `GET /api/v1/posts`, `GET /api/v1/posts/:slug`
- `GET /api/v1/friends`, `GET /api/v1/skills`, `GET /api/v1/announcement`, `GET /api/v1/canvas/data`
