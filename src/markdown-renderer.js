'use strict';

(function () {
  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]);
  }

  function inlineMarkdown(value) {
    return escapeHtml(value)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" rel="noopener noreferrer">$1</a>');
  }

  function renderMarkdown(source) {
    return String(source || '').replace(/\r/g, '').split(/\n\s*\n/).map(block => {
      const text = block.trim();
      if (!text) return '';
      if (/^```/.test(text)) {
        const code = text.replace(/^```[^\n]*\n?/, '').replace(/\n?```$/, '');
        return `<pre><code>${escapeHtml(code)}</code></pre>`;
      }
      const heading = text.match(/^(#{1,3})\s+(.+)$/);
      if (heading) return `<h${heading[1].length}>${inlineMarkdown(heading[2])}</h${heading[1].length}>`;
      if (/^[-*]\s/m.test(text)) {
        return `<ul>${text.split('\n').map(line => line.match(/^[-*]\s+(.+)/)).filter(Boolean).map(match => `<li>${inlineMarkdown(match[1])}</li>`).join('')}</ul>`;
      }
      if (/^>\s?/.test(text)) return `<blockquote>${inlineMarkdown(text.replace(/^>\s?/gm, ''))}</blockquote>`;
      return `<p>${inlineMarkdown(text).replace(/\n/g, '<br>')}</p>`;
    }).join('\n');
  }

  window.CanvasMarkdown = Object.freeze({ render: renderMarkdown });
})();
