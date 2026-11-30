# 安全的第三方媒体链接

文章和媒体索引仍保存在 D1；本功能不上传文件、不接入 Cloudflare R2，也不需要第三方密钥。媒体库仅维护名称、HTTPS URL、MIME 类型、大小和替代文本。

编辑器可以将剪贴板中的 HTTPS URL 自动插入为图片、视频、音频或普通链接 Markdown，也可通过工具栏手动指定媒体类型。文章详情安全渲染 HTTPS 图片和直接媒体链接：MP4/WebM/OGV 使用原生 video，常见音频后缀使用原生 audio；YouTube/Vimeo 等仅显示安全外链卡片，不创建 iframe，也不执行第三方脚本。

前端渲染器和管理 API 都拒绝非 HTTPS URL、带凭证 URL 和其他协议。站点 CSP 仅对图片和媒体资源开放 HTTPS；frame-src 仍未开放。第三方服务器的防盗链、可用性和隐私策略由媒体源站负责。

Markdown 示例：

- 图片：`![替代文本](https://images.example.com/photo.webp)`
- 直链视频：`[video](https://media.example.com/movie.mp4)`
- 视频平台：`[video](https://youtu.be/example)`（安全外链，不嵌入 iframe）
- 音频：`[audio](https://media.example.com/audio.mp3)`
