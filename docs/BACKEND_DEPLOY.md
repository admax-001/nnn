# 花生 Peanut 后端部署与外部图床接入说明

## 1. 技术栈
- **Cloudflare Workers + Hono + TypeScript**：全部新业务 API 统一返回 `{ success, data, error, requestId }`，保留原有 `/api/v1/posts`、`/api/v1/canvas/data`、`/api/v1/announcement`、`/api/v1/skills`、`/api/v1/analyze` 兼容。
- **Cloudflare D1 + Drizzle ORM**：唯一核心业务数据库，迁移脚本位于 `migrations/0006_peanut_full_backend.sql`。
- **Cloudflare KV / Queues / Cron / Workers AI**：已提供适配器与队列消费者；本地预览自动使用内存缓存 fallback，未绑定 AI 密钥时如实返回 `needs_config`。
- **外部图床适配器**：默认使用 `imgbed-api`（`https://tk.wyzshy.dpdns.org/upload`），同时提供 `CustomStorageProvider` 供后续扩展。

## 2. Cloudflare Secrets 安全配置（严禁写入前端或 GitHub）
```bash
npx wrangler secret put IMG_API_TOKEN
npx wrangler secret put ADMIN_SESSION_SECRET
# 可选：
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put TURNSTILE_SECRET_KEY
npx wrangler secret put STORAGE_API_TOKEN
```

普通环境变量已在 `wrangler.toml` `[vars]` 中配置：
- `IMAGE_UPLOAD_STRATEGY=imgbed-api`
- `IMG_API_URL=https://tk.wyzshy.dpdns.org/upload`
- `IMG_BASE_URL=https://tk.wyzshy.dpdns.org`
- `MAX_IMAGE_SIZE_MB=5`
- `MAX_VIDEO_SIZE_MB=25`
- `STORAGE_ALLOWED_HOSTS=tk.wyzshy.dpdns.org`

## 3. D1 数据库迁移
```bash
npx wrangler d1 migrations apply nnn --remote
```

## 4. 外部图床 / 自有存储待确认清单
当前已按已确认协议实现：
- `POST /api/v1/storage/upload/image` / `video` / `multiple` → 代理转发 `multipart/form-data`（字段 `file`、`Authorization: <IMG_API_TOKEN>`），兼容返回 `data[0].src`、`data[0].url`、`data.url`、`url`。
- `POST /api/v1/storage/test-connection` → 使用真实 `1x1 PNG` 执行上传探针，验证 `IMG_API_TOKEN` 是否真实有效。
- `POST /api/v1/storage/files/register` → 手动登记已存在文件（例如 `https://tk.wyzshy.dpdns.org/file/s-z/1796069596782_bb.mp4`），并做域名白名单校验。

如需启用远端物理删除或远端文件列表，请提供图床方的：
1. `STORAGE_API_BASE_URL`
2. `STORAGE_DELETE_ENDPOINT`（方法、鉴权头、参数格式）
3. `STORAGE_LIST_ENDPOINT`（分页与响应结构）

## 5. 首次管理员初始化
首次访问 `/admin/` 时，系统若检测到尚未存在 `super_admin`，会显示「首次初始化唯一超级管理员」表单；提交后原子写入 `admin_users`（保留单管理员唯一约束）及 `users` / `user_roles`（RBAC），并自动锁定初始化入口。

## 6. 接口文档
启动后访问 `/api/v1/openapi.json` 获取 OpenAPI 3.1 规范文档。
