import DOMPurify from 'dompurify';

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[ch] || ch);
}

function safeHttpUrl(raw: string): string {
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/')) {
    return escapeHtml(trimmed);
  }
  return '';
}

function renderInline(raw: string): string {
  let out = escapeHtml(raw);
  // Inline code first
  out = out.replace(/`([^`]+)`/g, '<code class="rounded bg-black/5 px-1 py-0.5 font-mono text-[12px]">$1</code>');
  // Images ![alt](url)
  out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_m, alt: string, url: string) => {
    const safe = safeHttpUrl(url);
    if (!safe) return '';
    return `<img src="${safe}" alt="${alt}" loading="lazy" class="my-2 max-w-full rounded-lg border border-black/10" />`;
  });
  // Links [text](url)
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, text: string, url: string) => {
    const safe = safeHttpUrl(url);
    if (!safe) return text;
    return `<a href="${safe}" target="_blank" rel="noopener noreferrer" class="text-[#F52F4F] underline">${text}</a>`;
  });
  // Bold & Italic
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return out;
}

export function renderMarkdownSafe(source: string): string {
  const text = String(source || '').replace(/\r\n/g, '\n');
  if (!text.trim()) {
    return '<p class="text-[var(--adm-muted)]">暂无正文内容，开始输入 Markdown 即可实时预览。</p>';
  }

  // Extract fenced code blocks before block splitting
  const codeBlocks: string[] = [];
  const tokenized = text.replace(/```([\w-]*)\n([\s\S]*?)```/g, (_m, lang: string, code: string) => {
    const idx = codeBlocks.length;
    const safeLang = escapeHtml(lang || '');
    codeBlocks.push(
      `<pre class="my-3 overflow-x-auto rounded-lg bg-[#1F2329] p-3 text-[12px] text-[#E6E8EC]"><code data-lang="${safeLang}">${escapeHtml(code.replace(/\n$/, ''))}</code></pre>`
    );
    return `\n\n@@CODEBLOCK_${idx}@@\n\n`;
  });

  const blocks = tokenized.split(/\n{2,}/);
  const html = blocks
    .map(rawBlock => {
      const block = rawBlock.trim();
      if (!block) return '';
      const codeMatch = block.match(/^@@CODEBLOCK_(\d+)@@$/);
      if (codeMatch) return codeBlocks[Number(codeMatch[1])] || '';

      if (/^---+$/.test(block)) {
        return '<hr class="my-3 border-[var(--adm-border)]" />';
      }
      const heading = block.match(/^(#{1,3})\s+(.+)$/);
      if (heading) {
        const level = heading[1].length;
        const sizeClass =
          level === 1 ? 'text-lg font-bold mt-4 mb-2' : level === 2 ? 'text-base font-bold mt-3.5 mb-1.5' : 'text-sm font-semibold mt-3 mb-1';
        return `<h${level} class="${sizeClass}">${renderInline(heading[2])}</h${level}>`;
      }
      const lines = block.split('\n');
      if (lines.every(l => /^>\s?/.test(l))) {
        return `<blockquote class="my-2 border-l-2 border-[#F52F4F] pl-3 text-[var(--adm-muted)]">${lines
          .map(l => renderInline(l.replace(/^>\s?/, '')))
          .join('<br/>')}</blockquote>`;
      }
      if (lines.every(l => /^[-*]\s+/.test(l))) {
        return `<ul class="my-2 list-disc space-y-1 pl-5">${lines
          .map(l => `<li>${renderInline(l.replace(/^[-*]\s+/, ''))}</li>`)
          .join('')}</ul>`;
      }
      if (lines.every(l => /^\d+\.\s+/.test(l))) {
        return `<ol class="my-2 list-decimal space-y-1 pl-5">${lines
          .map(l => `<li>${renderInline(l.replace(/^\d+\.\s+/, ''))}</li>`)
          .join('')}</ol>`;
      }
      return `<p class="my-2 leading-relaxed break-words">${lines.map(renderInline).join('<br/>')}</p>`;
    })
    .join('\n');

  return DOMPurify.sanitize(html, {
    ADD_ATTR: ['target', 'rel', 'loading'],
  });
}
