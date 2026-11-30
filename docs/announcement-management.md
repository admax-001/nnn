# 公告管理（分阶段实现 1）

管理员登录后，后台首页会显示“前台公告”表单。公告文本和启用状态保存在 D1 的 `settings` 表，管理员接口为 `GET/PUT /api/v1/admin/announcement`。公开接口 `GET /api/v1/announcement` 读取同一条设置，首页脚本安全地用 `textContent` 显示公告并提供关闭按钮。

部署前确保已将迁移 `0001_initial_schema.sql` 应用到绑定名为 `DB` 的 D1。然后重新构建部署，使公告管理与首页脚本进入 `dist`。此功能不会更改静态 HTML 本身，也不需要重新发布文章。
