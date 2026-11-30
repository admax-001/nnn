# 动态文章详情 Markdown 渲染

文章详情现在支持安全渲染常用 Markdown：标题、粗体、斜体、行内代码、链接、无序列表、引用、代码块和段落换行。渲染时先转义原始字符串，再将允许的标签插入 DOM，不允许原始 HTML。文章静态页仍保留构建期兜底内容；如果 D1 不可用或无公开记录，页面继续使用静态 Markdown 输出。

- 新增共享渲染脚本：`src/markdown-renderer.js`
- 更新动态文章脚本：`src/dynamic-post.js`
- 新增 Markdown 样式：`src/markdown-content.css`
- 构建注入脚本：`scripts/inject-dynamic-post.js`
- 样式注入脚本：`scripts/inject-markdown-style.js`

构建后会在 `dist/blog/**/index.html` 注入渲染器、动态文章脚本和样式。前台画布详情仍可在打开节点后通过 D1 公共文章 API 获取正文，受 Cloudflare Pages CSP 限制时只保留静态兜底。
