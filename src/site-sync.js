'use strict';

(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[ch]);

  const safeHref = raw => {
    const text = String(raw || '').trim();
    if (!text) return '';
    if (text.startsWith('/') && !text.startsWith('//')) return text;
    if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(text)) return text;
    try {
      const parsed = new URL(text);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.href;
    } catch (_) {}
    return '';
  };

  function applySiteSettings(settings) {
    if (!settings || typeof settings !== 'object') return;
    if (['system', 'serif', 'grotesk', 'mono'].includes(settings.defaultFont)) {
      document.documentElement.setAttribute('data-site-font', settings.defaultFont);
    }
    if (settings.themeDefault === 'dark' || settings.themeDefault === 'light') {
      document.documentElement.setAttribute('data-site-theme', settings.themeDefault);
    }
    const siteName = typeof settings.siteName === 'string' && settings.siteName.trim() ? settings.siteName.trim() : '';
    if (siteName) {
      document.querySelectorAll('.brand').forEach(brand => {
        const iconUrl = safeHref(settings.iconUrl);
        if (iconUrl) {
          brand.innerHTML = `<img class="sync-brand-icon" src="${esc(iconUrl)}" alt="${esc(siteName)}"><span>${esc(siteName)}</span>`;
        } else {
          const mark = brand.querySelector('.brand-mark');
          const textSpan = brand.querySelector('span:last-child');
          if (mark) mark.textContent = siteName.slice(0, 1).toLowerCase();
          if (textSpan) textSpan.textContent = siteName;
        }
      });
      if (!document.body.classList.contains('article-page')) {
        document.title = `${siteName} · 阅读画布`;
      }
    }
    if (typeof settings.subtitle === 'string' && settings.subtitle.trim()) {
      const introP = document.querySelector('main .intro p');
      if (introP) introP.textContent = settings.subtitle.trim();
    }
    if (typeof settings.footerText === 'string' && settings.footerText.trim()) {
      const footText = document.querySelector('.site-footer > span, .article-footer');
      if (footText) footText.textContent = settings.footerText.trim();
    }
  }

  function applyHeroBg(heroBg) {
    const intro = document.querySelector('main .intro');
    if (!intro || !Array.isArray(heroBg) || !heroBg.length) return;
    const items = heroBg.filter(item => safeHref(item?.url));
    if (!items.length) return;
    intro.classList.add('has-hero-bg');

    const img = document.createElement('img');
    img.className = 'sync-hero-bg';
    const overlay = document.createElement('div');
    overlay.className = 'sync-hero-overlay';
    intro.prepend(img, overlay);

    let index = 0;
    const show = idx => {
      index = idx % items.length;
      const item = items[index];
      img.src = safeHref(item.url);
      img.alt = item.title || '首页背景';
      img.style.objectPosition = `${Number(item.focusX ?? 50)}% ${Number(item.focusY ?? 45)}%`;
      dotsWrap?.querySelectorAll('button').forEach((b, i) => b.classList.toggle('active', i === index));
    };

    let dotsWrap = null;
    if (items.length > 1) {
      dotsWrap = document.createElement('div');
      dotsWrap.className = 'sync-hero-dots';
      items.forEach((_, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('aria-label', `切换到第 ${idx + 1} 张背景`);
        b.addEventListener('click', () => show(idx));
        dotsWrap.append(b);
      });
      intro.append(dotsWrap);
      setInterval(() => show(index + 1), 8000);
    }
    show(0);
  }

  function openLightbox(src, alt) {
    const safe = safeHref(src);
    if (!safe) return;
    let box = document.getElementById('sync-lightbox');
    if (!box) {
      box = document.createElement('div');
      box.id = 'sync-lightbox';
      box.className = 'sync-lightbox';
      box.hidden = true;
      box.innerHTML = '<img alt="">';
      box.addEventListener('click', () => { box.hidden = true; });
      document.body.append(box);
    }
    const img = box.querySelector('img');
    img.src = safe;
    img.alt = alt || '';
    box.hidden = false;
  }

  function mountModules(data) {
    const workspace = document.querySelector('main.workspace');
    if (!workspace) return;
    document.getElementById('site-modules')?.remove();

    const sections = [];

    // Profile
    const p = data.profile;
    if (p && (p.bio || p.avatarUrl || (p.skills && p.skills.length) || (p.socials && p.socials.length))) {
      const avatar = safeHref(p.avatarUrl);
      sections.push(`
        <section>
          <div class="sync-section-head"><div><span class="section-kicker">关于</span><h2>作者与简介</h2></div></div>
          <div class="sync-card sync-profile">
            ${avatar ? `<img class="sync-avatar" src="${esc(avatar)}" alt="${esc(p.name || '作者')}">` : `<div class="sync-avatar">${esc((p.name || '作').slice(0, 1).toUpperCase())}</div>`}
            <div style="min-width:0;flex:1;">
              <strong style="font-size:16px;">${esc(p.name || '站点作者')}</strong>
              ${p.bio ? `<p style="margin:6px 0 0;font-size:13px;line-height:1.65;">${esc(p.bio)}</p>` : ''}
              ${(p.skills || []).length ? `<div class="sync-chip-row">${p.skills.map(s => `<span class="sync-chip">${esc(s)}</span>`).join('')}</div>` : ''}
              ${(p.socials || []).length ? `<div class="sync-chip-row">${p.socials.map(s => safeHref(s.url) ? `<a class="sync-chip" href="${esc(safeHref(s.url))}" target="_blank" rel="noopener noreferrer">${esc(s.label)} ↗</a>` : '').join('')}</div>` : ''}
            </div>
          </div>
        </section>`);
    }

    // Moments
    if (Array.isArray(data.moments) && data.moments.length) {
      sections.push(`
        <section>
          <div class="sync-section-head"><div><span class="section-kicker">动态</span><h2>个人动态</h2></div><span class="sync-meta">${data.moments.length} 条</span></div>
          <div class="sync-grid-2">
            ${data.moments.slice(0, 6).map(m => `
              <article class="sync-card">
                <div class="sync-meta">${esc(String(m.createdAt || '').slice(0, 16).replace('T', ' '))}</div>
                ${m.text ? `<p style="margin:8px 0 0;white-space:pre-wrap;font-size:13px;line-height:1.6;">${esc(m.text)}</p>` : ''}
                ${(m.images || []).length ? `<div class="sync-moment-imgs">${m.images.map(u => safeHref(u) ? `<img src="${esc(safeHref(u))}" data-sync-lightbox="${esc(u)}" alt="动态配图">` : '').join('')}</div>` : ''}
              </article>`).join('')}
          </div>
        </section>`);
    }

    // Music
    const playableTracks = (data.music || []).filter(t => t && (t.title || t.audioUrl));
    if (playableTracks.length) {
      const firstAudio = safeHref(playableTracks.find(t => safeHref(t.audioUrl))?.audioUrl || '');
      sections.push(`
        <section>
          <div class="sync-section-head"><div><span class="section-kicker">歌单</span><h2>音乐歌单</h2></div></div>
          <div class="sync-card">
            <div class="sync-music-list">
              ${playableTracks.map((t, i) => `
                <button type="button" class="sync-music-btn ${i === 0 ? 'active' : ''}" data-track-idx="${i}" data-track-url="${esc(safeHref(t.audioUrl))}">
                  <span>♪ ${esc(t.title || '未命名曲目')}</span>
                  <span class="sync-meta">${esc(t.artist || '')}</span>
                </button>`).join('')}
            </div>
            <audio id="sync-audio-player" controls preload="metadata" style="width:100%;height:36px;" ${firstAudio ? `src="${esc(firstAudio)}"` : ''}></audio>
          </div>
        </section>`);
    }

    // Honors
    if (Array.isArray(data.honors) && data.honors.length) {
      sections.push(`
        <section>
          <div class="sync-section-head"><div><span class="section-kicker">荣誉</span><h2>荣誉墙</h2></div></div>
          <div class="sync-card">
            ${data.honors.map(h => `
              <div class="sync-honor-item">
                <span class="sync-honor-date">${esc(h.date || '')}</span>
                <div style="flex:1;">
                  <strong>${esc(h.title || '')}</strong>
                  <div class="sync-meta">${esc([h.issuer, h.level].filter(Boolean).join(' · '))}</div>
                </div>
              </div>`).join('')}
          </div>
        </section>`);
    }

    // Albums
    const albums = (data.albums || []).filter(a => a && (a.coverUrl || (a.photos && a.photos.length) || a.name));
    if (albums.length) {
      sections.push(`
        <section>
          <div class="sync-section-head"><div><span class="section-kicker">相册</span><h2>相册</h2></div></div>
          <div class="sync-grid-2">
            ${albums.map(a => `
              <article class="sync-card">
                <strong>${esc(a.name || '未命名相册')}</strong>
                ${a.description ? `<p class="sync-meta" style="margin:4px 0 0;">${esc(a.description)}</p>` : ''}
                <div class="sync-album-imgs">
                  ${(a.photos && a.photos.length ? a.photos : (a.coverUrl ? [{ url: a.coverUrl, caption: a.name }] : [])).slice(0, 6).map(ph =>
                    safeHref(ph.url) ? `<img src="${esc(safeHref(ph.url))}" data-sync-lightbox="${esc(ph.url)}" alt="${esc(ph.caption || a.name)}">` : ''
                  ).join('')}
                </div>
              </article>`).join('')}
          </div>
        </section>`);
    }

    // Friends
    if (Array.isArray(data.friends) && data.friends.length) {
      sections.push(`
        <section>
          <div class="sync-section-head"><div><span class="section-kicker">友链</span><h2>友情链接</h2></div></div>
          <div class="sync-grid-3">
            ${data.friends.map(f => {
              const href = safeHref(f.url);
              const av = safeHref(f.avatar);
              const color = /^#[0-9a-fA-F]{3,8}$/.test(f.color || '') ? f.color : '#38aebe';
              return `<a class="sync-card sync-friend-card" href="${esc(href || '#')}" ${href ? 'target="_blank" rel="noopener noreferrer"' : ''}>
                ${av ? `<img class="sync-avatar" style="width:42px;height:42px;flex:0 0 42px;border-radius:10px;" src="${esc(av)}" alt="${esc(f.name)}">` : `<div class="sync-avatar" style="width:42px;height:42px;flex:0 0 42px;border-radius:10px;font-size:16px;background:${esc(color)};">${esc((f.name || 'F').slice(0, 1).toUpperCase())}</div>`}
                <div style="min-width:0;">
                  <div style="font-weight:600;font-size:13px;"><span class="sync-friend-dot" style="background:${esc(color)};"></span>${esc(f.name)}</div>
                  ${f.description ? `<div class="sync-meta" style="margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(f.description)}</div>` : ''}
                  ${f.tag ? `<span class="sync-chip" style="margin-top:6px;height:20px;font-size:10px;">${esc(f.tag)}</span>` : ''}
                </div>
              </a>`;
            }).join('')}
          </div>
        </section>`);
    }

    // Guestbook
    if (data.guestbook && data.guestbook.enabled) {
      sections.push(`
        <section>
          <div class="sync-section-head"><div><span class="section-kicker">留言</span><h2>${esc(data.guestbook.title || '留言板')}</h2></div></div>
          <div class="sync-card">
            <p style="margin:0;font-size:13px;line-height:1.6;">${esc(data.guestbook.description || '欢迎留下阅读反馈或友链申请。')}</p>
            ${data.guestbook.twikooEnvId ? `<p class="sync-meta" style="margin:8px 0 0;">已绑定 Twikoo 评论服务：<code>${esc(data.guestbook.twikooEnvId)}</code></p>` : ''}
          </div>
        </section>`);
    }

    if (!sections.length) return;
    const container = document.createElement('div');
    container.id = 'site-modules';
    container.className = 'site-modules';
    container.innerHTML = sections.join('');
    workspace.append(container);

    container.querySelectorAll('[data-sync-lightbox]').forEach(img => {
      img.addEventListener('click', () => openLightbox(img.dataset.syncLightbox, img.alt));
    });
    const audio = container.querySelector('#sync-audio-player');
    container.querySelectorAll('[data-track-url]').forEach(btn => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('[data-track-url]').forEach(b => b.classList.toggle('active', b === btn));
        if (audio && btn.dataset.trackUrl) {
          audio.src = btn.dataset.trackUrl;
          audio.play().catch(() => {});
        }
      });
    });
  }

  async function syncPosts() {
    if (!document.getElementById('canvas-data')) return;
    try {
      const response = await fetch('/api/v1/canvas/data', { cache: 'no-store', headers: { Accept: 'application/json' } });
      const payload = await response.json();
      if (response.ok && payload?.code === 0 && payload.data && Array.isArray(payload.data.posts)) {
        if (typeof window.__canvasApplyData === 'function') {
          window.__canvasApplyData(payload.data);
        }
      }
    } catch (_) { /* Keep static fallback when API is unreachable. */ }
  }

  async function syncWorkspace() {
    try {
      const response = await fetch('/api/v1/workspace', { cache: 'no-store', headers: { Accept: 'application/json' } });
      const payload = await response.json();
      if (!response.ok || payload?.code !== 0 || !payload.data) return;
      applySiteSettings(payload.data.siteSettings);
      if (document.body.classList.contains('home-page')) {
        applyHeroBg(payload.data.heroBg);
        mountModules(payload.data);
      }
    } catch (_) {}
  }

  const start = () => {
    syncPosts();
    syncWorkspace();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
