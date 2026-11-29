# 管理员初始化与登录（第二步）

此功能使用 Cloudflare Pages Functions 和 D1。账号密码不会写入仓库；首次初始化必须由服务端 `ADMIN_BOOTSTRAP_TOKEN` 授权，初始化后该接口会拒绝再次创建管理员。

## 部署前配置

1. 将 D1 数据库绑定名称设置为 `DB`，并按顺序对目标数据库应用迁移：

   ```sh
   npx wrangler d1 execute <DATABASE_NAME> --remote --file=migrations/0001_initial_schema.sql
   npx wrangler d1 execute <DATABASE_NAME> --remote --file=migrations/0002_auth_attempts.sql
   ```

2. 在 Cloudflare Pages 项目的 **Settings → Variables and Secrets** 中添加服务端 secrets（不要写进源码、Git 或构建变量）：
   - `ADMIN_SESSION_SECRET`：至少 32 个随机字符，用于签名 HttpOnly 会话 Cookie。
   - `ADMIN_BOOTSTRAP_TOKEN`：一次性初始化令牌。初始化完成后立即删除或轮换此 secret。

   例如使用本机生成随机值：

   ```sh
   openssl rand -base64 48
   ```

3. 使用同源 HTTPS 页面向 `/api/v1/auth/bootstrap` 发送一次 POST：

   ```http
   Authorization: Bearer <ADMIN_BOOTSTRAP_TOKEN>
   Content-Type: application/json
   ```

   请求体格式为 `{"username":"...","password":"..."}`。如果仅为隔离的测试环境，可使用测试用户名 `domedome` 与测试密码 `654321`；该密码强度较低，**不得用于公开生产站点**。生产环境请在初始化时改用唯一、长且随机的密码。初始化成功会设置 HttpOnly、SameSite=Strict 会话 Cookie。

   初始化也可在浏览器控制台（同源站点页面）执行，令牌只在该次请求中使用，切勿把令牌粘贴到公共日志：

   ```js
   fetch('/api/v1/auth/bootstrap', {
     method: 'POST',
     headers: {
       'Content-Type': 'application/json',
       'Authorization': 'Bearer ' + '<ADMIN_BOOTSTRAP_TOKEN>'
     },
     body: JSON.stringify({ username: 'domedome', password: '654321' })
   }).then(response => response.json())
   ```

## 端点

- `POST /api/v1/auth/bootstrap`：一次性创建唯一管理员；要求 Bearer 初始化 token 和同源请求。
- `POST /api/v1/auth/login`：用户名/密码登录，返回统一 JSON 信封并设置 HttpOnly Cookie。
- `GET /api/v1/auth/me`：验证当前会话。
- `POST /api/v1/auth/logout`：清除当前浏览器会话 Cookie。

密码用 PBKDF2-HMAC-SHA-256（310,000 次迭代，随机盐）哈希后存储。会话为 HMAC-SHA-256 签名的 HttpOnly、SameSite=Strict Cookie，有效期 8 小时。登录失败限流保存在 D1：每个经服务端哈希的来源 IP 每 15 分钟最多 8 次；原始 IP 不会写入数据库。

此步骤只交付初始化和身份认证，还没有完成文章等管理 API，也没有提供前端登录界面。部署前应在 preview 环境验证、确认迁移已应用，并且成功创建首个管理员后移除 `ADMIN_BOOTSTRAP_TOKEN`。
