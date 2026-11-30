# 管理后台资源 CRUD

本次增加管理后台页面、评论、媒体资源索引、读者访问记录和项目管理。

管理 API 均要求同源管理员会话：

- `/api/v1/admin/manage/pages`：页面 CRUD（Markdown、草稿、摘要和排序）。D1 页面记录不会自行生成部署中的静态文件。
- `/api/v1/admin/manage/comments`：评论 CRUD 和状态筛选/审核（pending、approved、spam、trash）。
- `/api/v1/admin/manage/assets`：媒体元数据 CRUD。此项目尚未配置 R2/对象存储，因此它管理的是资源 URL/索引，不提供文件上传或二进制存储。
- `/api/v1/admin/manage/projects`：项目 CRUD，可关联文章 slug。
- `/api/v1/admin/manage/readers`：匿名化访客访问记录列表与删除；不提供创建或修改访问记录的操作。

所有列表接口支持 `page`、`page_size` 分页。永久删除不可恢复。读者接口不返回原始 IP 哈希，只给出短标识。

构建后在 `/admin/pages/`、`/admin/comments/`、`/admin/media/`、`/admin/readers/`、`/admin/projects/` 使用对应页面。上传能力需要另外绑定 R2 并添加受控上传接口；动态页面的公开渲染也需要独立发布工作流。
