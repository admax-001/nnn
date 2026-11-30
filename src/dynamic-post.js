'use strict';

(function () {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]);

  function inlineMarkdown(value) {
    const escaped = esc(value);
    return escaped
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" rel="noopener noreferrer">$1</a>');
  }

  function renderMarkdown(source) {
    const blocks = String(source || '').replace(/\r/g, '').split(/\n\s*\n/);
    return blocks.map(block => {
      const text = block.trim();
      if (!text) return '';

      if (/^```/.test(text)) {
        const code = text.replace(/^```[^\n]*\n?/, '').replace(/\n?```$/, '');
        return `<pre><code>${esc(code)}</code></pre>`;
      }

      const heading = text.match(/^(#{1,3})\s+(.+)$/);
      if (heading) return `<h${heading[1].length}>${inlineMarkdown(heading[2])}</h${heading[1].length}>`;

      if (/^[-*]\s/m.test(text)) {
        const items = text.split('\n').map(line => line.match(/^[-*]\s+(.+)/)).filter(Boolean).map(match => `<li>${inlineMarkdown(match[1])}</li>`).join('');
        return `<ul>${items}</ul>`;
      }

      if (/^>\s?/.test(text)) {
        return `<blockquote>${inlineMarkdown(text.replace(/^>\s?/gm, ''))}</blockquote>`;
      }

      return `<p>${inlineMarkdown(text).replace(/\n/g, '<br>')}</p>`;
    }).join('\n');
  }

  const slugNode = document.getElementById('dynamic-post');
  if (!slugNode) return;

  let parsed;
  try { parsed = JSON.parse(slugNode.textContent); } catch (_) { return; }
  if (!parsed?.slug) return;

  fetch(`/api/v1/posts/${encodeURIComponent(parsed.slug)}`, { cache: 'no-store', headers: { Accept: 'application/json' } })
    .then(response => response.json().then(payload => ({ response, payload })))
    .then(({ response, payload }) => {
      if (!response.ok || payload?.code !== 0 || !payload.data) return;
      const post = payload.data;

      const title = document.querySelector('h1');
      if (title) title.textContent = post.title;

      const summary = document.querySelector('.article-body > p');
      if (summary) summary.textContent = post.summary || '';

      const dateMeta = document.querySelector('.article-body > .section-kicker');
      if (dateMeta) dateMeta.textContent = `${post.date || ''}${post.minutes ? ` · ${post.minutes} 分钟阅读` : ''}`;

      const tagsHost = document.querySelector('.article-tags');
      if (tagsHost) {
        tagsHost.replaceChildren();
        for (const tag of post.tags || []) {
          const link = document.createElement('a');
          link.className = 'tag';
          link.href = `/#tag=${encodeURIComponent(tag)}`;
          link.textContent = tag;
          tagsHost.append(link);
        }
      }

      const body = document.querySelector('.article-body article');
      if (body && typeof post.markdown === 'string') {
        body.innerHTML = renderMarkdown(post.markdown);
        body.classList.add('markdown-body');
      }

      if (typeof post.title === 'string') document.title = `${post.title} · Canvas`;
      if (typeof post.summary === 'string') {
        const description = document.querySelector('meta[name="description"]');
        if (description) description.setAttribute('content', post.summary);
      }

      document.querySelector('.article-body')?.classList.add('dynamic-content-loaded');
    })
    .catch(() => {});
})();
