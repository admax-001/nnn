# 旧版后台管理页面归档（Legacy Admin）

本目录用于暂时归档项目原有的后台管理仪表盘与子页面生成器，以便主站点 `/admin/` 根目录直接启用新版「博客管理工作台」主题。

## 归档内容

### 前端源码（`src/`）
- `admin.js` / `admin.css`：旧版仪表盘统计、趋势图与分类环形图
- `admin-pages.js`：旧版子页面通用交互与侧栏导航
- `admin-crud.js`：旧版文章、友链、技能等基础增删改查脚本
- `admin-terms.js`：旧版分类与标签管理界面脚本
- `admin-trash.js`：旧版文章回收站脚本
- `admin-resources.js`：旧版页面、评论、媒体库、读者、项目资源页脚本
- `announcement-admin.js`：旧版全站公告设置脚本

### 构建脚本（`scripts/`）
- `inject-admin.js`：生成旧版 `dist/admin/index.html` 仪表盘
- `inject-admin-pages.js`：生成旧版 `dist/admin/<module>/index.html` 子页面
- `inject-admin-auth.js` / `inject-admin-auth-css.js`：为旧版后台页面注入登录门禁
- `inject-admin-theme.js`：旧版 Scheme A 浅色主题样式注入
- `inject-admin-crud.js` / `inject-admin-terms.js` / `inject-admin-trash.js` / `inject-admin-resources.js`：为旧版子页面挂载对应脚本

> 注：`src/admin-auth.js`、`src/admin-auth.css`（统一登录与会话认证）、`src/markdown-renderer.js`、`src/markdown-content.css`、`src/editor-media.js` 仍被新版工作台与 `/editor/` 使用，因此保留在 `src/` 中。

## 如何恢复旧版后台

1. 将 `docs/legacy-admin/src/*` 移回 `src/`，`docs/legacy-admin/scripts/*` 移回 `scripts/`。
2. 在 `package.json` 的 `build` 脚本中恢复执行顺序：
   ```
   node scripts/build.js && node scripts/inject-ai.js && node scripts/inject-editor.js && node scripts/inject-admin.js && node scripts/inject-admin-entry.js && node scripts/inject-admin-pages.js && node scripts/inject-admin-auth.js && node scripts/inject-admin-theme.js && node scripts/inject-admin-auth-css.js && node scripts/inject-admin-crud.js && node scripts/inject-admin-terms.js && node scripts/inject-admin-trash.js && node scripts/inject-announcement.js && node scripts/inject-dynamic-post.js && node scripts/inject-markdown-style.js && node scripts/inject-admin-resources.js && node scripts/inject-admin-workbench.js
   ```
3. 将 `scripts/inject-admin-workbench.js` 改回只输出到 `dist/admin/workbench/`，避免覆盖旧版 `dist/admin/index.html`。
4. 重新运行 `npm run build` 即可。
