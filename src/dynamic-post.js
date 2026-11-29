'use strict';
(function () {
  const script = document.currentScript;
  const slug = document.getElementById('dynamic-post')?.textContent;
  if (!slug) return;
  let parsed; try { parsed = JSON.parse(slug); } catch (_) { return; }
  fetch(`/api/v1/posts/${encodeURIComponent(parsed.slug)}`, { cache: 'no-store' }).then(response => response.json()).then(payload => {
    if (payload?.code !== 0 || !payload.data) return;
    const post = payload.data;
    const title = document.querySelector('h1'); if (title) title.textContent = post.title;
    const summary = document.querySelector('.article-body > p'); if (summary) summary.textContent = post.summary || '';
    const body = document.querySelector('.article-body article');
    if (body && typeof post.markdown === 'string') {
      // Text-only rendering preserves safety for remotely managed Markdown.
      body.textContent = post.markdown;
      body.style.whiteSpace = 'pre-wrap';
    }
  }).catch(() => {});
})();
