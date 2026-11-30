# 分类与标签独立实体

应用迁移后，可通过后台 `/admin/categories/` 和 `/admin/tags/` 新增、编辑、停用、启用、排序和删除分类/标签。

```sh
npx wrangler d1 execute <preview-database-name> --remote --file=migrations/0005_categories_tags.sql
```

独立管理 API：

- `GET/POST /api/v1/admin/terms/:resource`
- `GET/PATCH/PUT/DELETE /api/v1/admin/terms/:resource/:slug`
- `GET /api/v1/terms/:resource`

其中 `:resource` 只允许 `categories` 或 `tags`。删除分类/标签只会移除关联关系，不会删除文章。文章的原始 `tags` JSON 保留兼容；关联表用于后台实体和公开分类接口，并不替代现有文章标签字段。
