# 文章回收站

文章列表的“回收站”入口会打开 `/admin/posts/trash/`。列表支持恢复和永久删除：恢复会清空 `deleted_at`；永久删除仅接受已在回收站的文章，并同时清理文章标签、分类关系及阅读去重记录。

API 使用同一个管理员文章资源路由：

- `DELETE /api/v1/admin/posts/:slug`：软删除（移入回收站）
- `POST /api/v1/admin/posts/:slug`，JSON `{ "action": "restore" }`：恢复
- `POST /api/v1/admin/posts/:slug`，JSON `{ "action": "purge" }`：永久删除（不可撤销）
- `GET /api/v1/admin/posts?status=trash&type=all`：回收站分页列表

无需新增 D1 migration；依赖已应用的文章生命周期和阅读记录迁移。
