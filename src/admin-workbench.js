'use strict';

(() => {
  const root = document.getElementById('wb-root');
  if (!root) return;

  const STORAGE_THEME = 'canvas-wb-theme-v1';
  const STORAGE_WIDTHS = 'canvas-wb-widths-v1';
  const STORAGE_CANVAS_OPEN = 'canvas-wb-canvas-nav-open-v1';
  const STORAGE_PINBOARD = 'canvas-wb-pinboard-v1';
  const STORAGE_SPARK_HISTORY = 'canvas-wb-spark-history-v1';

  const CANVAS_CHILDREN = [
    { id: 'canvas', icon: '⊞', label: '画布全景' },
    { id: 'canvasMap', icon: '✦', label: '知识星图' },
    { id: 'canvasNotes', icon: '◧', label: '灵感便签墙' },
    { id: 'canvasSpark', icon: '◈', label: '选题抽卡' },
  ];
  const CANVAS_SUB_IDS = new Set(CANVAS_CHILDREN.map(c => c.id));

  const MODULES = [
    { id: 'dashboard', group: '总览与核查', icon: '◫', label: '数据概览' },
    { id: 'analyses', group: '总览与核查', icon: '◎', label: '核查记录' },
    { id: 'canvas', group: '内容与画布', icon: '⊞', label: '阅读画布', children: CANVAS_CHILDREN },
    { id: 'posts', group: '内容与画布', icon: '▤', label: '文章管理' },
    { id: 'terms', group: '内容与画布', icon: '▦', label: '分类与标签' },
    { id: 'announcement', group: '内容与画布', icon: '◷', label: '全站公告' },
    { id: 'moments', group: '内容与画布', icon: '◇', label: '个人动态' },
    { id: 'music', group: '媒体资产', icon: '♪', label: '音乐管理' },
    { id: 'honors', group: '媒体资产', icon: '✧', label: '荣誉墙' },
    { id: 'albums', group: '媒体资产', icon: '▧', label: '相册管理' },
    { id: 'heroBg', group: '站点与系统', icon: '▣', label: '首页背景' },
    { id: 'friends', group: '站点与系统', icon: '⌁', label: '友链管理' },
    { id: 'skills', group: '站点与系统', icon: '⌘', label: '技能指令' },
    { id: 'profile', group: '站点与系统', icon: '♙', label: '个人资料' },
    { id: 'guestbook', group: '站点与系统', icon: '▱', label: '留言板' },
    { id: 'siteSettings', group: '站点与系统', icon: '⚙', label: '站点设置' },
    { id: 'system', group: '站点与系统', icon: '⛨', label: '系统与安全' },
  ];

  const ALL_MODULE_IDS = new Set([
    ...MODULES.map(m => m.id),
    ...CANVAS_CHILDREN.map(c => c.id),
  ]);
  const SINGLE_PANE_MODULES = new Set(['dashboard', 'terms', 'announcement', 'skills', 'system', 'canvasMap', 'canvasNotes', 'canvasSpark']);

  const initialHash = String(location.hash || '').replace(/^#/, '');
  const initialModule = ALL_MODULE_IDS.has(initialHash) ? initialHash : 'dashboard';

  function loadJsonStorage(key, fallback) {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || 'null');
      return parsed ?? fallback;
    } catch { return fallback; }
  }
  function saveJsonStorage(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  }

  const defaultPinNotes = () => [
    { id: 'pin-1', text: '线索待查：核对热点短视频的原始发布时间与剪辑前全文', tone: 'ochre', x: 32, y: 28, rot: -1.5, pinned: true },
    { id: 'pin-2', text: '写作角度：用「官方政策 / 商业逐利 / 民生公正」拆解同一个公共事件', tone: 'sky', x: 292, y: 46, rot: 1.4, pinned: false },
    { id: 'pin-3', text: '画布灵感：把高频标签连成专题阅读路径，方便读者连续追更', tone: 'jade', x: 548, y: 30, rot: -1.1, pinned: false },
  ];

  const state = {
    authenticated: false,
    user: null,
    activeModule: initialModule,
    canvasNavOpen: localStorage.getItem(STORAGE_CANVAS_OPEN) !== '0',
    mapFilter: 'all',
    mapLayout: 'radial',
    mapZoom: 1,
    mapSelectedNodeId: null,
    pinTone: 'paper',
    pinNotes: loadJsonStorage(STORAGE_PINBOARD, defaultPinNotes()),
    sparkMode: 'angle',
    sparkCurrent: null,
    sparkHistory: loadJsonStorage(STORAGE_SPARK_HISTORY, []),
    mobileView: 'list',
    theme: localStorage.getItem(STORAGE_THEME) === 'dark' ? 'dark' : 'light',
    widths: loadWidths(),
    search: '',
    postFilter: 'all',
    analysisFilter: 'all',
    statsRange: 7,
    termResource: 'categories',
    termDraft: null,
    skillDraft: null,
    mdMode: 'split',
    overview: null,
    systemStatus: null,
    analyses: [],
    selectedAnalysisId: null,
    selectedAnalysisDetail: null,
    announcement: { id: 'announcement', text: '', enabled: false, updatedAt: null },
    categories: [],
    tags: [],
    skills: [],
    posts: [],
    selectedPostKey: null,
    postDraft: null,
    moments: [],
    selectedMomentId: null,
    momentDraft: null,
    music: [],
    selectedMusicId: null,
    honors: [],
    selectedHonorId: null,
    friends: [],
    friendsMeta: {},
    selectedFriendId: null,
    friendDraft: null,
    albums: [],
    selectedAlbumId: null,
    heroBg: [],
    selectedHeroId: null,
    profile: { name: '', avatarUrl: '', bio: '', skills: [], socials: [] },
    guestbook: { title: '', description: '', twikooEnvId: '', twikooAdminUrl: '', enabled: true },
    siteSettings: { siteName: '溯源.', subtitle: '让事实回归时间轴。', iconUrl: '', defaultFont: 'system', themeDefault: 'light', footerText: '溯源 — 内容核查与阅读工作台。' },
    githubStatus: { configured: false, owner: '', repo: '', branch: 'main', hasDeployHook: false, missing: [] },
    lastGithubResult: null,
    loading: false,
    saving: false,
  };

  function loadWidths() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_WIDTHS) || '{}');
      return {
        nav: clamp(Number(saved.nav) || 216, 168, 300),
        list: clamp(Number(saved.list) || 300, 230, 460),
      };
    } catch {
      return { nav: 216, list: 300 };
    }
  }

  function saveWidths() {
    try { localStorage.setItem(STORAGE_WIDTHS, JSON.stringify(state.widths)); } catch {}
  }

  function applyWidths() {
    document.documentElement.style.setProperty('--wb-nav-w', `${state.widths.nav}px`);
    document.documentElement.style.setProperty('--wb-list-w', `${state.widths.list}px`);
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-wb-theme', state.theme);
    try { localStorage.setItem(STORAGE_THEME, state.theme); } catch {}
  }

  function clamp(num, min, max) {
    return Math.max(min, Math.min(max, num));
  }

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[ch]);
  }

  function safeHref(url) {
    const raw = String(url || '').trim();
    if (!raw) return '';
    if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
    if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(raw)) return raw;
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.href;
    } catch {}
    return '';
  }

  function slugify(value) {
    return String(value || '')
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || `post-${Date.now().toString(36)}`;
  }

  function uid(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  }

  function parseFrontMatter(raw) {
    const normalized = String(raw || '').replace(/\r/g, '');
    const match = normalized.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
    if (!match) return { meta: {}, body: normalized.trim() };
    const meta = {};
    for (const line of match[1].split('\n')) {
      const pair = line.match(/^([\w-]+):\s*(.*)$/);
      if (pair) meta[pair[1]] = pair[2].trim();
    }
    const tags = (meta.tags || '')
      .replace(/^\[|\]$/g, '')
      .split(',')
      .map(s => s.trim().replace(/^['"]|['"]$/g, ''))
      .filter(Boolean);
    return {
      meta: {
        title: meta.title || '',
        slug: meta.slug || '',
        summary: meta.summary || '',
        tags,
      },
      body: match[2].trim(),
    };
  }

  function readImageAsDataUrl(file, maxEdge = 1280, quality = 0.82) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('image/')) {
        reject(new Error('请选择有效的图片文件。'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('读取图片失败。'));
      reader.onload = () => {
        const rawUrl = String(reader.result || '');
        if (rawUrl.length <= 240000) {
          resolve(rawUrl);
          return;
        }
        const img = new Image();
        img.onerror = () => reject(new Error('解析图片失败。'));
        img.onload = () => {
          const ratio = Math.min(1, maxEdge / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * ratio));
          const h = Math.max(1, Math.round(img.height * ratio));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const compressed = canvas.toDataURL('image/jpeg', quality);
          if (compressed.length > 340000) {
            reject(new Error('图片压缩后仍过大，请换用更小的图片或填写外链 URL。'));
            return;
          }
          resolve(compressed);
        };
        img.src = rawUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  async function api(url, options = {}) {
    const response = await fetch(url, {
      credentials: 'same-origin',
      cache: 'no-store',
      ...options,
      headers: {
        Accept: 'application/json',
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {}),
      },
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || (typeof payload.code === 'number' && payload.code !== 0)) {
      throw new Error(payload.message || payload.error || `请求失败 (${response.status})`);
    }
    return payload.data;
  }

  let toastTimer;
  function toast(message, isError = false) {
    const el = document.getElementById('wb-toast');
    if (!el) return;
    el.textContent = message;
    el.classList.toggle('error', Boolean(isError));
    el.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('visible'), 3000);
  }

  function showConfirm(title, message, confirmText = '确认') {
    return new Promise(resolve => {
      const backdrop = document.getElementById('wb-modal-backdrop');
      const box = document.getElementById('wb-modal-box');
      if (!backdrop || !box) { resolve(false); return; }
      box.className = 'wb-modal';
      box.innerHTML = `
        <h3>${esc(title)}</h3>
        <p>${esc(message)}</p>
        <div class="wb-modal-actions">
          <button type="button" class="wb-btn" data-modal-cancel>取消</button>
          <button type="button" class="wb-btn danger" data-modal-ok>${esc(confirmText)}</button>
        </div>`;
      backdrop.hidden = false;
      const cleanup = result => {
        backdrop.hidden = true;
        box.innerHTML = '';
        resolve(result);
      };
      box.querySelector('[data-modal-cancel]')?.addEventListener('click', () => cleanup(false), { once: true });
      box.querySelector('[data-modal-ok]')?.addEventListener('click', () => cleanup(true), { once: true });
      backdrop.addEventListener('click', event => {
        if (event.target === backdrop) cleanup(false);
      }, { once: true });
    });
  }

  function showLightbox(url, caption = '') {
    const safe = safeHref(url);
    if (!safe) return;
    const backdrop = document.getElementById('wb-modal-backdrop');
    const box = document.getElementById('wb-modal-box');
    if (!backdrop || !box) return;
    box.className = 'wb-modal lightbox';
    box.innerHTML = `
      <img src="${esc(safe)}" alt="${esc(caption || '预览图片')}">
      <div class="wb-modal-actions" style="justify-content:space-between;align-items:center;">
        <span style="font-size:12px;color:var(--wb-muted);">${esc(caption)}</span>
        <button type="button" class="wb-btn" data-modal-close>关闭</button>
      </div>`;
    backdrop.hidden = false;
    const close = () => { backdrop.hidden = true; box.innerHTML = ''; };
    box.querySelector('[data-modal-close]')?.addEventListener('click', close, { once: true });
    backdrop.addEventListener('click', event => { if (event.target === backdrop) close(); }, { once: true });
  }

  function openGithubModal(defaultSlug = '') {
    const backdrop = document.getElementById('wb-modal-backdrop');
    const box = document.getElementById('wb-modal-box');
    if (!backdrop || !box) return;
    const gh = state.githubStatus;
    const slugOptions = state.posts
      .filter(p => !p.deletedAt)
      .map(p => `<option value="${esc(p.slug)}" ${p.slug === defaultSlug ? 'selected' : ''}>${esc(p.title)} (${esc(p.slug)})</option>`)
      .join('');
    box.className = 'wb-modal';
    box.innerHTML = `
      <h3>GitHub 内容提交与部署</h3>
      <div class="wb-gh-result ${gh.configured ? 'ok' : 'warn'}">
        ${gh.configured
          ? `已连接仓库：<strong>${esc(gh.owner)}/${esc(gh.repo)}</strong>（分支 ${esc(gh.branch)}）${gh.hasDeployHook ? ' · 已配置 Deploy Hook' : ' · 未配置 Deploy Hook'}`
          : `尚未配置 GitHub 同步密钥，缺少环境变量：<strong>${esc((gh.missing || ['GITHUB_TOKEN', 'GITHUB_OWNER', 'GITHUB_REPO']).join('、'))}</strong>。配置后可一键提交 Markdown 并触发 Worker 部署。`}
      </div>
      <div class="wb-field">
        <label for="wb-gh-slug">选择文章</label>
        <select id="wb-gh-slug" class="wb-select">${slugOptions || '<option value="">暂无可提交文章</option>'}</select>
      </div>
      <div class="wb-field">
        <label for="wb-gh-msg">提交说明</label>
        <input id="wb-gh-msg" class="wb-input" placeholder="chore(content): update article">
      </div>
      ${gh.hasDeployHook ? `<label class="wb-toggle"><input type="checkbox" id="wb-gh-deploy" checked> 提交后同时触发 Cloudflare Worker 部署 Hook</label>` : ''}
      <div id="wb-gh-feedback"></div>
      <div class="wb-modal-actions">
        <button type="button" class="wb-btn" data-modal-close>关闭</button>
        <button type="button" class="wb-btn primary" id="wb-gh-submit" ${(!gh.configured || !slugOptions) ? 'disabled' : ''}>提交到 GitHub</button>
      </div>`;
    backdrop.hidden = false;
    const close = () => { backdrop.hidden = true; box.innerHTML = ''; };
    box.querySelector('[data-modal-close]')?.addEventListener('click', close, { once: true });
    backdrop.addEventListener('click', event => { if (event.target === backdrop) close(); }, { once: true });
    box.querySelector('#wb-gh-submit')?.addEventListener('click', async event => {
      const btn = event.currentTarget;
      const slug = box.querySelector('#wb-gh-slug').value;
      const message = box.querySelector('#wb-gh-msg').value.trim();
      const triggerDeploy = Boolean(box.querySelector('#wb-gh-deploy')?.checked);
      const fb = box.querySelector('#wb-gh-feedback');
      btn.disabled = true;
      btn.textContent = '提交中…';
      try {
        const res = await api('/api/v1/admin/github-sync', {
          method: 'POST',
          body: JSON.stringify({ slug, message, triggerDeploy }),
        });
        state.lastGithubResult = res;
        fb.className = 'wb-gh-result ok';
        fb.innerHTML = `已提交至 <code>${esc(res.filePath)}</code>（${esc(String(res.commitSha || '').slice(0, 7))}）${res.deployTriggered ? '，已触发部署' : ''}。`;
        toast('GitHub 提交成功');
      } catch (err) {
        fb.className = 'wb-gh-result err';
        fb.textContent = err.message;
        toast(err.message, true);
      } finally {
        btn.disabled = !gh.configured;
        btn.textContent = '提交到 GitHub';
      }
    });
  }

  function renderShell() {
    applyWidths();
    applyTheme();
    root.innerHTML = `
      <header class="wb-topbar">
        <div class="wb-topbar-left">
          <button type="button" class="wb-btn icon wb-mobile-only" id="wb-nav-toggle" aria-label="打开模块导航">☰</button>
          <a href="/admin/#dashboard" class="wb-brand" title="溯源管理后台">
            <span class="wb-brand-mark">溯</span>
            <span class="wb-desktop-label">溯源管理后台</span>
          </a>
          <span class="wb-crumb-sep">/</span>
          <span class="wb-current-module" id="wb-current-module">数据概览</span>
        </div>
        <div class="wb-topbar-right">
          <button type="button" class="wb-btn wb-desktop-label" id="wb-refresh-all" title="刷新后台数据">↻ 刷新</button>
          <button type="button" class="wb-btn" id="wb-gh-btn" title="GitHub 提交与部署状态">
            <span class="wb-status-dot" id="wb-gh-dot"></span>
            <span class="wb-desktop-label">GitHub 同步</span>
          </button>
          <button type="button" class="wb-btn icon" id="wb-theme-toggle" title="切换深色/浅色模式" aria-label="切换深色/浅色模式">${state.theme === 'dark' ? '☀' : '☾'}</button>
          <a href="/admin/canvas/" target="_blank" rel="noopener noreferrer" class="wb-btn wb-desktop-label">独立画布</a>
          <a href="/" class="wb-btn primary wb-desktop-label">前台分析 ↗</a>
          <span class="wb-user-chip wb-desktop-label" id="wb-user-chip">未登录</span>
          <button type="button" class="wb-btn" id="wb-logout-btn">退出</button>
        </div>
      </header>
      <div class="wb-mobile-tabs" id="wb-mobile-tabs">
        <button type="button" data-mobile-view="list" class="active">列表</button>
        <button type="button" data-mobile-view="editor">编辑 / 预览</button>
      </div>
      <div class="wb-body" id="wb-body">
        <aside class="wb-nav" id="wb-nav" aria-label="工作台模块"></aside>
        <div class="wb-resizer" data-resize="nav" title="拖动调整导航栏宽度"></div>
        <section class="wb-list-pane" id="wb-list-pane" aria-label="条目列表"></section>
        <div class="wb-resizer" data-resize="list" title="拖动调整列表宽度"></div>
        <main class="wb-editor-pane" id="wb-editor-pane" aria-label="编辑与预览"></main>
        <div class="wb-nav-backdrop" id="wb-nav-backdrop"></div>
      </div>
      <div class="wb-backdrop" id="wb-modal-backdrop" hidden><div class="wb-modal" id="wb-modal-box"></div></div>
      <div class="wb-toast" id="wb-toast" role="status" aria-live="polite"></div>`;

    document.getElementById('wb-nav-toggle').addEventListener('click', () => root.classList.toggle('nav-open'));
    document.getElementById('wb-nav-backdrop').addEventListener('click', () => root.classList.remove('nav-open'));
    document.getElementById('wb-theme-toggle').addEventListener('click', () => {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      applyTheme();
      document.getElementById('wb-theme-toggle').textContent = state.theme === 'dark' ? '☀' : '☾';
    });
    document.getElementById('wb-refresh-all')?.addEventListener('click', () => {
      if (state.authenticated) {
        loadAllData();
        toast('已同步最新数据');
      }
    });
    document.getElementById('wb-gh-btn').addEventListener('click', () => {
      const slug = state.activeModule === 'posts' && state.postDraft && !state.postDraft.isNew ? state.postDraft.slug : '';
      openGithubModal(slug);
    });
    document.getElementById('wb-logout-btn').addEventListener('click', async () => {
      if (typeof window.__canvasAdminLogout === 'function') await window.__canvasAdminLogout();
    });
    document.getElementById('wb-mobile-tabs').addEventListener('click', event => {
      const btn = event.target.closest('[data-mobile-view]');
      if (!btn) return;
      setMobileView(btn.dataset.mobileView);
    });

    bindResizers();
    renderNav();
  }

  function setMobileView(view) {
    state.mobileView = view === 'editor' ? 'editor' : 'list';
    root.classList.toggle('mobile-view-list', state.mobileView === 'list');
    root.classList.toggle('mobile-view-editor', state.mobileView === 'editor');
    document.querySelectorAll('#wb-mobile-tabs button').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mobileView === state.mobileView);
    });
  }

  function bindResizers() {
    document.querySelectorAll('.wb-resizer').forEach(handle => {
      handle.addEventListener('pointerdown', event => {
        event.preventDefault();
        const target = handle.dataset.resize;
        const startX = event.clientX;
        const startW = state.widths[target];
        handle.classList.add('dragging');
        const onMove = moveEvent => {
          const delta = moveEvent.clientX - startX;
          state.widths[target] = target === 'nav'
            ? clamp(startW + delta, 168, 300)
            : clamp(startW + delta, 230, 460);
          applyWidths();
        };
        const onUp = () => {
          handle.classList.remove('dragging');
          saveWidths();
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
      });
    });
  }

  function moduleCount(id) {
    switch (id) {
      case 'analyses': return state.analyses.length;
      case 'posts': return state.posts.filter(p => !p.deletedAt).length;
      case 'terms': return state.categories.length + state.tags.length;
      case 'moments': return state.moments.length;
      case 'music': return state.music.length;
      case 'honors': return state.honors.length;
      case 'albums': return state.albums.length;
      case 'heroBg': return state.heroBg.length;
      case 'friends': return state.friends.length;
      case 'canvasNotes': return Array.isArray(state.pinNotes) ? state.pinNotes.length : 0;
      case 'canvasSpark': return Array.isArray(state.sparkHistory) ? state.sparkHistory.length : 0;
      case 'skills': return state.skills.length;
      default: return '';
    }
  }

  function findModuleLabel(modId) {
    const top = MODULES.find(m => m.id === modId);
    if (top) return top.label;
    const sub = CANVAS_CHILDREN.find(c => c.id === modId);
    return sub ? `阅读画布 · ${sub.label}` : '';
  }

  function switchModule(modId) {
    if (!ALL_MODULE_IDS.has(modId)) return;
    state.activeModule = modId;
    if (CANVAS_SUB_IDS.has(modId)) state.canvasNavOpen = true;
    state.search = '';
    root.classList.remove('nav-open');
    try { history.replaceState(null, '', `#${modId}`); } catch {}
    setMobileView(SINGLE_PANE_MODULES.has(modId) || modId === 'canvas' ? 'editor' : 'list');
    renderAll();
  }

  function renderNav() {
    const nav = document.getElementById('wb-nav');
    if (!nav) return;
    let lastGroup = '';
    const html = MODULES.map(mod => {
      const groupHeading = mod.group !== lastGroup
        ? `<div class="wb-nav-group-label">${esc(mod.group)}</div>`
        : '';
      lastGroup = mod.group;

      if (Array.isArray(mod.children) && mod.children.length) {
        const hasActive = mod.children.some(c => c.id === state.activeModule);
        const isOpen = state.canvasNavOpen || hasActive;
        const childrenHtml = mod.children.map(child => {
          const childCount = moduleCount(child.id);
          return `<button type="button" class="wb-nav-subitem ${state.activeModule === child.id ? 'active' : ''}" data-module="${child.id}">
            <span class="wb-nav-subicon" aria-hidden="true">${child.icon}</span>
            <span>${esc(child.label)}</span>
            ${childCount !== '' ? `<span class="wb-nav-count">${childCount}</span>` : ''}
          </button>`;
        }).join('');
        return `${groupHeading}
          <button type="button" class="wb-nav-parent ${isOpen ? 'open' : ''} ${hasActive ? 'has-active' : ''}" data-toggle-canvas-nav aria-expanded="${isOpen ? 'true' : 'false'}">
            <span class="wb-nav-icon" aria-hidden="true">${mod.icon}</span>
            <span>${esc(mod.label)}</span>
            <span class="wb-nav-caret" aria-hidden="true">▸</span>
          </button>
          <div class="wb-nav-children" ${isOpen ? '' : 'hidden'}>${childrenHtml}</div>`;
      }

      const count = moduleCount(mod.id);
      return `${groupHeading}
        <button type="button" class="wb-nav-item ${state.activeModule === mod.id ? 'active' : ''}" data-module="${mod.id}">
          <span class="wb-nav-icon" aria-hidden="true">${mod.icon}</span>
          <span>${esc(mod.label)}</span>
          ${count !== '' ? `<span class="wb-nav-count">${count}</span>` : ''}
        </button>`;
    }).join('');
    nav.innerHTML = `${html}
      <div class="wb-nav-footer">
        <a class="wb-nav-item" href="/admin/canvas/" target="_blank" rel="noopener noreferrer"><span class="wb-nav-icon">⊞</span><span>独立画布视图</span></a>
        <a class="wb-nav-item" href="/"><span class="wb-nav-icon">↗</span><span>打开前台分析</span></a>
      </div>`;
    nav.querySelector('[data-toggle-canvas-nav]')?.addEventListener('click', () => {
      state.canvasNavOpen = !state.canvasNavOpen;
      try { localStorage.setItem(STORAGE_CANVAS_OPEN, state.canvasNavOpen ? '1' : '0'); } catch {}
      renderNav();
    });
    nav.querySelectorAll('[data-module]').forEach(btn => {
      btn.addEventListener('click', () => switchModule(btn.dataset.module));
    });
    const titleEl = document.getElementById('wb-current-module');
    const label = findModuleLabel(state.activeModule);
    if (titleEl && label) titleEl.textContent = label;
  }

  async function loadAllData() {
    state.loading = true;
    try {
      const [
        postsData, wsData, friendsData, ghData,
        overviewData, analysesData, announceData,
        catsData, tagsData, skillsData, sysData,
      ] = await Promise.all([
        api('/api/v1/admin/posts?status=all&type=all&page_size=100'),
        api('/api/v1/admin/workspace'),
        api('/api/v1/admin/friends?page_size=100'),
        api('/api/v1/admin/github-sync').catch(() => state.githubStatus),
        api(`/api/v1/admin/stats/overview?range=${state.statsRange}`).catch(() => null),
        api('/api/v1/analyses').catch(() => ({ items: [] })),
        api('/api/v1/admin/announcement').catch(() => state.announcement),
        api('/api/v1/admin/terms/categories?page_size=100').catch(() => ({ items: [] })),
        api('/api/v1/admin/terms/tags?page_size=100').catch(() => ({ items: [] })),
        api('/api/v1/admin/skills?page_size=100').catch(() => ({ items: [] })),
        api('/api/v1/admin/system-status').catch(() => null),
      ]);
      const trashData = await api('/api/v1/admin/posts?status=trash&type=all&page_size=100').catch(() => ({ items: [] }));

      const activePosts = Array.isArray(postsData?.items) ? postsData.items : [];
      const trashedPosts = Array.isArray(trashData?.items) ? trashData.items : [];
      state.posts = [...activePosts, ...trashedPosts];

      state.moments = Array.isArray(wsData?.moments) ? wsData.moments : [];
      state.music = Array.isArray(wsData?.music) ? wsData.music : [];
      state.honors = Array.isArray(wsData?.honors) ? wsData.honors : [];
      state.albums = Array.isArray(wsData?.albums) ? wsData.albums : [];
      state.heroBg = Array.isArray(wsData?.heroBg) ? wsData.heroBg : [];
      state.profile = wsData?.profile || state.profile;
      state.guestbook = wsData?.guestbook || state.guestbook;
      state.siteSettings = wsData?.siteSettings || state.siteSettings;
      state.friendsMeta = wsData?.friendsMeta || {};
      state.friends = Array.isArray(friendsData?.items) ? friendsData.items : [];
      state.githubStatus = ghData || state.githubStatus;
      state.overview = overviewData || state.overview;
      state.analyses = Array.isArray(analysesData?.items) ? analysesData.items : [];
      state.announcement = announceData || state.announcement;
      state.categories = Array.isArray(catsData?.items) ? catsData.items : [];
      state.tags = Array.isArray(tagsData?.items) ? tagsData.items : [];
      state.skills = Array.isArray(skillsData?.items) ? skillsData.items : [];
      state.systemStatus = sysData || state.systemStatus;

      const ghDot = document.getElementById('wb-gh-dot');
      if (ghDot) {
        ghDot.classList.toggle('ok', Boolean(state.githubStatus.configured));
        ghDot.classList.toggle('warn', !state.githubStatus.configured);
      }

      if (!state.selectedPostKey && state.posts.length) selectPost(state.posts[0].slug);
      if (!state.selectedMomentId && state.moments.length) selectMoment(state.moments[0].id);
      if (!state.selectedMusicId && state.music.length) state.selectedMusicId = state.music[0].id;
      if (!state.selectedHonorId && state.honors.length) state.selectedHonorId = state.honors[0].id;
      if (!state.selectedAlbumId && state.albums.length) state.selectedAlbumId = state.albums[0].id;
      if (!state.selectedHeroId && state.heroBg.length) state.selectedHeroId = state.heroBg[0].id;
      if (!state.selectedFriendId && state.friends.length) selectFriend(state.friends[0].id);
      if (!state.selectedAnalysisId && state.analyses.length) {
        selectAnalysis(state.analyses[0].id, false);
      }
    } catch (err) {
      toast(`加载后台数据失败：${err.message}`, true);
    } finally {
      state.loading = false;
      renderAll();
    }
  }

  async function selectAnalysis(id, rerender = true) {
    state.selectedAnalysisId = id;
    state.selectedAnalysisDetail = null;
    if (rerender) renderAll();
    try {
      const detail = await api(`/api/v1/analyses/${id}`);
      if (state.selectedAnalysisId === id) {
        state.selectedAnalysisDetail = detail;
        renderEditorPane();
      }
    } catch (err) {
      toast(`读取核查详情失败：${err.message}`, true);
    }
  }

  function selectPost(slug) {
    const found = state.posts.find(p => p.slug === slug);
    if (!found) return;
    state.selectedPostKey = slug;
    state.postDraft = {
      isNew: false,
      slug: found.slug,
      title: found.title || '',
      summary: found.summary || '',
      tagsText: (found.tags || []).join(', '),
      content: found.content || '',
      draft: Boolean(found.draft),
      deletedAt: found.deletedAt || null,
      type: found.type || 'post',
    };
  }

  function createNewPostDraft(imported = null) {
    state.selectedPostKey = '__new__';
    state.postDraft = {
      isNew: true,
      slug: imported?.meta?.slug || (imported?.meta?.title ? slugify(imported.meta.title) : ''),
      title: imported?.meta?.title || '',
      summary: imported?.meta?.summary || '',
      tagsText: (imported?.meta?.tags || []).join(', '),
      content: imported?.body || '',
      draft: true,
      deletedAt: null,
      type: 'post',
    };
    setMobileView('editor');
    renderAll();
  }

  function selectMoment(id) {
    const found = state.moments.find(m => m.id === id);
    if (!found) return;
    state.selectedMomentId = id;
    state.momentDraft = {
      isNew: false,
      id: found.id,
      text: found.text || '',
      images: [...(found.images || [])],
      published: Boolean(found.published),
    };
  }

  function selectFriend(id) {
    const found = state.friends.find(f => f.id === id);
    if (!found) return;
    const meta = state.friendsMeta[String(found.id)] || {};
    state.selectedFriendId = id;
    state.friendDraft = {
      isNew: false,
      id: found.id,
      name: found.name || '',
      url: found.url || '',
      avatar: found.avatar || '',
      description: found.description || '',
      enabled: Boolean(found.enabled),
      sortOrder: Number(found.sortOrder || 0),
      tag: meta.tag || '',
      color: meta.color || '#1E3A5F',
    };
  }

  function renderAll() {
    const isCanvas = state.activeModule === 'canvas';
    const isSingle = SINGLE_PANE_MODULES.has(state.activeModule);
    root.classList.toggle('is-canvas-mode', isCanvas);
    root.classList.toggle('is-single-pane', isSingle);
    const bodyEl = document.getElementById('wb-body');
    if (bodyEl) {
      bodyEl.classList.toggle('wb-canvas-mode', isCanvas);
      bodyEl.classList.toggle('wb-single-mode', isSingle);
    }
    renderNav();
    renderListPane();
    renderEditorPane();
  }

  function filteredPosts() {
    const q = state.search.trim().toLowerCase();
    return state.posts.filter(p => {
      if (state.postFilter === 'trash' && !p.deletedAt) return false;
      if (state.postFilter !== 'trash' && p.deletedAt) return false;
      if (state.postFilter === 'published' && p.draft) return false;
      if (state.postFilter === 'draft' && !p.draft) return false;
      if (!q) return true;
      return `${p.title} ${p.slug} ${p.summary} ${(p.tags || []).join(' ')}`.toLowerCase().includes(q);
    });
  }

  function renderListPane() {
    const pane = document.getElementById('wb-list-pane');
    if (!pane) return;
    const m = state.activeModule;

    if (m === 'canvas' || SINGLE_PANE_MODULES.has(m)) {
      pane.innerHTML = '';
      return;
    }

    if (m === 'analyses') {
      const q = state.search.trim().toLowerCase();
      const typeNames = { video: '视频', joke: '段子', article: '文章', image: '图片' };
      const items = state.analyses.filter(item => {
        if (state.analysisFilter !== 'all' && item.contentType !== state.analysisFilter) return false;
        if (!q) return true;
        return `${item.title} ${item.summary} ${item.overallVerdict} ${item.sourceUrl}`.toLowerCase().includes(q);
      });
      pane.innerHTML = `
        <div class="wb-list-head">
          <div class="wb-list-title-row">
            <h2>核查记录</h2>
            <a class="wb-btn sm primary" href="/#analyze">+ 前台核查</a>
          </div>
          <input class="wb-search" id="wb-search-input" type="search" value="${esc(state.search)}" placeholder="搜索标题、结论或链接…">
          <div class="wb-filter-tabs">
            ${[['all', '全部'], ['video', '视频'], ['joke', '段子'], ['article', '文章'], ['image', '图片']].map(([k, l]) =>
              `<button type="button" class="wb-filter-tab ${state.analysisFilter === k ? 'active' : ''}" data-analysis-filter="${k}">${l}</button>`
            ).join('')}
          </div>
        </div>
        <div class="wb-list-scroll">
          ${items.length ? items.map(item => `
            <button type="button" class="wb-list-card ${state.selectedAnalysisId === item.id ? 'active' : ''}" data-select-analysis="${item.id}">
              <div class="wb-list-card-title"><span class="truncate">${esc(item.title)}</span></div>
              <div class="wb-list-card-meta">
                <span class="wb-badge">${esc(typeNames[item.contentType] || '内容')}</span>
                <span>真 ${esc(item.authScore)} · 时 ${esc(item.timeScore)} · 准 ${esc(item.accScore)}</span>
              </div>
              <div class="wb-list-card-excerpt">${esc(item.overallVerdict || item.summary || '')}</div>
            </button>`).join('') : '<div class="wb-empty">暂无核查记录<br>在「前台分析」提交链接、视频、图片或段子后会自动汇总到此。</div>'}
        </div>`;
      pane.querySelector('#wb-search-input')?.addEventListener('input', event => {
        state.search = event.target.value;
        const pos = event.target.selectionStart;
        renderListPane();
        const next = pane.querySelector('#wb-search-input');
        next?.focus();
        next?.setSelectionRange(pos, pos);
      });
      pane.querySelectorAll('[data-analysis-filter]').forEach(btn => {
        btn.addEventListener('click', () => { state.analysisFilter = btn.dataset.analysisFilter; renderListPane(); });
      });
      pane.querySelectorAll('[data-select-analysis]').forEach(btn => {
        btn.addEventListener('click', () => {
          selectAnalysis(Number(btn.dataset.selectAnalysis), true);
          setMobileView('editor');
        });
      });
      return;
    }

    if (m === 'posts') {
      const items = filteredPosts();
      pane.innerHTML = `
        <div class="wb-list-head">
          <div class="wb-list-title-row">
            <h2>文章管理</h2>
            <div style="display:flex;gap:5px;">
              <label class="wb-btn sm" style="cursor:pointer;">导入 .md<input type="file" id="wb-import-md" accept=".md,.markdown,text/markdown" hidden></label>
              <button type="button" class="wb-btn sm primary" id="wb-new-post">+ 新建</button>
            </div>
          </div>
          <a class="wb-list-subaction" href="/editor/" title="本机可免登录写草稿，仅发布到 GitHub 时需要管理员验证">
            <span>✎ 全屏独立编辑器（归档入口）</span>
            <small>发布需验证 ↗</small>
          </a>
          <input class="wb-search" id="wb-search-input" type="search" value="${esc(state.search)}" placeholder="搜索标题、slug 或标签…">
          <div class="wb-filter-tabs">
            ${[['all', '全部'], ['published', '已发布'], ['draft', '草稿'], ['trash', '回收站']].map(([k, l]) =>
              `<button type="button" class="wb-filter-tab ${state.postFilter === k ? 'active' : ''}" data-post-filter="${k}">${l}</button>`
            ).join('')}
          </div>
        </div>
        <div class="wb-list-scroll">
          ${items.length ? items.map(p => `
            <button type="button" class="wb-list-card ${state.selectedPostKey === p.slug ? 'active' : ''}" data-select-post="${esc(p.slug)}">
              <div class="wb-list-card-title"><span class="truncate">${esc(p.title)}</span></div>
              <div class="wb-list-card-meta">
                ${p.deletedAt ? '<span class="wb-badge trash">回收站</span>' : p.draft ? '<span class="wb-badge draft">草稿</span>' : '<span class="wb-badge pub">已发布</span>'}
                <span>${esc(String(p.updatedAt || p.publishedAt || '').slice(0, 10))}</span>
                <span>${esc(p.slug)}</span>
              </div>
              ${p.summary ? `<div class="wb-list-card-excerpt">${esc(p.summary)}</div>` : ''}
            </button>`).join('') : '<div class="wb-empty">暂无匹配文章</div>'}
        </div>`;
      pane.querySelector('#wb-new-post')?.addEventListener('click', () => createNewPostDraft());
      pane.querySelector('#wb-import-md')?.addEventListener('change', async event => {
        const file = event.target.files?.[0];
        if (!file) return;
        const text = await file.text();
        const parsed = parseFrontMatter(text);
        if (!parsed.meta.title) parsed.meta.title = file.name.replace(/\.(md|markdown)$/i, '');
        if (!parsed.meta.slug) parsed.meta.slug = slugify(parsed.meta.title);
        createNewPostDraft(parsed);
        toast(`已导入 ${file.name}，请核对后保存`);
      });
      pane.querySelector('#wb-search-input')?.addEventListener('input', event => {
        state.search = event.target.value;
        const pos = event.target.selectionStart;
        renderListPane();
        const next = pane.querySelector('#wb-search-input');
        next?.focus();
        next?.setSelectionRange(pos, pos);
      });
      pane.querySelectorAll('[data-post-filter]').forEach(btn => {
        btn.addEventListener('click', () => { state.postFilter = btn.dataset.postFilter; renderListPane(); });
      });
      pane.querySelectorAll('[data-select-post]').forEach(btn => {
        btn.addEventListener('click', () => { selectPost(btn.dataset.selectPost); setMobileView('editor'); renderAll(); });
      });
      return;
    }

    if (m === 'moments') {
      pane.innerHTML = `
        <div class="wb-list-head">
          <div class="wb-list-title-row"><h2>个人动态</h2><button type="button" class="wb-btn sm primary" id="wb-new-moment">+ 发布动态</button></div>
        </div>
        <div class="wb-list-scroll">
          ${state.moments.length ? state.moments.map(item => `
            <button type="button" class="wb-list-card ${state.selectedMomentId === item.id ? 'active' : ''}" data-select-moment="${item.id}">
              <div class="wb-list-card-meta">
                <span class="wb-badge ${item.published ? 'pub' : 'draft'}">${item.published ? '公开' : '隐藏'}</span>
                <span>${esc(String(item.createdAt || '').slice(0, 16).replace('T', ' '))}</span>
                ${item.images?.length ? `<span>· ${item.images.length} 张图</span>` : ''}
              </div>
              <div class="wb-list-card-excerpt">${esc(item.text || '(纯图片动态)')}</div>
            </button>`).join('') : '<div class="wb-empty">还没有动态，点击右上角发布第一条</div>'}
        </div>`;
      pane.querySelector('#wb-new-moment')?.addEventListener('click', () => {
        state.selectedMomentId = '__new__';
        state.momentDraft = { isNew: true, id: null, text: '', images: [], published: true };
        setMobileView('editor');
        renderAll();
      });
      pane.querySelectorAll('[data-select-moment]').forEach(btn => {
        btn.addEventListener('click', () => { selectMoment(Number(btn.dataset.selectMoment)); setMobileView('editor'); renderAll(); });
      });
      return;
    }

    if (m === 'music') {
      pane.innerHTML = `
        <div class="wb-list-head">
          <div class="wb-list-title-row"><h2>音乐管理</h2><button type="button" class="wb-btn sm primary" id="wb-new-music">+ 添加曲目</button></div>
        </div>
        <div class="wb-list-scroll">
          ${state.music.length ? state.music.map(t => `
            <button type="button" class="wb-list-card ${state.selectedMusicId === t.id ? 'active' : ''}" data-select-music="${esc(t.id)}">
              <div class="wb-list-card-title"><span class="truncate">♪ ${esc(t.title)}</span></div>
              <div class="wb-list-card-meta"><span>${esc(t.artist || '未知歌手')}</span></div>
            </button>`).join('') : '<div class="wb-empty">暂无曲目</div>'}
        </div>`;
      pane.querySelector('#wb-new-music')?.addEventListener('click', () => {
        const item = { id: uid('track'), title: '新曲目', artist: '', audioUrl: '', coverUrl: '' };
        state.music.unshift(item);
        state.selectedMusicId = item.id;
        setMobileView('editor');
        renderAll();
      });
      pane.querySelectorAll('[data-select-music]').forEach(btn => {
        btn.addEventListener('click', () => { state.selectedMusicId = btn.dataset.selectMusic; setMobileView('editor'); renderAll(); });
      });
      return;
    }

    if (m === 'honors') {
      pane.innerHTML = `
        <div class="wb-list-head">
          <div class="wb-list-title-row"><h2>荣誉墙</h2><button type="button" class="wb-btn sm primary" id="wb-new-honor">+ 添加荣誉</button></div>
        </div>
        <div class="wb-list-scroll">
          ${state.honors.length ? state.honors.map(h => `
            <button type="button" class="wb-list-card ${state.selectedHonorId === h.id ? 'active' : ''}" data-select-honor="${esc(h.id)}">
              <div class="wb-list-card-title"><span class="truncate">${esc(h.title)}</span></div>
              <div class="wb-list-card-meta">
                ${h.date ? `<span>${esc(h.date)}</span>` : ''}
                ${h.level ? `<span class="wb-badge">${esc(h.level)}</span>` : ''}
                <span>${esc(h.issuer || '')}</span>
              </div>
            </button>`).join('') : '<div class="wb-empty">暂无荣誉记录</div>'}
        </div>`;
      pane.querySelector('#wb-new-honor')?.addEventListener('click', () => {
        const item = { id: uid('honor'), date: new Date().toISOString().slice(0, 7), title: '新荣誉', issuer: '', level: '' };
        state.honors.unshift(item);
        state.selectedHonorId = item.id;
        setMobileView('editor');
        renderAll();
      });
      pane.querySelectorAll('[data-select-honor]').forEach(btn => {
        btn.addEventListener('click', () => { state.selectedHonorId = btn.dataset.selectHonor; setMobileView('editor'); renderAll(); });
      });
      return;
    }

    if (m === 'friends') {
      pane.innerHTML = `
        <div class="wb-list-head">
          <div class="wb-list-title-row"><h2>友链管理</h2><button type="button" class="wb-btn sm primary" id="wb-new-friend">+ 新增友链</button></div>
        </div>
        <div class="wb-list-scroll">
          ${state.friends.length ? state.friends.map(f => {
            const meta = state.friendsMeta[String(f.id)] || {};
            return `
              <button type="button" class="wb-list-card ${state.selectedFriendId === f.id ? 'active' : ''}" data-select-friend="${f.id}">
                <div class="wb-list-card-title">
                  <span class="wb-color-dot" style="background:${esc(meta.color || '#1E3A5F')}"></span>
                  <span class="truncate">${esc(f.name)}</span>
                </div>
                <div class="wb-list-card-meta">
                  ${meta.tag ? `<span class="wb-badge">${esc(meta.tag)}</span>` : ''}
                  <span class="wb-badge ${f.enabled ? 'pub' : 'draft'}">${f.enabled ? '显示' : '隐藏'}</span>
                </div>
              </button>`;
          }).join('') : '<div class="wb-empty">暂无友链，点击右上角添加</div>'}
        </div>`;
      pane.querySelector('#wb-new-friend')?.addEventListener('click', () => {
        state.selectedFriendId = '__new__';
        state.friendDraft = { isNew: true, id: null, name: '', url: 'https://', avatar: '', description: '', enabled: true, sortOrder: state.friends.length, tag: '', color: '#1E3A5F' };
        setMobileView('editor');
        renderAll();
      });
      pane.querySelectorAll('[data-select-friend]').forEach(btn => {
        btn.addEventListener('click', () => { selectFriend(Number(btn.dataset.selectFriend)); setMobileView('editor'); renderAll(); });
      });
      return;
    }

    if (m === 'albums') {
      pane.innerHTML = `
        <div class="wb-list-head">
          <div class="wb-list-title-row"><h2>相册管理</h2><button type="button" class="wb-btn sm primary" id="wb-new-album">+ 新建相册</button></div>
        </div>
        <div class="wb-list-scroll">
          ${state.albums.length ? state.albums.map(a => `
            <button type="button" class="wb-list-card ${state.selectedAlbumId === a.id ? 'active' : ''}" data-select-album="${esc(a.id)}">
              <div class="wb-list-card-title"><span class="truncate">${esc(a.name)}</span></div>
              <div class="wb-list-card-meta"><span>${(a.photos || []).length} 张照片</span></div>
              ${a.description ? `<div class="wb-list-card-excerpt">${esc(a.description)}</div>` : ''}
            </button>`).join('') : '<div class="wb-empty">暂无相册</div>'}
        </div>`;
      pane.querySelector('#wb-new-album')?.addEventListener('click', () => {
        const item = { id: uid('album'), name: '新相册', description: '', coverUrl: '', photos: [] };
        state.albums.unshift(item);
        state.selectedAlbumId = item.id;
        setMobileView('editor');
        renderAll();
      });
      pane.querySelectorAll('[data-select-album]').forEach(btn => {
        btn.addEventListener('click', () => { state.selectedAlbumId = btn.dataset.selectAlbum; setMobileView('editor'); renderAll(); });
      });
      return;
    }

    if (m === 'heroBg') {
      pane.innerHTML = `
        <div class="wb-list-head">
          <div class="wb-list-title-row"><h2>首页背景</h2><button type="button" class="wb-btn sm primary" id="wb-new-hero">+ 添加轮播</button></div>
        </div>
        <div class="wb-list-scroll">
          ${state.heroBg.length ? state.heroBg.map(b => `
            <button type="button" class="wb-list-card ${state.selectedHeroId === b.id ? 'active' : ''}" data-select-hero="${esc(b.id)}">
              <div class="wb-list-card-title"><span class="truncate">${esc(b.title)}</span></div>
              <div class="wb-list-card-meta">
                <span class="wb-badge ${b.enabled ? 'pub' : 'draft'}">${b.enabled ? '启用' : '停用'}</span>
                <span>焦点 ${b.focusX}% / ${b.focusY}%</span>
              </div>
            </button>`).join('') : '<div class="wb-empty">暂无背景配置</div>'}
        </div>`;
      pane.querySelector('#wb-new-hero')?.addEventListener('click', () => {
        const item = { id: uid('bg'), title: '新背景图', url: '', focusX: 50, focusY: 45, enabled: true };
        state.heroBg.push(item);
        state.selectedHeroId = item.id;
        setMobileView('editor');
        renderAll();
      });
      pane.querySelectorAll('[data-select-hero]').forEach(btn => {
        btn.addEventListener('click', () => { state.selectedHeroId = btn.dataset.selectHero; setMobileView('editor'); renderAll(); });
      });
      return;
    }

    // Singleton configuration modules
    const infoMap = {
      profile: ['个人资料', '编辑站长头像、简介、技能标签与社交链接。'],
      guestbook: ['留言板', '配置留言板文案与 Twikoo 管理入口。'],
      siteSettings: ['站点设置', '管理站点名称、副标题、图标、默认字体与主题预览。'],
    };
    const [title, desc] = infoMap[m] || ['配置', ''];
    pane.innerHTML = `
      <div class="wb-list-head"><div class="wb-list-title-row"><h2>${esc(title)}</h2></div></div>
      <div class="wb-list-scroll">
        <div class="wb-list-card active">
          <div class="wb-list-card-title">${esc(title)}</div>
          <div class="wb-list-card-excerpt">${esc(desc)}</div>
        </div>
      </div>`;
  }

  function renderMarkdownPreview(source) {
    if (window.CanvasMarkdown && typeof window.CanvasMarkdown.render === 'function') {
      return window.CanvasMarkdown.render(source || '');
    }
    return `<pre>${esc(source || '')}</pre>`;
  }

  async function saveWorkspaceSection(section, data, successMessage = '已保存') {
    await api(`/api/v1/admin/workspace?section=${encodeURIComponent(section)}`, {
      method: 'PUT',
      body: JSON.stringify({ data }),
    });
    toast(successMessage);
  }

  function renderEditorPane() {
    const pane = document.getElementById('wb-editor-pane');
    if (!pane) return;
    const m = state.activeModule;

    if (m === 'dashboard') return renderDashboard(pane);
    if (m === 'analyses') return renderAnalysisDetail(pane);
    if (m === 'canvas') return renderCanvasModule(pane);
    if (m === 'canvasMap') return renderCanvasMap(pane);
    if (m === 'canvasNotes') return renderCanvasNotes(pane);
    if (m === 'canvasSpark') return renderCanvasSpark(pane);
    if (m === 'terms') return renderTermsManager(pane);
    if (m === 'announcement') return renderAnnouncementManager(pane);
    if (m === 'skills') return renderSkillsManager(pane);
    if (m === 'system') return renderSystemPanel(pane);
    if (m === 'posts') return renderPostEditor(pane);
    if (m === 'moments') return renderMomentEditor(pane);
    if (m === 'music') return renderMusicEditor(pane);
    if (m === 'honors') return renderHonorEditor(pane);
    if (m === 'friends') return renderFriendEditor(pane);
    if (m === 'albums') return renderAlbumEditor(pane);
    if (m === 'heroBg') return renderHeroEditor(pane);
    if (m === 'profile') return renderProfileEditor(pane);
    if (m === 'guestbook') return renderGuestbookEditor(pane);
    if (m === 'siteSettings') return renderSiteSettingsEditor(pane);
  }

  function buildTrendSvg(visits = [], views = []) {
    const len = Math.max(visits.length, views.length, 2);
    const w = 640;
    const h = 160;
    const padX = 20;
    const padY = 18;
    const maxVal = Math.max(1, ...visits, ...views);
    const toPoints = arr => arr.map((v, i) => {
      const x = padX + (i / Math.max(1, len - 1)) * (w - padX * 2);
      const y = h - padY - (Math.max(0, Number(v || 0)) / maxVal) * (h - padY * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
    const gridLines = [0, 0.25, 0.5, 0.75, 1].map(r => {
      const y = padY + r * (h - padY * 2);
      return `<line x1="${padX}" y1="${y.toFixed(1)}" x2="${w - padX}" y2="${y.toFixed(1)}" stroke="var(--wb-border)" stroke-width="1" />`;
    }).join('');
    return `
      <svg class="wb-chart-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="访客与 API 调用趋势">
        ${gridLines}
        <polyline fill="none" stroke="var(--wb-warn)" stroke-width="2" points="${toPoints(views)}" />
        <polyline fill="none" stroke="var(--wb-accent)" stroke-width="2.2" points="${toPoints(visits)}" />
      </svg>`;
  }

  function renderDashboard(pane) {
    const publishedPosts = state.posts.filter(p => !p.deletedAt && !p.draft);
    const draftPosts = state.posts.filter(p => !p.deletedAt && p.draft);
    const trashedPosts = state.posts.filter(p => Boolean(p.deletedAt));
    const avg = key => state.analyses.length
      ? Math.round(state.analyses.reduce((s, item) => s + Number(item[key] || 0), 0) / state.analyses.length)
      : 0;
    const avgAuth = avg('authScore');
    const avgTime = avg('timeScore');
    const avgAcc = avg('accScore');

    const visits = state.overview?.trend?.visits || [0, 0, 0, 0, 0, 0, 0];
    const views = state.overview?.trend?.views || [0, 0, 0, 0, 0, 0, 0];
    const todayVisits = Number(state.overview?.overview?.visits || 0);
    const todayViews = Number(state.overview?.overview?.views || 0);
    const typeCounts = { video: 0, joke: 0, article: 0, image: 0 };
    for (const a of state.analyses) {
      if (a.contentType in typeCounts) typeCounts[a.contentType]++;
    }
    const maxTypeCount = Math.max(1, ...Object.values(typeCounts));
    const typeLabels = { video: '视频', joke: '段子', article: '文章', image: '图片' };

    pane.innerHTML = `
      <div class="wb-editor-scroll">
        <div class="wb-page-wrap">
          <div class="wb-page-header">
            <div>
              <h1>管理控制台总览</h1>
              <p>统一管理前台「溯源」内容核查记录、后台阅读画布、文章发布、分类标签、全站公告与站点配置。</p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="wb-btn" data-jump="canvas">⊞ 打开阅读画布</button>
              <button type="button" class="wb-btn primary" id="wb-dash-new-post">+ 新建文章</button>
            </div>
          </div>

          <div class="wb-kpi-grid">
            <div class="wb-kpi-card">
              <div class="wb-kpi-label"><span>核查记录归档</span><span>溯源</span></div>
              <div class="wb-kpi-value">${state.analyses.length}</div>
              <div class="wb-kpi-sub">${state.analyses.length ? `平均真实性 ${avgAuth} 分` : '等待前台提交首条分析'}</div>
            </div>
            <div class="wb-kpi-card">
              <div class="wb-kpi-label"><span>已发布文章</span><span>画布</span></div>
              <div class="wb-kpi-value">${publishedPosts.length}</div>
              <div class="wb-kpi-sub">草稿 ${draftPosts.length} · 回收站 ${trashedPosts.length}</div>
            </div>
            <div class="wb-kpi-card">
              <div class="wb-kpi-label"><span>分类与标签</span><span>索引</span></div>
              <div class="wb-kpi-value">${state.categories.length + state.tags.length}</div>
              <div class="wb-kpi-sub">分类 ${state.categories.length} · 标签 ${state.tags.length}</div>
            </div>
            <div class="wb-kpi-card">
              <div class="wb-kpi-label"><span>今日访客 / 调用</span><span>实时</span></div>
              <div class="wb-kpi-value">${todayVisits} <small style="font-size:14px;font-weight:500;color:var(--wb-muted);">/ ${todayViews}</small></div>
              <div class="wb-kpi-sub">友链 ${state.friends.length} · 技能指令 ${state.skills.length}</div>
            </div>
          </div>

          <div class="wb-dash-grid">
            <div class="wb-card" style="margin:0;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;">
                <h3 style="margin:0;">近 ${state.statsRange} 日访问与接口调用趋势</h3>
                <div class="wb-segmented">
                  <button type="button" data-stats-range="7" class="${state.statsRange === 7 ? 'active' : ''}">7 天</button>
                  <button type="button" data-stats-range="30" class="${state.statsRange === 30 ? 'active' : ''}">30 天</button>
                </div>
              </div>
              <div class="wb-chart-box">
                ${buildTrendSvg(visits, views)}
                <div class="wb-chart-legend">
                  <span><i style="background:var(--wb-accent);"></i>访客数</span>
                  <span><i style="background:var(--wb-warn);"></i>API 调用次数</span>
                  <span style="margin-left:auto;">数据源：本地 SQLite / D1</span>
                </div>
              </div>
            </div>

            <div class="wb-card" style="margin:0;">
              <h3>核查三维均值与内容分布</h3>
              <p class="wb-card-desc">基于已入库的真实核查记录统计（无记录时显示 0）</p>
              <div class="wb-metric-bars" style="margin-bottom:16px;">
                ${[
                  ['真实性均值', avgAuth, avgAuth >= 70 ? 'ok' : avgAuth >= 45 ? 'warn' : 'danger'],
                  ['时效性均值', avgTime, avgTime >= 70 ? 'ok' : avgTime >= 45 ? 'warn' : 'danger'],
                  ['准确性均值', avgAcc, avgAcc >= 70 ? 'ok' : avgAcc >= 45 ? 'warn' : 'danger'],
                ].map(([label, val, tone]) => `
                  <div class="wb-metric-row">
                    <div class="wb-metric-row-head"><span>${label}</span><span>${val} / 100</span></div>
                    <div class="wb-metric-track"><div class="wb-metric-fill ${state.analyses.length ? tone : ''}" style="width:${val}%"></div></div>
                  </div>
                `).join('')}
              </div>
              <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;border-top:1px solid var(--wb-border);padding-top:12px;">
                ${Object.entries(typeCounts).map(([k, v]) => `
                  <div style="text-align:center;">
                    <div style="font-size:18px;font-weight:700;font-family:ui-monospace,monospace;">${v}</div>
                    <div style="font-size:11px;color:var(--wb-muted);">${typeLabels[k]}</div>
                    <div class="wb-metric-track" style="height:3px;margin-top:4px;"><div class="wb-metric-fill" style="width:${Math.round((v / maxTypeCount) * 100)}%"></div></div>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>

          <div class="wb-card" style="margin:0;">
            <h3>常用操作入口</h3>
            <div class="wb-quick-grid">
              <button type="button" class="wb-quick-btn" data-jump="canvas">
                <strong>⊞ 打开阅读画布</strong>
                <span>后台内浏览与检索文章节点画布</span>
              </button>
              <button type="button" class="wb-quick-btn" data-jump="analyses">
                <strong>◎ 审查核查记录</strong>
                <span>查看真实性评分与三+一时间轴</span>
              </button>
              <button type="button" class="wb-quick-btn" data-jump="posts">
                <strong>▤ 文章管理</strong>
                <span>Markdown 分屏写作、发布与回收站</span>
              </button>
              <button type="button" class="wb-quick-btn" data-jump="terms">
                <strong>▦ 分类与标签</strong>
                <span>维护内容归档维度与排序</span>
              </button>
              <button type="button" class="wb-quick-btn" data-jump="announcement">
                <strong>◷ 全站公告管理</strong>
                <span>${state.announcement.enabled ? '当前状态：已开启展示' : '当前状态：未开启'}</span>
              </button>
              <button type="button" class="wb-quick-btn" data-jump="system">
                <strong>⛨ 系统与安全状态</strong>
                <span>查看模型密钥/同步状态与数据备份</span>
              </button>
            </div>
          </div>

          <div class="wb-dash-grid-2">
            <div class="wb-card" style="margin:0;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                <h3 style="margin:0;">最近核查记录</h3>
                <button type="button" class="wb-btn sm" data-jump="analyses">查看全部</button>
              </div>
              ${state.analyses.length ? `
                <div class="wb-table-wrap">
                  <table class="wb-table">
                    <thead><tr><th>标题</th><th>类型</th><th class="num">真/时/准</th><th>操作</th></tr></thead>
                    <tbody>
                      ${state.analyses.slice(0, 5).map(a => `
                        <tr>
                          <td>${esc(a.title.slice(0, 28))}</td>
                          <td>${esc(typeLabels[a.contentType] || '内容')}</td>
                          <td class="num">${esc(a.authScore)}/${esc(a.timeScore)}/${esc(a.accScore)}</td>
                          <td><button type="button" class="wb-btn sm" data-open-analysis="${a.id}">查看</button></td>
                        </tr>`).join('')}
                    </tbody>
                  </table>
                </div>
              ` : '<div class="wb-empty" style="padding:18px 8px;">暂无核查记录，可前往 <a href="/analyze/" style="text-decoration:underline;">前台分析台</a> 提交测试。</div>'}
            </div>

            <div class="wb-card" style="margin:0;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                <h3 style="margin:0;">最近更新文章</h3>
                <button type="button" class="wb-btn sm" data-jump="posts">管理文章</button>
              </div>
              <div class="wb-table-wrap">
                <table class="wb-table">
                  <thead><tr><th>文章标题</th><th>状态</th><th class="num">更新日期</th><th>操作</th></tr></thead>
                  <tbody>
                    ${state.posts.filter(p => !p.deletedAt).slice(0, 5).map(p => `
                      <tr>
                        <td>${esc(p.title.slice(0, 26))}</td>
                        <td><span class="wb-badge ${p.draft ? 'draft' : 'pub'}">${p.draft ? '草稿' : '已发布'}</span></td>
                        <td class="num">${esc(String(p.updatedAt || p.publishedAt || '').slice(0, 10))}</td>
                        <td><button type="button" class="wb-btn sm" data-open-post="${esc(p.slug)}">编辑</button></td>
                      </tr>`).join('') || '<tr><td colspan="4" class="wb-empty">暂无文章</td></tr>'}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>`;

    pane.querySelector('#wb-dash-new-post')?.addEventListener('click', () => {
      switchModule('posts');
      createNewPostDraft();
    });
    pane.querySelectorAll('[data-jump]').forEach(btn => {
      btn.addEventListener('click', () => switchModule(btn.dataset.jump));
    });
    pane.querySelectorAll('[data-open-analysis]').forEach(btn => {
      btn.addEventListener('click', () => {
        switchModule('analyses');
        selectAnalysis(Number(btn.dataset.openAnalysis), true);
      });
    });
    pane.querySelectorAll('[data-open-post]').forEach(btn => {
      btn.addEventListener('click', () => {
        selectPost(btn.dataset.openPost);
        switchModule('posts');
      });
    });
    pane.querySelectorAll('[data-stats-range]').forEach(btn => {
      btn.addEventListener('click', async () => {
        state.statsRange = Number(btn.dataset.statsRange) === 30 ? 30 : 7;
        try {
          state.overview = await api(`/api/v1/admin/stats/overview?range=${state.statsRange}`);
          renderDashboard(pane);
        } catch (err) { toast(err.message, true); }
      });
    });
  }

  function renderAnalysisDetail(pane) {
    const detail = state.selectedAnalysisDetail;
    const summaryRow = state.analyses.find(a => a.id === state.selectedAnalysisId);
    if (!summaryRow) {
      pane.innerHTML = `<div class="wb-empty" style="margin-top:60px;">选择一条核查记录查看详情，或前往 <a href="/analyze/" style="text-decoration:underline;">前台分析台</a> 提交内容。</div>`;
      return;
    }
    if (!detail) {
      pane.innerHTML = `<div class="wb-empty" style="margin-top:60px;">正在读取核查详情与三+一时间轴…</div>`;
      return;
    }
    const r = detail.result || {};
    const trackNames = { official: '官方政策', commercial: '商业逐利', public: '民生公正', rumor: '＋小道推断' };
    const safeUrl = safeHref(detail.sourceUrl);
    pane.innerHTML = `
      <div class="wb-editor-bar">
        <div class="wb-editor-bar-left">
          <strong>核查记录 #${detail.id}</strong>
          <span class="wb-badge">${esc(r.overallVerdict || '已归档')}</span>
        </div>
        <div class="wb-editor-bar-right">
          ${safeUrl ? `<a class="wb-btn" href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer">↗ 原始链接</a>` : ''}
          <button type="button" class="wb-btn" id="wb-an-export">导出 JSON</button>
          <button type="button" class="wb-btn danger" id="wb-an-delete">删除记录</button>
        </div>
      </div>
      <div class="wb-editor-scroll">
        <div class="wb-card">
          <h3 style="font-size:17px;margin-bottom:8px;">${esc(r.title || summaryRow.title)}</h3>
          <p style="margin:0 0 12px;color:var(--wb-ink-2);line-height:1.7;">${esc(r.summary || '')}</p>
          <div style="font-size:12px;color:var(--wb-muted);border-top:1px solid var(--wb-border);padding-top:10px;">
            核心论断：${esc(r.coreClaim || '—')} · 创建时间：${esc(String(detail.createdAt || '').slice(0, 19).replace('T', ' '))}
          </div>
        </div>
        <div class="wb-verdict-row">
          ${[
            ['真实性', r.authenticity],
            ['时效性', r.timeliness],
            ['准确性', r.accuracy],
          ].map(([label, d]) => `
            <div class="wb-verdict-box">
              <div class="wb-verdict-box-head"><strong>${label}</strong><span class="wb-verdict-box-score">${esc(d?.score ?? 0)}</span></div>
              <div style="font-size:12px;font-weight:600;">${esc(d?.verdict || '待核实')}</div>
              <div style="font-size:11.5px;color:var(--wb-muted);line-height:1.55;">${esc(d?.rationale || '')}</div>
            </div>`).join('')}
        </div>
        <div class="wb-card">
          <h3>反流量偏差审查</h3>
          <div class="wb-verdict-row" style="margin-bottom:10px;">
            ${[
              ['断章', r.trafficAudit?.outOfContext],
              ['取义', r.trafficAudit?.distortion],
              ['搞对立', r.trafficAudit?.polarization],
            ].map(([name, item]) => `
              <div class="wb-verdict-box">
                <div class="wb-verdict-box-head"><strong>${name}</strong><span class="wb-badge ${item?.level === '高' ? 'trash' : item?.level === '低' ? 'pub' : 'draft'}">风险：${esc(item?.level || '中')}</span></div>
                <div style="font-size:12px;color:var(--wb-ink-2);line-height:1.55;">${esc(item?.note || '')}</div>
              </div>`).join('')}
          </div>
          <div style="font-size:12px;color:var(--wb-muted);">编辑提醒：${esc(r.trafficAudit?.originalIntentNote || '')}</div>
        </div>
        <div class="wb-card">
          <h3>三+一时间轴（${(r.timeline || []).length} 个节点）</h3>
          <div class="wb-tl-list">
            ${(r.timeline || []).map(entry => `
              <div class="wb-tl-row ${esc(entry.track)}">
                <div class="wb-tl-row-meta">
                  <strong>${esc(trackNames[entry.track] || entry.track)}</strong>
                  <span>·</span><span>${esc(entry.date)}</span>
                  <span>·</span><span>${esc(entry.stage)}</span>
                  <span>·</span><span>可信度：${esc(entry.confidence)}</span>
                </div>
                <strong style="font-size:13.5px;">${esc(entry.headline)}</strong>
                <div style="font-size:12.5px;color:var(--wb-ink-2);line-height:1.6;">${esc(entry.detail)}</div>
                ${entry.sourceHint ? `<div style="font-size:11.5px;color:var(--wb-muted);">线索：${esc(entry.sourceHint)}</div>` : ''}
              </div>`).join('') || '<div class="wb-empty">暂无时间轴节点</div>'}
          </div>
        </div>
      </div>`;

    pane.querySelector('#wb-an-export')?.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(detail, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `analysis-${detail.id}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast('已导出核查报告 JSON');
    });
    pane.querySelector('#wb-an-delete')?.addEventListener('click', async () => {
      if (!(await showConfirm('删除核查记录', `确定删除核查记录 #${detail.id} 吗？`, '删除'))) return;
      try {
        await api(`/api/v1/analyses/${detail.id}`, { method: 'DELETE' });
        state.analyses = state.analyses.filter(a => a.id !== detail.id);
        state.selectedAnalysisId = state.analyses[0]?.id || null;
        state.selectedAnalysisDetail = null;
        if (state.selectedAnalysisId) selectAnalysis(state.selectedAnalysisId, false);
        toast('已删除核查记录');
        renderAll();
      } catch (err) { toast(err.message, true); }
    });
  }

  function renderCanvasModule(pane) {
    pane.innerHTML = `
      <div class="wb-editor-bar">
        <div class="wb-editor-bar-left">
          <strong>阅读画布</strong>
          <span style="font-size:12px;color:var(--wb-muted);">已迁入管理后台 · 与文章、标签和工作台配置实时同步</span>
        </div>
        <div class="wb-editor-bar-right">
          <button type="button" class="wb-btn" id="wb-canvas-new-post">+ 新建文章</button>
          <button type="button" class="wb-btn" id="wb-canvas-refresh">↻ 刷新画布</button>
          <a class="wb-btn primary" href="/admin/canvas/" target="_blank" rel="noopener noreferrer">↗ 新窗口打开</a>
        </div>
      </div>
      <div class="wb-canvas-frame-wrap">
        <iframe id="wb-canvas-frame" class="wb-canvas-frame" src="/admin/canvas/" title="阅读画布管理视图"></iframe>
      </div>`;
    pane.querySelector('#wb-canvas-new-post')?.addEventListener('click', () => {
      switchModule('posts');
      createNewPostDraft();
    });
    pane.querySelector('#wb-canvas-refresh')?.addEventListener('click', () => {
      const frame = pane.querySelector('#wb-canvas-frame');
      if (frame) {
        try { frame.contentWindow.location.reload(); }
        catch { frame.src = `/admin/canvas/?t=${Date.now()}`; }
      }
      toast('已刷新阅读画布');
    });
  }

  function buildConstellationGraph() {
    const nodes = [];
    const edges = [];
    const tagMap = new Map();
    const publishedPosts = state.posts.filter(p => !p.deletedAt);

    for (const p of publishedPosts) {
      const pid = `post:${p.slug}`;
      nodes.push({
        id: pid,
        type: 'post',
        label: p.title || p.slug,
        sub: p.draft ? '草稿' : '已发布',
        summary: p.summary || '',
        slug: p.slug,
        date: String(p.updatedAt || p.publishedAt || '').slice(0, 10),
        tags: Array.isArray(p.tags) ? p.tags : [],
      });
      for (const tag of (Array.isArray(p.tags) ? p.tags : [])) {
        const key = String(tag).trim();
        if (!key) continue;
        const tid = `tag:${key}`;
        if (!tagMap.has(tid)) {
          tagMap.set(tid, { id: tid, type: 'tag', label: `#${key}`, rawTag: key, count: 0, summary: `关联文章与主题聚类` });
        }
        tagMap.get(tid).count += 1;
        edges.push({ from: tid, to: pid });
      }
    }
    for (const t of state.tags) {
      const key = String(t.name || t.slug).trim();
      const tid = `tag:${key}`;
      if (key && !tagMap.has(tid)) {
        tagMap.set(tid, { id: tid, type: 'tag', label: `#${key}`, rawTag: key, count: 0, summary: t.description || '站内标签索引' });
      }
    }
    nodes.push(...tagMap.values());

    for (const a of state.analyses.slice(0, 18)) {
      const aid = `analysis:${a.id}`;
      nodes.push({
        id: aid,
        type: 'analysis',
        analysisId: a.id,
        label: a.title || `核查 #${a.id}`,
        sub: `真 ${a.authScore} · 时 ${a.timeScore} · 准 ${a.accScore}`,
        summary: a.overallVerdict || a.summary || '',
        date: String(a.createdAt || '').slice(0, 10),
      });
      const firstTag = [...tagMap.values()][0];
      if (firstTag) edges.push({ from: firstTag.id, to: aid });
    }

    const filteredNodes = nodes.filter(n => state.mapFilter === 'all' || n.type === state.mapFilter);
    const idSet = new Set(filteredNodes.map(n => n.id));
    const filteredEdges = edges.filter(e => idSet.has(e.from) && idSet.has(e.to));

    const W = 920;
    const H = 460;
    const cx = W / 2;
    const cy = H / 2;

    if (state.mapLayout === 'grid') {
      const cols = Math.max(3, Math.ceil(Math.sqrt(Math.max(1, filteredNodes.length))));
      const gapX = (W - 140) / Math.max(1, cols - 1);
      const rows = Math.max(1, Math.ceil(filteredNodes.length / cols));
      const gapY = rows === 1 ? 0 : (H - 120) / (rows - 1);
      filteredNodes.forEach((n, idx) => {
        const c = idx % cols;
        const r = Math.floor(idx / cols);
        n.x = 70 + c * gapX;
        n.y = rows === 1 ? cy : 60 + r * gapY;
      });
    } else if (state.mapLayout === 'cluster') {
      const groups = {
        tag: filteredNodes.filter(n => n.type === 'tag'),
        post: filteredNodes.filter(n => n.type === 'post'),
        analysis: filteredNodes.filter(n => n.type === 'analysis'),
      };
      const centers = {
        tag: [cx, cy - 115],
        post: [cx - 210, cy + 75],
        analysis: [cx + 210, cy + 75],
      };
      Object.entries(groups).forEach(([type, list]) => {
        const [gx, gy] = centers[type];
        list.forEach((n, i) => {
          const angle = (Math.PI * 2 * i) / Math.max(1, list.length) - Math.PI / 2;
          const rx = list.length <= 1 ? 0 : Math.min(185, 65 + list.length * 16);
          const ry = list.length <= 1 ? 0 : Math.min(95, 42 + list.length * 9);
          n.x = clamp(gx + Math.cos(angle) * rx, 56, W - 56);
          n.y = clamp(gy + Math.sin(angle) * ry, 46, H - 46);
        });
      });
    } else {
      const tags = filteredNodes.filter(n => n.type === 'tag');
      const others = filteredNodes.filter(n => n.type !== 'tag');
      tags.forEach((n, i) => {
        const angle = (Math.PI * 2 * i) / Math.max(1, tags.length) - Math.PI / 2;
        const r = tags.length <= 1 ? 0 : 96;
        n.x = cx + Math.cos(angle) * r;
        n.y = cy + Math.sin(angle) * r;
      });
      others.forEach((n, i) => {
        const angle = (Math.PI * 2 * i) / Math.max(1, others.length) - Math.PI / 4;
        const rx = others.length <= 1 ? 0 : 320;
        const ry = others.length <= 1 ? 0 : 172;
        n.x = cx + Math.cos(angle) * rx;
        n.y = cy + Math.sin(angle) * ry;
      });
    }
    return { nodes: filteredNodes, edges: filteredEdges, width: W, height: H };
  }

  function renderCanvasMap(pane) {
    const graph = buildConstellationGraph();
    const nodeById = new Map(graph.nodes.map(n => [n.id, n]));
    if (state.mapSelectedNodeId && !nodeById.has(state.mapSelectedNodeId)) state.mapSelectedNodeId = null;
    const selected = state.mapSelectedNodeId ? nodeById.get(state.mapSelectedNodeId) : graph.nodes[0] || null;
    const neighbors = new Set();
    if (selected) {
      neighbors.add(selected.id);
      for (const e of graph.edges) {
        if (e.from === selected.id) neighbors.add(e.to);
        if (e.to === selected.id) neighbors.add(e.from);
      }
    }
    const colorOf = type => type === 'tag' ? 'var(--wb-warn)' : type === 'analysis' ? 'var(--wb-success)' : 'var(--wb-accent)';
    const labelOf = type => type === 'tag' ? '标签' : type === 'analysis' ? '核查' : '文章';
    const short = (str, max = 12) => {
      const s = String(str || '');
      return s.length > max ? `${s.slice(0, max)}…` : s;
    };

    pane.innerHTML = `
      <div class="wb-editor-scroll">
        <div class="wb-page-wrap">
          <div class="wb-page-header">
            <div>
              <h1>知识星图 · 节点关系探索</h1>
              <p>实时汇聚站内文章、标签与核查记录，点击节点即可高亮关联路径并直接跳转编辑。</p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="wb-btn" data-jump="canvas">⊞ 切回画布全景</button>
              <button type="button" class="wb-btn primary" data-jump="canvasNotes">◧ 打开灵感便签墙</button>
            </div>
          </div>

          <div class="wb-map-layout">
            <div class="wb-map-stage">
              <div class="wb-map-toolbar">
                <div class="wb-segmented">
                  ${[['all', '全部'], ['post', '文章'], ['tag', '标签'], ['analysis', '核查']].map(([k, l]) =>
                    `<button type="button" data-map-filter="${k}" class="${state.mapFilter === k ? 'active' : ''}">${l}</button>`
                  ).join('')}
                </div>
                <div class="wb-segmented">
                  ${[['radial', '放射星图'], ['cluster', '主题聚类'], ['grid', '网格矩阵']].map(([k, l]) =>
                    `<button type="button" data-map-layout="${k}" class="${state.mapLayout === k ? 'active' : ''}">${l}</button>`
                  ).join('')}
                </div>
                <div style="display:flex;align-items:center;gap:6px;font-size:11px;color:var(--wb-muted);">
                  <span>缩放 ${Math.round(state.mapZoom * 100)}%</span>
                  <input type="range" id="wb-map-zoom" min="75" max="150" value="${Math.round(state.mapZoom * 100)}" style="width:78px;">
                </div>
              </div>
              <div class="wb-map-viewport">
                ${graph.nodes.length ? `
                  <svg class="wb-map-svg" id="wb-map-svg" viewBox="0 0 ${graph.width} ${graph.height}" style="transform:scale(${state.mapZoom});" role="img" aria-label="站内知识星图">
                    ${graph.edges.map(e => {
                      const a = nodeById.get(e.from);
                      const b = nodeById.get(e.to);
                      if (!a || !b) return '';
                      const isHot = selected && (e.from === selected.id || e.to === selected.id);
                      const isDim = selected && !isHot;
                      return `<line class="wb-map-edge ${isHot ? 'hot' : isDim ? 'dim' : ''}" x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" />`;
                    }).join('')}
                    ${graph.nodes.map(n => {
                      const isActive = selected && n.id === selected.id;
                      const isDim = selected && !neighbors.has(n.id);
                      const r = n.type === 'tag' ? 16 : n.type === 'analysis' ? 13 : 14;
                      const c = colorOf(n.type);
                      return `<g class="wb-map-node ${isActive ? 'active' : ''} ${isDim ? 'dim' : ''}" data-map-node="${esc(n.id)}" transform="translate(${n.x.toFixed(1)}, ${n.y.toFixed(1)})">
                        <circle r="${isActive ? r + 3 : r}" fill="${c}" fill-opacity="0.16" stroke="${c}" stroke-width="${isActive ? 2.6 : 1.6}" />
                        <circle r="4.5" fill="${c}" />
                        <text y="${r + 15}" text-anchor="middle">${esc(short(n.label, 14))}</text>
                      </g>`;
                    }).join('')}
                  </svg>
                ` : '<div class="wb-empty">当前筛选条件下暂无节点</div>'}
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 14px;border-top:1px solid var(--wb-border);background:var(--wb-surface-2);">
                <div class="wb-map-legend">
                  <span><i style="background:var(--wb-accent);"></i>文章</span>
                  <span><i style="background:var(--wb-warn);"></i>标签</span>
                  <span><i style="background:var(--wb-success);"></i>核查记录</span>
                </div>
                <span style="font-size:11px;color:var(--wb-muted);">${graph.nodes.length} 个节点 · ${graph.edges.length} 条连线</span>
              </div>
            </div>

            <aside class="wb-map-inspector">
              ${selected ? `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                  <span class="wb-badge">${labelOf(selected.type)}</span>
                  <span style="font-size:11px;color:var(--wb-muted);">${esc(selected.date || (selected.count != null ? `${selected.count} 篇关联` : ''))}</span>
                </div>
                <h3>${esc(selected.label)}</h3>
                <p style="margin:0;font-size:12.5px;line-height:1.65;color:var(--wb-ink-2);">${esc(selected.summary || '点击下方按钮直接进入管理编辑或新建关联内容。')}</p>
                <div style="border-top:1px solid var(--wb-border);padding-top:10px;display:grid;gap:6px;font-size:12px;">
                  <div style="color:var(--wb-muted);">直接相连节点：<strong>${Math.max(0, neighbors.size - 1)}</strong></div>
                  ${selected.sub ? `<div style="color:var(--wb-muted);">状态：${esc(selected.sub)}</div>` : ''}
                  ${(selected.tags || []).length ? `<div style="display:flex;flex-wrap:wrap;gap:5px;">${selected.tags.map(t => `<span class="wb-badge">#${esc(t)}</span>`).join('')}</div>` : ''}
                </div>
                <div style="margin-top:auto;display:grid;gap:8px;">
                  ${selected.type === 'post' ? `<button type="button" class="wb-btn primary" id="wb-map-open-post">编辑此文章</button>` : ''}
                  ${selected.type === 'analysis' ? `<button type="button" class="wb-btn primary" id="wb-map-open-analysis">查看核查详情</button>` : ''}
                  ${selected.type === 'tag' ? `<button type="button" class="wb-btn primary" id="wb-map-new-with-tag">以此标签新建文章</button>` : ''}
                  <button type="button" class="wb-btn" id="wb-map-to-pin">加入灵感便签墙</button>
                </div>
              ` : '<div class="wb-empty">点击任意节点查看关联信息</div>'}
            </aside>
          </div>
        </div>
      </div>`;

    pane.querySelectorAll('[data-jump]').forEach(btn => btn.addEventListener('click', () => switchModule(btn.dataset.jump)));
    pane.querySelectorAll('[data-map-filter]').forEach(btn => {
      btn.addEventListener('click', () => { state.mapFilter = btn.dataset.mapFilter; renderCanvasMap(pane); });
    });
    pane.querySelectorAll('[data-map-layout]').forEach(btn => {
      btn.addEventListener('click', () => { state.mapLayout = btn.dataset.mapLayout; renderCanvasMap(pane); });
    });
    pane.querySelector('#wb-map-zoom')?.addEventListener('input', e => {
      state.mapZoom = Number(e.target.value || 100) / 100;
      const svg = pane.querySelector('#wb-map-svg');
      if (svg) svg.style.transform = `scale(${state.mapZoom})`;
      e.target.previousElementSibling.textContent = `缩放 ${e.target.value}%`;
    });
    pane.querySelectorAll('[data-map-node]').forEach(el => {
      el.addEventListener('click', () => {
        state.mapSelectedNodeId = el.dataset.mapNode;
        renderCanvasMap(pane);
      });
    });
    pane.querySelector('#wb-map-open-post')?.addEventListener('click', () => {
      if (selected?.slug) { selectPost(selected.slug); switchModule('posts'); }
    });
    pane.querySelector('#wb-map-open-analysis')?.addEventListener('click', () => {
      if (selected?.analysisId) { selectAnalysis(selected.analysisId, false); switchModule('analyses'); }
    });
    pane.querySelector('#wb-map-new-with-tag')?.addEventListener('click', () => {
      switchModule('posts');
      createNewPostDraft({ meta: { title: `${selected.rawTag} 专题笔记`, tags: [selected.rawTag] }, body: `## 背景与线索\n\n- \n` });
    });
    pane.querySelector('#wb-map-to-pin')?.addEventListener('click', () => {
      if (!selected) return;
      state.pinNotes.push({
        id: uid('pin'),
        text: `【${labelOf(selected.type)}】${selected.label}\n${selected.summary || ''}`.trim(),
        tone: selected.type === 'tag' ? 'ochre' : selected.type === 'analysis' ? 'jade' : 'sky',
        x: 36 + ((state.pinNotes.length * 42) % 480),
        y: 36 + ((state.pinNotes.length * 28) % 240),
        rot: ((state.pinNotes.length % 5) - 2) * 0.9,
        pinned: false,
      });
      saveJsonStorage(STORAGE_PINBOARD, state.pinNotes);
      renderNav();
      toast('已添加到灵感便签墙');
    });
  }

  function renderCanvasNotes(pane) {
    if (!Array.isArray(state.pinNotes)) state.pinNotes = defaultPinNotes();
    const tones = [
      ['paper', '#FFFDF7', '宣纸白'],
      ['sky', '#EEF4FA', '墨青蓝'],
      ['ochre', '#FBF1DE', '暖赭黄'],
      ['jade', '#ECF5F0', '苔原绿'],
    ];

    pane.innerHTML = `
      <div class="wb-editor-scroll">
        <div class="wb-page-wrap">
          <div class="wb-page-header">
            <div>
              <h1>灵感便签墙</h1>
              <p>自由拖拽整理选题、线索与草稿碎片，支持一键转为文章草稿。便签保存在当前浏览器本机。</p>
            </div>
            <div class="wb-pinboard-bar">
              <div class="wb-color-dots" role="radiogroup" aria-label="新便签纸张色">
                ${tones.map(([k, bg, label]) => `<button type="button" class="wb-color-dot ${state.pinTone === k ? 'active' : ''}" data-pin-tone="${k}" title="${label}" style="background:${bg};"></button>`).join('')}
              </div>
              <button type="button" class="wb-btn primary" id="wb-pin-add">+ 贴一张便签</button>
              <button type="button" class="wb-btn" id="wb-pin-tidy">整理对齐</button>
            </div>
          </div>

          <div class="wb-pinboard-stage" id="wb-pinboard-stage">
            ${state.pinNotes.map((n, idx) => `
              <div class="wb-pin-note tone-${esc(n.tone || 'paper')} ${n.pinned ? 'pinned' : ''}" data-pin-id="${esc(n.id)}" style="left:${Math.max(8, Number(n.x || 20))}px;top:${Math.max(8, Number(n.y || 20))}px;transform:rotate(${Number(n.rot || 0)}deg);z-index:${10 + idx};">
                <textarea placeholder="写下一条线索、选题或备忘…">${esc(n.text || '')}</textarea>
                <div class="wb-pin-note-foot">
                  <div>
                    <button type="button" data-pin-toggle="${esc(n.id)}" title="${n.pinned ? '取消置顶' : '换蓝色图钉置顶'}">${n.pinned ? '● 已钉' : '○ 置顶'}</button>
                    <button type="button" data-pin-to-post="${esc(n.id)}" title="转为文章草稿">转文章</button>
                  </div>
                  <button type="button" class="del" data-pin-del="${esc(n.id)}" title="删除便签">✕</button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>`;

    const stage = pane.querySelector('#wb-pinboard-stage');
    pane.querySelectorAll('[data-pin-tone]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.pinTone = btn.dataset.pinTone;
        pane.querySelectorAll('[data-pin-tone]').forEach(b => b.classList.toggle('active', b.dataset.pinTone === state.pinTone));
      });
    });
    pane.querySelector('#wb-pin-add')?.addEventListener('click', () => {
      const n = state.pinNotes.length;
      state.pinNotes.push({
        id: uid('pin'),
        text: '',
        tone: state.pinTone,
        x: 28 + ((n * 44) % Math.max(180, (stage?.clientWidth || 720) - 260)),
        y: 28 + ((n * 30) % 260),
        rot: ((n % 5) - 2) * 1.1,
        pinned: false,
      });
      saveJsonStorage(STORAGE_PINBOARD, state.pinNotes);
      renderNav();
      renderCanvasNotes(pane);
    });
    pane.querySelector('#wb-pin-tidy')?.addEventListener('click', () => {
      const stageW = stage?.clientWidth || 820;
      const cols = Math.max(1, Math.floor((stageW - 24) / 248));
      state.pinNotes.forEach((note, i) => {
        note.x = 22 + (i % cols) * 246;
        note.y = 22 + Math.floor(i / cols) * 178;
        note.rot = 0;
      });
      saveJsonStorage(STORAGE_PINBOARD, state.pinNotes);
      renderCanvasNotes(pane);
      toast('已整齐排列所有便签');
    });

    pane.querySelectorAll('.wb-pin-note').forEach(el => {
      const id = el.dataset.pinId;
      const note = state.pinNotes.find(x => x.id === id);
      if (!note) return;
      const ta = el.querySelector('textarea');
      ta?.addEventListener('input', () => {
        note.text = ta.value;
        saveJsonStorage(STORAGE_PINBOARD, state.pinNotes);
      });
      el.addEventListener('pointerdown', e => {
        if (e.target.closest('textarea, button')) return;
        e.preventDefault();
        const startX = e.clientX;
        const startY = e.clientY;
        const origX = note.x || 20;
        const origY = note.y || 20;
        el.classList.add('dragging');
        const onMove = ev => {
          const maxX = Math.max(16, (stage?.clientWidth || 800) - 234);
          const maxY = Math.max(16, (stage?.clientHeight || 520) - 166);
          note.x = clamp(origX + (ev.clientX - startX), 8, maxX);
          note.y = clamp(origY + (ev.clientY - startY), 8, maxY);
          el.style.left = `${note.x}px`;
          el.style.top = `${note.y}px`;
        };
        const onUp = () => {
          el.classList.remove('dragging');
          saveJsonStorage(STORAGE_PINBOARD, state.pinNotes);
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
      });
    });

    pane.querySelectorAll('[data-pin-toggle]').forEach(btn => {
      btn.addEventListener('click', () => {
        const note = state.pinNotes.find(x => x.id === btn.dataset.pinToggle);
        if (note) { note.pinned = !note.pinned; saveJsonStorage(STORAGE_PINBOARD, state.pinNotes); renderCanvasNotes(pane); }
      });
    });
    pane.querySelectorAll('[data-pin-del]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.pinNotes = state.pinNotes.filter(x => x.id !== btn.dataset.pinDel);
        saveJsonStorage(STORAGE_PINBOARD, state.pinNotes);
        renderNav();
        renderCanvasNotes(pane);
      });
    });
    pane.querySelectorAll('[data-pin-to-post]').forEach(btn => {
      btn.addEventListener('click', () => {
        const note = state.pinNotes.find(x => x.id === btn.dataset.pinToPost);
        if (!note) return;
        const lines = String(note.text || '').trim().split('\n');
        const title = (lines[0] || '便签整理草稿').slice(0, 32);
        switchModule('posts');
        createNewPostDraft({ meta: { title, summary: lines[0] || '', tags: ['灵感整理'] }, body: `${note.text || ''}\n\n## 补充核查\n\n- \n` });
      });
    });
  }

  function generateSparkCard(mode) {
    const tagPool = state.tags.map(t => t.name).filter(Boolean);
    const catPool = state.categories.map(c => c.name).filter(Boolean);
    const postPool = state.posts.filter(p => !p.deletedAt).map(p => p.title).filter(Boolean);
    const pick = (arr, fallback) => arr.length ? arr[Math.floor(Math.random() * arr.length)] : fallback;
    const topic = pick([...tagPool, ...catPool], pick(['公共议题', '数字消费', '城市生活', 'AI 与内容生态', '平台算法'], '公共议题'));
    const refPost = pick(postPool, '站内近期归档');

    const templates = {
      angle: [
        { kicker: '写作灵感 · 反常识切口', title: `关于「${topic}」，最容易被忽略的常识是什么？`, body: `尝试从读者天天见到、却很少追问的细节入手，与《${refPost}》形成呼应。`, outline: ['一个被广泛转述但缺少出处的说法', '把镜头拉远到事件发生前 30 天', '留下一个可供读者继续核验的公开来源'] },
        { kicker: '写作灵感 · 时间纵深', title: `如果半年后再回头看「${topic}」，什么信息仍然成立？`, body: `剔除情绪化的即时标题，只保留可复查的事实与时间节点。`, outline: ['当时的主流情绪与爆款标题', '事后补充的权威通报或数据', '可以沉淀进阅读画布的长期结论'] },
      ],
      verify: [
        { kicker: '核查视角 · 三维体检', title: `拆解一条与「${topic}」相关的热传截图或短视频`, body: `对照「真实性、时效性、准确性」逐项列出可验证与待证伪的关键点。`, outline: ['是否抽离了前后语境（断章/取义）', '拍摄时间与当前传播时间是否一致', '信源级别与利益相关方是谁'] },
        { kicker: '核查视角 · 情绪降噪', title: `把煽动性标题改写成中性陈述：以「${topic}」为例`, body: `识别煽动对立的修辞，用克制而准确的事实描述还原真相。`, outline: ['标出制造焦虑或站队的词汇', '补充缺失的第三方视角', '给读者一个清晰的核验清单'] },
      ],
      timeline: [
        { kicker: '三+一推演 · 叙事沙盘', title: `为「${topic}」建立三+一时间轴专题卡片`, body: `分别梳理官方政策、商业逐利、民生公正三条主线，并将未经证实的小道推断单独隔离。`, outline: ['官方政策：公告、法规或监管节点', '商业逐利：平台流量、补贴或商业动机', '民生公正：普通人的真实影响与反馈', '小道推断（未证实）：明确标注存疑来源'] },
      ],
    };
    const pool = templates[mode] || templates.angle;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    return { id: uid('spark'), mode, createdAt: new Date().toLocaleTimeString(), ...chosen };
  }

  function renderCanvasSpark(pane) {
    if (!state.sparkCurrent) {
      state.sparkCurrent = generateSparkCard(state.sparkMode);
    }
    const card = state.sparkCurrent;

    pane.innerHTML = `
      <div class="wb-editor-scroll">
        <div class="wb-page-wrap">
          <div class="wb-page-header">
            <div>
              <h1>选题抽卡 · 内容策划台</h1>
              <p>结合站内真实标签、分类与归档文章，随机抽取写作角度、核查任务或「三+一」时间轴推演卡。</p>
            </div>
            <div class="wb-segmented">
              ${[['angle', '写作灵感'], ['verify', '核查视角'], ['timeline', '三+一推演']].map(([k, l]) =>
                `<button type="button" data-spark-mode="${k}" class="${state.sparkMode === k ? 'active' : ''}">${l}</button>`
              ).join('')}
            </div>
          </div>

          <div class="wb-spark-grid">
            <div class="wb-spark-card" id="wb-spark-card">
              <div class="wb-spark-kicker">
                <span>${esc(card.kicker)}</span>
                <span>${esc(card.createdAt || '')}</span>
              </div>
              <h2 class="wb-spark-title">${esc(card.title)}</h2>
              <p class="wb-spark-body">${esc(card.body)}</p>
              <div class="wb-spark-outline">
                <strong>建议结构</strong>
                ${(card.outline || []).map((line, i) => `<div>${i + 1}. ${esc(line)}</div>`).join('')}
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;padding-top:6px;">
                <button type="button" class="wb-btn primary" id="wb-spark-draw">↻ 再抽一张</button>
                <button type="button" class="wb-btn" id="wb-spark-save">☆ 收藏记录</button>
                <button type="button" class="wb-btn" id="wb-spark-to-post">以此新建文章</button>
                <a class="wb-btn" href="/">前往前台核查 ↗</a>
              </div>
            </div>

            <div class="wb-card" style="margin:0;">
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
                <h3 style="margin:0;">已收藏选题（${state.sparkHistory.length}）</h3>
                ${state.sparkHistory.length ? '<button type="button" class="wb-btn sm" id="wb-spark-clear">清空</button>' : ''}
              </div>
              <div class="wb-spark-history">
                ${state.sparkHistory.length ? state.sparkHistory.map(h => `
                  <div class="wb-spark-hist-item">
                    <div style="font-size:10.5px;color:var(--wb-muted);">${esc(h.kicker)} · ${esc(h.createdAt || '')}</div>
                    <strong style="font-size:13px;">${esc(h.title)}</strong>
                    <div style="display:flex;gap:6px;margin-top:4px;">
                      <button type="button" class="wb-btn sm" data-spark-load="${esc(h.id)}">查看</button>
                      <button type="button" class="wb-btn sm danger" data-spark-del="${esc(h.id)}">删除</button>
                    </div>
                  </div>
                `).join('') : '<div class="wb-empty" style="padding:26px 12px;">点击「收藏记录」保存你喜欢的选题卡</div>'}
              </div>
            </div>
          </div>
        </div>
      </div>`;

    pane.querySelectorAll('[data-spark-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.sparkMode = btn.dataset.sparkMode;
        state.sparkCurrent = generateSparkCard(state.sparkMode);
        renderCanvasSpark(pane);
      });
    });
    pane.querySelector('#wb-spark-draw')?.addEventListener('click', () => {
      state.sparkCurrent = generateSparkCard(state.sparkMode);
      renderCanvasSpark(pane);
    });
    pane.querySelector('#wb-spark-save')?.addEventListener('click', () => {
      if (!state.sparkHistory.some(x => x.id === card.id)) {
        state.sparkHistory.unshift(card);
        state.sparkHistory = state.sparkHistory.slice(0, 20);
        saveJsonStorage(STORAGE_SPARK_HISTORY, state.sparkHistory);
        renderNav();
        toast('已收藏到选题记录');
        renderCanvasSpark(pane);
      }
    });
    pane.querySelector('#wb-spark-clear')?.addEventListener('click', () => {
      state.sparkHistory = [];
      saveJsonStorage(STORAGE_SPARK_HISTORY, state.sparkHistory);
      renderNav();
      renderCanvasSpark(pane);
    });
    pane.querySelector('#wb-spark-to-post')?.addEventListener('click', () => {
      const md = `${card.body}\n\n## 写作提纲\n\n${(card.outline || []).map((l, i) => `${i + 1}. ${l}`).join('\n')}\n\n## 信源与核验记录\n\n- \n`;
      switchModule('posts');
      createNewPostDraft({ meta: { title: card.title, summary: card.body, tags: [card.mode === 'timeline' ? '三+一' : '选题'] }, body: md });
    });
    pane.querySelectorAll('[data-spark-load]').forEach(btn => {
      btn.addEventListener('click', () => {
        const found = state.sparkHistory.find(x => x.id === btn.dataset.sparkLoad);
        if (found) { state.sparkCurrent = found; renderCanvasSpark(pane); }
      });
    });
    pane.querySelectorAll('[data-spark-del]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.sparkHistory = state.sparkHistory.filter(x => x.id !== btn.dataset.sparkDel);
        saveJsonStorage(STORAGE_SPARK_HISTORY, state.sparkHistory);
        renderNav();
        renderCanvasSpark(pane);
      });
    });
  }

  function renderTermsManager(pane) {
    const resource = state.termResource;
    const list = resource === 'categories' ? state.categories : state.tags;
    const label = resource === 'categories' ? '分类' : '标签';
    const d = state.termDraft || { isNew: true, slug: '', name: '', description: '', sortOrder: list.length, enabled: true };

    pane.innerHTML = `
      <div class="wb-editor-scroll">
        <div class="wb-page-wrap">
          <div class="wb-page-header">
            <div>
              <h1>分类与标签管理</h1>
              <p>维护文章归档维度，用于阅读画布筛选与后台内容组织。</p>
            </div>
            <div class="wb-segmented">
              <button type="button" data-term-res="categories" class="${resource === 'categories' ? 'active' : ''}">分类 (${state.categories.length})</button>
              <button type="button" data-term-res="tags" class="${resource === 'tags' ? 'active' : ''}">标签 (${state.tags.length})</button>
            </div>
          </div>

          <div class="wb-card" style="margin:0;">
            <h3>${d.isNew ? `新增${label}` : `编辑${label}：${esc(d.name)}`}</h3>
            <div class="wb-form-grid">
              <div class="wb-field"><label>名称 *</label><input class="wb-input" id="wb-term-name" value="${esc(d.name)}" placeholder="例如：核查方法 / 社会观察"></div>
              <div class="wb-field"><label>Slug（小写英文、数字、连字符）</label><input class="wb-input" id="wb-term-slug" value="${esc(d.slug)}" placeholder="fact-check" ${!d.isNew ? 'disabled' : ''}></div>
              <div class="wb-field full"><label>描述</label><input class="wb-input" id="wb-term-desc" value="${esc(d.description)}" placeholder="简洁说明该${label}覆盖的主题"></div>
              <div class="wb-field"><label>排序值（越小越靠前）</label><input class="wb-input" type="number" min="0" id="wb-term-sort" value="${Number(d.sortOrder || 0)}"></div>
              <div class="wb-field" style="justify-content:end;"><label class="wb-toggle" style="height:34px;"><input type="checkbox" id="wb-term-enabled" ${d.enabled ? 'checked' : ''}> 启用该${label}</label></div>
            </div>
            <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;">
              ${!d.isNew ? '<button type="button" class="wb-btn" id="wb-term-cancel">取消编辑</button>' : ''}
              <button type="button" class="wb-btn primary" id="wb-term-save">${d.isNew ? `创建${label}` : '保存修改'}</button>
            </div>
          </div>

          <div class="wb-card" style="margin:0;">
            <h3>现有${label}列表（${list.length}）</h3>
            <div class="wb-table-wrap">
              <table class="wb-table">
                <thead><tr><th>名称</th><th>Slug</th><th>描述</th><th class="num">排序</th><th>状态</th><th style="text-align:right;">操作</th></tr></thead>
                <tbody>
                  ${list.map(item => `
                    <tr>
                      <td><strong>${esc(item.name)}</strong></td>
                      <td class="num">${esc(item.slug)}</td>
                      <td>${esc(item.description || '—')}</td>
                      <td class="num">${esc(item.sortOrder)}</td>
                      <td><span class="wb-badge ${item.enabled ? 'pub' : 'draft'}">${item.enabled ? '启用' : '停用'}</span></td>
                      <td><div class="wb-table-actions">
                        <button type="button" class="wb-btn sm" data-edit-term="${esc(item.slug)}">编辑</button>
                        <button type="button" class="wb-btn sm danger" data-del-term="${esc(item.slug)}">删除</button>
                      </div></td>
                    </tr>`).join('') || `<tr><td colspan="6" class="wb-empty">暂无${label}，可在上方新建</td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>`;

    pane.querySelectorAll('[data-term-res]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.termResource = btn.dataset.termRes;
        state.termDraft = null;
        renderTermsManager(pane);
      });
    });
    pane.querySelector('#wb-term-cancel')?.addEventListener('click', () => {
      state.termDraft = null;
      renderTermsManager(pane);
    });
    pane.querySelector('#wb-term-save')?.addEventListener('click', async () => {
      const name = pane.querySelector('#wb-term-name').value.trim();
      const rawSlug = pane.querySelector('#wb-term-slug').value.trim().toLowerCase();
      const description = pane.querySelector('#wb-term-desc').value.trim();
      const sortOrder = Math.max(0, Math.round(Number(pane.querySelector('#wb-term-sort').value || 0)));
      const enabled = pane.querySelector('#wb-term-enabled').checked;
      if (!name) { toast(`请填写${label}名称`, true); return; }
      try {
        if (d.isNew) {
          const payload = { name, description, sortOrder, enabled, ...(rawSlug ? { slug: rawSlug } : {}) };
          const saved = await api(`/api/v1/admin/terms/${resource}`, { method: 'POST', body: JSON.stringify(payload) });
          list.push(saved);
          toast(`已创建${label}`);
        } else {
          const saved = await api(`/api/v1/admin/terms/${resource}/${encodeURIComponent(d.slug)}`, {
            method: 'PATCH',
            body: JSON.stringify({ name, description, sortOrder, enabled }),
          });
          const idx = list.findIndex(x => x.slug === d.slug);
          if (idx >= 0) list[idx] = saved;
          toast(`已更新${label}`);
        }
        state.termDraft = null;
        renderNav();
        renderTermsManager(pane);
      } catch (err) { toast(err.message, true); }
    });
    pane.querySelectorAll('[data-edit-term]').forEach(btn => {
      btn.addEventListener('click', () => {
        const found = list.find(x => x.slug === btn.dataset.editTerm);
        if (found) {
          state.termDraft = { isNew: false, ...found };
          renderTermsManager(pane);
        }
      });
    });
    pane.querySelectorAll('[data-del-term]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const slug = btn.dataset.delTerm;
        if (!(await showConfirm(`删除${label}`, `确定删除${label}「${slug}」吗？`, '删除'))) return;
        try {
          await api(`/api/v1/admin/terms/${resource}/${encodeURIComponent(slug)}`, { method: 'DELETE' });
          if (resource === 'categories') state.categories = state.categories.filter(x => x.slug !== slug);
          else state.tags = state.tags.filter(x => x.slug !== slug);
          state.termDraft = null;
          toast(`已删除${label}`);
          renderNav();
          renderTermsManager(pane);
        } catch (err) { toast(err.message, true); }
      });
    });
  }

  function renderAnnouncementManager(pane) {
    const a = state.announcement;
    pane.innerHTML = `
      <div class="wb-editor-scroll">
        <div class="wb-page-wrap">
          <div class="wb-page-header">
            <div>
              <h1>全站公告管理</h1>
              <p>配置显示在阅读画布顶部的通知横幅，支持即时开启或关闭。</p>
            </div>
            <button type="button" class="wb-btn primary" id="wb-ann-save">保存公告设置</button>
          </div>
          <div class="wb-card" style="margin:0;">
            <h3>实时横幅预览</h3>
            <div class="wb-announce-preview ${a.enabled ? '' : 'disabled'}" id="wb-ann-preview">
              <span>${esc(a.text || '（尚未填写公告内容）')}</span>
              <span style="font-size:11px;white-space:nowrap;">${a.enabled ? '已开启展示' : '已隐藏'}</span>
            </div>
          </div>
          <div class="wb-card" style="margin:0;">
            <div class="wb-field" style="margin-bottom:14px;">
              <label class="wb-toggle"><input type="checkbox" id="wb-ann-enabled" ${a.enabled ? 'checked' : ''}> 开启全站公告横幅</label>
            </div>
            <div class="wb-field">
              <label>公告正文（最多 1000 字）</label>
              <textarea class="wb-textarea" id="wb-ann-text" maxlength="1000" placeholder="例如：欢迎体验新版溯源内容核查台，历史文章已移至后台阅读画布。">${esc(a.text)}</textarea>
            </div>
            <div style="margin-top:8px;font-size:11.5px;color:var(--wb-muted);" id="wb-ann-meta">
              字数：${(a.text || '').length} / 1000${a.updatedAt ? ` · 上次更新：${esc(String(a.updatedAt).slice(0, 19).replace('T', ' '))}` : ''}
            </div>
          </div>
        </div>
      </div>`;

    const refreshPreview = () => {
      const prev = pane.querySelector('#wb-ann-preview');
      if (!prev) return;
      prev.className = `wb-announce-preview ${a.enabled ? '' : 'disabled'}`;
      prev.innerHTML = `<span>${esc(a.text || '（尚未填写公告内容）')}</span><span style="font-size:11px;white-space:nowrap;">${a.enabled ? '已开启展示' : '已隐藏'}</span>`;
      const meta = pane.querySelector('#wb-ann-meta');
      if (meta) meta.textContent = `字数：${(a.text || '').length} / 1000${a.updatedAt ? ` · 上次更新：${String(a.updatedAt).slice(0, 19).replace('T', ' ')}` : ''}`;
    };

    pane.querySelector('#wb-ann-enabled')?.addEventListener('change', e => { a.enabled = e.target.checked; refreshPreview(); });
    pane.querySelector('#wb-ann-text')?.addEventListener('input', e => { a.text = e.target.value; refreshPreview(); });
    pane.querySelector('#wb-ann-save')?.addEventListener('click', async () => {
      try {
        const saved = await api('/api/v1/admin/announcement', {
          method: 'PUT',
          body: JSON.stringify({ text: a.text, enabled: Boolean(a.enabled) }),
        });
        state.announcement = saved;
        toast('公告已保存');
        renderAnnouncementManager(pane);
      } catch (err) { toast(err.message, true); }
    });
  }

  function renderSkillsManager(pane) {
    const d = state.skillDraft || { isNew: true, id: null, name: '', command: '/', category: '探索', description: '', sortOrder: state.skills.length + 1, enabled: true };
    pane.innerHTML = `
      <div class="wb-editor-scroll">
        <div class="wb-page-wrap">
          <div class="wb-page-header">
            <div>
              <h1>画布技能指令管理</h1>
              <p>管理阅读画布内 AI 搜索与指令快捷入口（命令须以 / 开头）。</p>
            </div>
          </div>
          <div class="wb-card" style="margin:0;">
            <h3>${d.isNew ? '新增指令' : `编辑指令：${esc(d.name)}`}</h3>
            <div class="wb-form-grid">
              <div class="wb-field"><label>名称 *</label><input class="wb-input" id="wb-sk-name" value="${esc(d.name)}" placeholder="例如：提炼摘要"></div>
              <div class="wb-field"><label>触发命令 *（如 /摘要）</label><input class="wb-input" id="wb-sk-cmd" value="${esc(d.command)}" placeholder="/摘要"></div>
              <div class="wb-field"><label>分组</label><input class="wb-input" id="wb-sk-cat" value="${esc(d.category)}" placeholder="探索 / 理解 / 连接"></div>
              <div class="wb-field"><label>排序值</label><input class="wb-input" type="number" min="0" id="wb-sk-sort" value="${Number(d.sortOrder || 0)}"></div>
              <div class="wb-field full"><label>功能描述</label><input class="wb-input" id="wb-sk-desc" value="${esc(d.description)}" placeholder="简洁说明该指令的作用"></div>
              <div class="wb-field full"><label class="wb-toggle"><input type="checkbox" id="wb-sk-enabled" ${d.enabled ? 'checked' : ''}> 启用该指令</label></div>
            </div>
            <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;">
              ${!d.isNew ? '<button type="button" class="wb-btn" id="wb-sk-cancel">取消编辑</button>' : ''}
              <button type="button" class="wb-btn primary" id="wb-sk-save">${d.isNew ? '创建指令' : '保存修改'}</button>
            </div>
          </div>
          <div class="wb-card" style="margin:0;">
            <h3>全部技能指令（${state.skills.length}）</h3>
            <div class="wb-table-wrap">
              <table class="wb-table">
                <thead><tr><th>名称</th><th>命令</th><th>分组</th><th>描述</th><th class="num">排序</th><th>状态</th><th style="text-align:right;">操作</th></tr></thead>
                <tbody>
                  ${state.skills.map(item => `
                    <tr>
                      <td><strong>${esc(item.name)}</strong></td>
                      <td class="num">${esc(item.command)}</td>
                      <td>${esc(item.category || '—')}</td>
                      <td>${esc(item.description || '—')}</td>
                      <td class="num">${esc(item.sortOrder)}</td>
                      <td><span class="wb-badge ${item.enabled ? 'pub' : 'draft'}">${item.enabled ? '启用' : '停用'}</span></td>
                      <td><div class="wb-table-actions">
                        <button type="button" class="wb-btn sm" data-edit-skill="${item.id}">编辑</button>
                        <button type="button" class="wb-btn sm danger" data-del-skill-row="${item.id}">删除</button>
                      </div></td>
                    </tr>`).join('') || '<tr><td colspan="7" class="wb-empty">暂无指令</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>`;

    pane.querySelector('#wb-sk-cancel')?.addEventListener('click', () => { state.skillDraft = null; renderSkillsManager(pane); });
    pane.querySelector('#wb-sk-save')?.addEventListener('click', async () => {
      const payload = {
        name: pane.querySelector('#wb-sk-name').value.trim(),
        command: pane.querySelector('#wb-sk-cmd').value.trim(),
        category: pane.querySelector('#wb-sk-cat').value.trim(),
        description: pane.querySelector('#wb-sk-desc').value.trim(),
        sortOrder: Math.max(0, Math.round(Number(pane.querySelector('#wb-sk-sort').value || 0))),
        enabled: pane.querySelector('#wb-sk-enabled').checked,
      };
      if (!payload.name || !payload.command) { toast('请填写名称和命令', true); return; }
      try {
        if (d.isNew) {
          const saved = await api('/api/v1/admin/skills', { method: 'POST', body: JSON.stringify(payload) });
          state.skills.push(saved);
          toast('指令已创建');
        } else {
          const saved = await api(`/api/v1/admin/skills/${d.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
          const idx = state.skills.findIndex(x => x.id === d.id);
          if (idx >= 0) state.skills[idx] = saved;
          toast('指令已更新');
        }
        state.skillDraft = null;
        renderNav();
        renderSkillsManager(pane);
      } catch (err) { toast(err.message, true); }
    });
    pane.querySelectorAll('[data-edit-skill]').forEach(btn => {
      btn.addEventListener('click', () => {
        const found = state.skills.find(x => x.id === Number(btn.dataset.editSkill));
        if (found) { state.skillDraft = { isNew: false, ...found }; renderSkillsManager(pane); }
      });
    });
    pane.querySelectorAll('[data-del-skill-row]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.dataset.delSkillRow);
        if (!(await showConfirm('删除技能指令', '确定删除该技能指令吗？', '删除'))) return;
        try {
          await api(`/api/v1/admin/skills/${id}`, { method: 'DELETE' });
          state.skills = state.skills.filter(x => x.id !== id);
          state.skillDraft = null;
          toast('已删除指令');
          renderNav();
          renderSkillsManager(pane);
        } catch (err) { toast(err.message, true); }
      });
    });
  }

  function renderSystemPanel(pane) {
    const sys = state.systemStatus || {};
    const gh = state.githubStatus || {};
    const counts = sys.counts || {};
    const uptimeMin = Math.floor(Number(sys.uptimeSec || 0) / 60);
    pane.innerHTML = `
      <div class="wb-editor-scroll">
        <div class="wb-page-wrap">
          <div class="wb-page-header">
            <div>
              <h1>系统与安全状态</h1>
              <p>查看服务端运行环境与外部集成就绪状态（密钥仅保存在服务端环境，不在此展示或编辑）。</p>
            </div>
            <button type="button" class="wb-btn primary" id="wb-sys-backup">导出数据备份 JSON</button>
          </div>
          <div class="wb-status-grid">
            <div class="wb-status-tile">
              <div class="wb-status-tile-head"><strong>内容核查模型密钥</strong><span class="wb-status-pill ${sys.hasGeminiKey ? 'ok' : 'warn'}">${sys.hasGeminiKey ? '已检测到' : '未配置'}</span></div>
              <div style="font-size:12px;color:var(--wb-muted);line-height:1.6;">请在 Settings &gt; Secrets 中维护有效的 <code>GEMINI_API_KEY</code>，用于开启前台真实模型分析。</div>
            </div>
            <div class="wb-status-tile">
              <div class="wb-status-tile-head"><strong>GitHub 内容同步</strong><span class="wb-status-pill ${gh.configured ? 'ok' : 'warn'}">${gh.configured ? '已连接' : '未配置'}</span></div>
              <div style="font-size:12px;color:var(--wb-muted);line-height:1.6;">${gh.configured ? `目标仓库：${esc(gh.owner)}/${esc(gh.repo)} (${esc(gh.branch)})` : '缺少 GITHUB_TOKEN / OWNER / REPO，暂不影响本地编辑发布。'}</div>
            </div>
            <div class="wb-status-tile">
              <div class="wb-status-tile-head"><strong>管理员会话</strong><span class="wb-status-pill ok">已认证</span></div>
              <div style="font-size:12px;color:var(--wb-muted);line-height:1.6;">当前账号：${esc(state.user?.username || 'admin')} · 运行时：${esc(sys.nodeVersion || 'Node.js')} · 已运行 ${uptimeMin} 分钟</div>
            </div>
          </div>
          <div class="wb-card" style="margin:0;">
            <h3>数据库存储规模概览</h3>
            <div class="wb-table-wrap">
              <table class="wb-table">
                <thead><tr><th>数据集合</th><th class="num">记录数</th><th>说明</th></tr></thead>
                <tbody>
                  <tr><td>内容核查记录 (content_analyses)</td><td class="num">${esc(counts.analyses ?? state.analyses.length)}</td><td>前台「溯源」保存的分析结果</td></tr>
                  <tr><td>已发布文章 (posts)</td><td class="num">${esc(counts.postsPublished ?? state.posts.filter(p => !p.deletedAt && !p.draft).length)}</td><td>在后台阅读画布与详情页展示</td></tr>
                  <tr><td>草稿 / 回收站</td><td class="num">${esc(counts.postsDraft ?? 0)} / ${esc(counts.postsTrash ?? 0)}</td><td>仅管理员可见，不对外公开</td></tr>
                  <tr><td>分类 / 标签</td><td class="num">${esc(counts.categories ?? state.categories.length)} / ${esc(counts.tags ?? state.tags.length)}</td><td>用于画布筛选与主题归档</td></tr>
                  <tr><td>友链 / 技能指令</td><td class="num">${esc(counts.friends ?? state.friends.length)} / ${esc(counts.skills ?? state.skills.length)}</td><td>画布生态扩展数据</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>`;

    pane.querySelector('#wb-sys-backup')?.addEventListener('click', () => {
      const backup = {
        exportedAt: new Date().toISOString(),
        siteSettings: state.siteSettings,
        announcement: state.announcement,
        categories: state.categories,
        tags: state.tags,
        skills: state.skills,
        friends: state.friends,
        moments: state.moments,
        music: state.music,
        honors: state.honors,
        albums: state.albums,
        analysesCount: state.analyses.length,
        analyses: state.analyses,
      };
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `suyuan-admin-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast('已导出后台配置与核查数据备份');
    });
  }

  function renderPostEditor(pane) {
    const d = state.postDraft;
    if (!d) {
      pane.innerHTML = `<div class="wb-empty" style="margin-top:60px;">选择一篇文章开始编辑，或点击左侧「+ 新建」/「导入 .md」。</div>`;
      return;
    }
    const isTrashed = Boolean(d.deletedAt);
    pane.innerHTML = `
      <div class="wb-editor-bar">
        <div class="wb-editor-bar-left">
          <div class="wb-segmented" id="wb-md-mode">
            <button type="button" data-md-mode="edit" class="${state.mdMode === 'edit' ? 'active' : ''}">编辑</button>
            <button type="button" data-md-mode="split" class="${state.mdMode === 'split' ? 'active' : ''}">分屏</button>
            <button type="button" data-md-mode="preview" class="${state.mdMode === 'preview' ? 'active' : ''}">预览</button>
          </div>
          ${d.isNew ? '<span class="wb-badge draft">新文章</span>' : isTrashed ? '<span class="wb-badge trash">回收站</span>' : d.draft ? '<span class="wb-badge draft">草稿</span>' : '<span class="wb-badge pub">已发布</span>'}
        </div>
        <div class="wb-editor-bar-right">
          ${isTrashed ? `
            <button type="button" class="wb-btn" id="wb-post-restore">恢复文章</button>
            <button type="button" class="wb-btn danger" id="wb-post-purge">彻底删除</button>
          ` : `
            ${!d.isNew ? `<button type="button" class="wb-btn" id="wb-post-gh">提交 GitHub</button>` : ''}
            <button type="button" class="wb-btn" id="wb-post-save-draft">${d.draft ? '保存草稿' : '转为草稿'}</button>
            <button type="button" class="wb-btn primary" id="wb-post-publish">${d.draft || d.isNew ? '发布文章' : '更新发布'}</button>
            ${!d.isNew ? `<button type="button" class="wb-btn danger" id="wb-post-trash">移入回收站</button>` : ''}
          `}
        </div>
      </div>
      <div class="wb-md-meta">
        <div class="wb-field"><label>标题</label><input class="wb-input" id="wb-p-title" value="${esc(d.title)}" placeholder="文章标题" ${isTrashed ? 'disabled' : ''}></div>
        <div class="wb-field"><label>Slug（URL 标识）</label><input class="wb-input" id="wb-p-slug" value="${esc(d.slug)}" placeholder="my-article" ${(!d.isNew || isTrashed) ? 'disabled' : ''}></div>
        <div class="wb-field"><label>标签（逗号分隔）</label><input class="wb-input" id="wb-p-tags" value="${esc(d.tagsText)}" placeholder="Design, Reading" ${isTrashed ? 'disabled' : ''}></div>
        <div class="wb-field summary-field"><label>摘要</label><input class="wb-input" id="wb-p-summary" value="${esc(d.summary)}" placeholder="一句简洁的卡片导语" ${isTrashed ? 'disabled' : ''}></div>
      </div>
      <div class="wb-md-workspace mode-${state.mdMode}" id="wb-md-workspace">
        <div class="wb-md-col wb-md-edit-col">
          <div class="wb-md-col-head"><span>Markdown 正文</span><span id="wb-p-count">${d.content.length} 字</span></div>
          <textarea class="wb-md-textarea" id="wb-p-content" placeholder="在此输入 Markdown 正文…" ${isTrashed ? 'disabled' : ''}>${esc(d.content)}</textarea>
        </div>
        <div class="wb-md-col wb-md-preview-col">
          <div class="wb-md-col-head"><span>实时预览</span><span>溯源排版</span></div>
          <div class="wb-md-preview-body markdown-body" id="wb-p-preview">${renderMarkdownPreview(d.content)}</div>
        </div>
      </div>`;

    pane.querySelectorAll('[data-md-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.mdMode = btn.dataset.mdMode;
        const ws = document.getElementById('wb-md-workspace');
        ws.className = `wb-md-workspace mode-${state.mdMode}`;
        pane.querySelectorAll('[data-md-mode]').forEach(b => b.classList.toggle('active', b.dataset.mdMode === state.mdMode));
      });
    });

    const sync = (sel, key, onChange) => {
      const el = pane.querySelector(sel);
      if (!el) return;
      el.addEventListener('input', () => {
        d[key] = el.value;
        if (onChange) onChange(el.value);
      });
    };
    sync('#wb-p-title', 'title', val => {
      if (d.isNew) {
        const slugInput = pane.querySelector('#wb-p-slug');
        if (slugInput && !slugInput.dataset.touched) {
          d.slug = slugify(val);
          slugInput.value = d.slug;
        }
      }
    });
    const slugEl = pane.querySelector('#wb-p-slug');
    if (slugEl) {
      slugEl.addEventListener('input', () => {
        slugEl.dataset.touched = '1';
        d.slug = slugEl.value.trim().toLowerCase();
      });
    }
    sync('#wb-p-tags', 'tagsText');
    sync('#wb-p-summary', 'summary');
    sync('#wb-p-content', 'content', val => {
      const preview = pane.querySelector('#wb-p-preview');
      if (preview) preview.innerHTML = renderMarkdownPreview(val);
      const count = pane.querySelector('#wb-p-count');
      if (count) count.textContent = `${val.length} 字`;
    });

    async function savePost(asDraft) {
      const tags = d.tagsText.split(/[,，]/).map(t => t.trim()).filter(Boolean);
      const title = d.title.trim();
      const slug = slugify(d.slug || title);
      if (!title) { toast('请填写文章标题', true); return; }
      try {
        let saved;
        if (d.isNew) {
          saved = await api('/api/v1/admin/posts', {
            method: 'POST',
            body: JSON.stringify({ slug, title, summary: d.summary.trim(), content: d.content, tags, draft: asDraft, type: 'post' }),
          });
          state.posts.unshift(saved);
        } else {
          saved = await api(`/api/v1/admin/posts/${encodeURIComponent(d.slug)}`, {
            method: 'PATCH',
            body: JSON.stringify({ title, summary: d.summary.trim(), content: d.content, tags, draft: asDraft }),
          });
          const idx = state.posts.findIndex(p => p.slug === d.slug);
          if (idx >= 0) state.posts[idx] = saved;
        }
        selectPost(saved.slug);
        toast(asDraft ? '草稿已保存' : '文章已发布');
        renderAll();
      } catch (err) {
        toast(err.message, true);
      }
    }

    pane.querySelector('#wb-post-save-draft')?.addEventListener('click', () => savePost(true));
    pane.querySelector('#wb-post-publish')?.addEventListener('click', () => savePost(false));
    pane.querySelector('#wb-post-gh')?.addEventListener('click', () => openGithubModal(d.slug));
    pane.querySelector('#wb-post-trash')?.addEventListener('click', async () => {
      if (!(await showConfirm('移入回收站', `确定将《${d.title}》移入回收站吗？`, '移入回收站'))) return;
      try {
        await api(`/api/v1/admin/posts/${encodeURIComponent(d.slug)}`, { method: 'DELETE' });
        const target = state.posts.find(p => p.slug === d.slug);
        if (target) target.deletedAt = new Date().toISOString();
        selectPost(d.slug);
        toast('已移入回收站');
        renderAll();
      } catch (err) { toast(err.message, true); }
    });
    pane.querySelector('#wb-post-restore')?.addEventListener('click', async () => {
      try {
        const res = await api(`/api/v1/admin/posts/${encodeURIComponent(d.slug)}`, {
          method: 'POST',
          body: JSON.stringify({ action: 'restore' }),
        });
        const idx = state.posts.findIndex(p => p.slug === d.slug);
        if (idx >= 0 && res?.post) state.posts[idx] = res.post;
        selectPost(d.slug);
        toast('文章已恢复');
        renderAll();
      } catch (err) { toast(err.message, true); }
    });
    pane.querySelector('#wb-post-purge')?.addEventListener('click', async () => {
      if (!(await showConfirm('彻底删除', `彻底删除后无法恢复《${d.title}》，确定继续？`, '彻底删除'))) return;
      try {
        await api(`/api/v1/admin/posts/${encodeURIComponent(d.slug)}`, {
          method: 'POST',
          body: JSON.stringify({ action: 'purge' }),
        });
        state.posts = state.posts.filter(p => p.slug !== d.slug);
        state.selectedPostKey = null;
        state.postDraft = null;
        toast('文章已彻底删除');
        renderAll();
      } catch (err) { toast(err.message, true); }
    });
  }

  function renderMomentEditor(pane) {
    const d = state.momentDraft;
    if (!d) {
      pane.innerHTML = `<div class="wb-empty" style="margin-top:60px;">选择一条动态编辑，或点击左侧「+ 发布动态」。</div>`;
      return;
    }
    pane.innerHTML = `
      <div class="wb-editor-bar">
        <div class="wb-editor-bar-left"><strong>${d.isNew ? '发布新动态' : '编辑动态'}</strong></div>
        <div class="wb-editor-bar-right">
          ${!d.isNew ? '<button type="button" class="wb-btn danger" id="wb-mom-del">删除</button>' : ''}
          <button type="button" class="wb-btn primary" id="wb-mom-save">保存动态</button>
        </div>
      </div>
      <div class="wb-editor-scroll">
        <div class="wb-card">
          <div class="wb-field" style="margin-bottom:12px;">
            <label>动态正文</label>
            <textarea class="wb-textarea" id="wb-mom-text" style="min-height:130px;" placeholder="记录此刻的想法…">${esc(d.text)}</textarea>
          </div>
          <label class="wb-toggle" style="margin-bottom:14px;"><input type="checkbox" id="wb-mom-pub" ${d.published ? 'checked' : ''}> 公开发布动态</label>
          <div class="wb-field">
            <label>配图（最多 9 张，支持 URL 或本地上传）</label>
            <div class="wb-inline-input">
              <input class="wb-input" id="wb-mom-img-url" placeholder="https://example.com/photo.jpg">
              <button type="button" class="wb-btn" id="wb-mom-img-add">添加 URL</button>
              <label class="wb-btn" style="cursor:pointer;">上传图片<input type="file" id="wb-mom-img-file" accept="image/*" hidden></label>
            </div>
            <div class="wb-image-grid">
              ${(d.images || []).map((img, i) => `
                <div class="wb-thumb-card">
                  <img src="${esc(safeHref(img))}" data-lightbox="${esc(img)}" alt="配图 ${i + 1}">
                  <button type="button" class="wb-thumb-del" data-mom-del-img="${i}" aria-label="移除图片">×</button>
                </div>`).join('')}
            </div>
          </div>
        </div>
      </div>`;

    pane.querySelector('#wb-mom-text')?.addEventListener('input', e => { d.text = e.target.value; });
    pane.querySelector('#wb-mom-pub')?.addEventListener('change', e => { d.published = e.target.checked; });
    pane.querySelector('#wb-mom-img-add')?.addEventListener('click', () => {
      const url = pane.querySelector('#wb-mom-img-url').value.trim();
      if (!safeHref(url)) { toast('请输入有效的图片链接', true); return; }
      d.images.push(url);
      renderMomentEditor(pane);
    });
    pane.querySelector('#wb-mom-img-file')?.addEventListener('change', async e => {
      try {
        const dataUrl = await readImageAsDataUrl(e.target.files?.[0]);
        d.images.push(dataUrl);
        renderMomentEditor(pane);
      } catch (err) { toast(err.message, true); }
    });
    pane.querySelectorAll('[data-mom-del-img]').forEach(btn => {
      btn.addEventListener('click', () => { d.images.splice(Number(btn.dataset.momDelImg), 1); renderMomentEditor(pane); });
    });
    pane.querySelectorAll('[data-lightbox]').forEach(img => {
      img.addEventListener('click', () => showLightbox(img.dataset.lightbox, '动态配图'));
    });
    pane.querySelector('#wb-mom-save')?.addEventListener('click', async () => {
      try {
        const saved = await api('/api/v1/admin/workspace?section=moments', {
          method: d.isNew ? 'POST' : 'PUT',
          body: JSON.stringify(d.isNew ? { text: d.text, images: d.images, published: d.published } : { id: d.id, text: d.text, images: d.images, published: d.published }),
        });
        if (d.isNew) state.moments.unshift(saved);
        else {
          const idx = state.moments.findIndex(m => m.id === d.id);
          if (idx >= 0) state.moments[idx] = saved;
        }
        selectMoment(saved.id);
        toast('动态已保存');
        renderAll();
      } catch (err) { toast(err.message, true); }
    });
    pane.querySelector('#wb-mom-del')?.addEventListener('click', async () => {
      if (!(await showConfirm('删除动态', '确定删除这条动态吗？', '删除'))) return;
      try {
        await api(`/api/v1/admin/workspace?section=moments&id=${d.id}`, { method: 'DELETE' });
        state.moments = state.moments.filter(m => m.id !== d.id);
        state.selectedMomentId = null;
        state.momentDraft = null;
        toast('动态已删除');
        renderAll();
      } catch (err) { toast(err.message, true); }
    });
  }

  function renderMusicEditor(pane) {
    const item = state.music.find(t => t.id === state.selectedMusicId);
    if (!item) {
      pane.innerHTML = `<div class="wb-empty" style="margin-top:60px;">选择或添加一首曲目。</div>`;
      return;
    }
    const audioSrc = safeHref(item.audioUrl);
    const coverSrc = safeHref(item.coverUrl);
    pane.innerHTML = `
      <div class="wb-editor-bar">
        <div class="wb-editor-bar-left"><strong>编辑曲目</strong></div>
        <div class="wb-editor-bar-right">
          <button type="button" class="wb-btn danger" id="wb-mus-del">删除曲目</button>
          <button type="button" class="wb-btn primary" id="wb-mus-save">保存歌单</button>
        </div>
      </div>
      <div class="wb-editor-scroll">
        <div class="wb-card">
          <div style="display:flex;gap:14px;align-items:center;margin-bottom:14px;">
            ${coverSrc ? `<img class="wb-avatar-preview" src="${esc(coverSrc)}" alt="封面">` : `<div class="wb-avatar-preview">♪</div>`}
            <div>
              <strong>${esc(item.title || '未命名曲目')}</strong>
              <div style="color:var(--wb-muted);font-size:12px;">${esc(item.artist || '未知歌手')}</div>
            </div>
          </div>
          <div class="wb-form-grid">
            <div class="wb-field"><label>歌名</label><input class="wb-input" id="wb-mus-title" value="${esc(item.title)}"></div>
            <div class="wb-field"><label>歌手</label><input class="wb-input" id="wb-mus-artist" value="${esc(item.artist)}"></div>
            <div class="wb-field full"><label>音频 URL（mp3 / m4a / wav / ogg）</label><input class="wb-input" id="wb-mus-audio" value="${esc(item.audioUrl)}" placeholder="https://..."></div>
            <div class="wb-field full">
              <label>封面图（URL 或本地上传）</label>
              <div class="wb-inline-input">
                <input class="wb-input" id="wb-mus-cover" value="${esc(item.coverUrl)}" placeholder="https://...">
                <label class="wb-btn" style="cursor:pointer;">上传封面<input type="file" id="wb-mus-cover-file" accept="image/*" hidden></label>
              </div>
            </div>
          </div>
          ${audioSrc ? `<audio class="wb-audio-player" controls preload="metadata" src="${esc(audioSrc)}"></audio>` : '<p style="font-size:11.5px;color:var(--wb-muted);margin:10px 0 0;">填写音频链接后可在此直接试听。</p>'}
        </div>
      </div>`;

    pane.querySelector('#wb-mus-title').addEventListener('input', e => { item.title = e.target.value; });
    pane.querySelector('#wb-mus-artist').addEventListener('input', e => { item.artist = e.target.value; });
    pane.querySelector('#wb-mus-audio').addEventListener('change', e => { item.audioUrl = e.target.value.trim(); renderMusicEditor(pane); });
    pane.querySelector('#wb-mus-cover').addEventListener('change', e => { item.coverUrl = e.target.value.trim(); renderMusicEditor(pane); });
    pane.querySelector('#wb-mus-cover-file').addEventListener('change', async e => {
      try { item.coverUrl = await readImageAsDataUrl(e.target.files?.[0], 640); renderMusicEditor(pane); }
      catch (err) { toast(err.message, true); }
    });
    pane.querySelector('#wb-mus-save').addEventListener('click', async () => {
      try { await saveWorkspaceSection('music', state.music, '音乐列表已保存'); renderListPane(); }
      catch (err) { toast(err.message, true); }
    });
    pane.querySelector('#wb-mus-del').addEventListener('click', async () => {
      if (!(await showConfirm('删除曲目', `确定移除《${item.title}》吗？`, '删除'))) return;
      state.music = state.music.filter(t => t.id !== item.id);
      state.selectedMusicId = state.music[0]?.id || null;
      try { await saveWorkspaceSection('music', state.music, '曲目已删除'); renderAll(); }
      catch (err) { toast(err.message, true); }
    });
  }

  function renderHonorEditor(pane) {
    const item = state.honors.find(h => h.id === state.selectedHonorId);
    if (!item) {
      pane.innerHTML = `<div class="wb-empty" style="margin-top:60px;">选择或添加一条荣誉记录。</div>`;
      return;
    }
    pane.innerHTML = `
      <div class="wb-editor-bar">
        <div class="wb-editor-bar-left"><strong>编辑荣誉</strong></div>
        <div class="wb-editor-bar-right">
          <button type="button" class="wb-btn danger" id="wb-hon-del">删除</button>
          <button type="button" class="wb-btn primary" id="wb-hon-save">保存荣誉墙</button>
        </div>
      </div>
      <div class="wb-editor-scroll">
        <div class="wb-card">
          <div class="wb-form-grid">
            <div class="wb-field full"><label>荣誉标题</label><input class="wb-input" id="wb-hon-title" value="${esc(item.title)}"></div>
            <div class="wb-field"><label>日期（如 2026-10）</label><input class="wb-input" id="wb-hon-date" value="${esc(item.date)}"></div>
            <div class="wb-field"><label>等级 / 类型</label><input class="wb-input" id="wb-hon-level" value="${esc(item.level)}" placeholder="国家级 / 里程碑"></div>
            <div class="wb-field full"><label>颁发方</label><input class="wb-input" id="wb-hon-issuer" value="${esc(item.issuer)}"></div>
          </div>
        </div>
      </div>`;

    pane.querySelector('#wb-hon-title').addEventListener('input', e => { item.title = e.target.value; });
    pane.querySelector('#wb-hon-date').addEventListener('input', e => { item.date = e.target.value; });
    pane.querySelector('#wb-hon-level').addEventListener('input', e => { item.level = e.target.value; });
    pane.querySelector('#wb-hon-issuer').addEventListener('input', e => { item.issuer = e.target.value; });
    pane.querySelector('#wb-hon-save').addEventListener('click', async () => {
      try { await saveWorkspaceSection('honors', state.honors, '荣誉墙已保存'); renderListPane(); }
      catch (err) { toast(err.message, true); }
    });
    pane.querySelector('#wb-hon-del').addEventListener('click', async () => {
      if (!(await showConfirm('删除荣誉', `确定删除「${item.title}」吗？`, '删除'))) return;
      state.honors = state.honors.filter(h => h.id !== item.id);
      state.selectedHonorId = state.honors[0]?.id || null;
      try { await saveWorkspaceSection('honors', state.honors, '荣誉已删除'); renderAll(); }
      catch (err) { toast(err.message, true); }
    });
  }

  function renderFriendEditor(pane) {
    const d = state.friendDraft;
    if (!d) {
      pane.innerHTML = `<div class="wb-empty" style="margin-top:60px;">选择一条友链编辑，或点击左侧「+ 新增友链」。</div>`;
      return;
    }
    const avatarSrc = safeHref(d.avatar);
    pane.innerHTML = `
      <div class="wb-editor-bar">
        <div class="wb-editor-bar-left"><strong>${d.isNew ? '新增友链' : '编辑友链'}</strong></div>
        <div class="wb-editor-bar-right">
          ${!d.isNew ? '<button type="button" class="wb-btn danger" id="wb-fr-del">删除</button>' : ''}
          <button type="button" class="wb-btn primary" id="wb-fr-save">保存友链</button>
        </div>
      </div>
      <div class="wb-editor-scroll">
        <div class="wb-card">
          <div style="display:flex;gap:14px;align-items:center;margin-bottom:14px;">
            ${avatarSrc ? `<img class="wb-avatar-preview" src="${esc(avatarSrc)}" alt="头像">` : `<div class="wb-avatar-preview" style="border-color:${esc(d.color)};color:${esc(d.color)};">${esc((d.name || 'F').slice(0, 1).toUpperCase())}</div>`}
            <div>
              <strong>${esc(d.name || '新友链')}</strong>
              <div style="font-size:11.5px;color:var(--wb-muted);">${esc(d.url || '')}</div>
            </div>
          </div>
          <div class="wb-form-grid">
            <div class="wb-field"><label>站点名称</label><input class="wb-input" id="wb-fr-name" value="${esc(d.name)}"></div>
            <div class="wb-field"><label>站点地址（https://）</label><input class="wb-input" id="wb-fr-url" value="${esc(d.url)}"></div>
            <div class="wb-field"><label>标签</label><input class="wb-input" id="wb-fr-tag" value="${esc(d.tag)}" placeholder="设计 / 技术 / 博客"></div>
            <div class="wb-field"><label>配色</label><input class="wb-input" type="color" id="wb-fr-color" value="${esc(d.color || '#1E3A5F')}" style="padding:3px;"></div>
            <div class="wb-field full"><label>头像 URL</label><input class="wb-input" id="wb-fr-avatar" value="${esc(d.avatar)}" placeholder="https://..."></div>
            <div class="wb-field full"><label>简介</label><textarea class="wb-textarea" id="wb-fr-desc">${esc(d.description)}</textarea></div>
            <div class="wb-field full"><label class="wb-toggle"><input type="checkbox" id="wb-fr-enabled" ${d.enabled ? 'checked' : ''}> 在前台显示此友链</label></div>
          </div>
        </div>
      </div>`;

    pane.querySelector('#wb-fr-name').addEventListener('input', e => { d.name = e.target.value; });
    pane.querySelector('#wb-fr-url').addEventListener('input', e => { d.url = e.target.value; });
    pane.querySelector('#wb-fr-tag').addEventListener('input', e => { d.tag = e.target.value; });
    pane.querySelector('#wb-fr-color').addEventListener('input', e => { d.color = e.target.value; });
    pane.querySelector('#wb-fr-avatar').addEventListener('change', e => { d.avatar = e.target.value.trim(); renderFriendEditor(pane); });
    pane.querySelector('#wb-fr-desc').addEventListener('input', e => { d.description = e.target.value; });
    pane.querySelector('#wb-fr-enabled').addEventListener('change', e => { d.enabled = e.target.checked; });
    pane.querySelector('#wb-fr-save').addEventListener('click', async () => {
      const payload = {
        name: d.name.trim(),
        url: d.url.trim(),
        avatar: d.avatar.trim(),
        description: d.description.trim(),
        enabled: d.enabled,
        sortOrder: Number(d.sortOrder || 0),
      };
      try {
        const saved = d.isNew
          ? await api('/api/v1/admin/friends', { method: 'POST', body: JSON.stringify(payload) })
          : await api(`/api/v1/admin/friends/${d.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
        state.friendsMeta[String(saved.id)] = { tag: d.tag.trim(), color: d.color || '#1E3A5F' };
        await saveWorkspaceSection('friendsMeta', state.friendsMeta, '友链已保存');
        if (d.isNew) state.friends.push(saved);
        else {
          const idx = state.friends.findIndex(f => f.id === saved.id);
          if (idx >= 0) state.friends[idx] = saved;
        }
        selectFriend(saved.id);
        renderAll();
      } catch (err) { toast(err.message, true); }
    });
    pane.querySelector('#wb-fr-del')?.addEventListener('click', async () => {
      if (!(await showConfirm('删除友链', `确定删除「${d.name}」吗？`, '删除'))) return;
      try {
        await api(`/api/v1/admin/friends/${d.id}`, { method: 'DELETE' });
        delete state.friendsMeta[String(d.id)];
        await saveWorkspaceSection('friendsMeta', state.friendsMeta, '友链已删除');
        state.friends = state.friends.filter(f => f.id !== d.id);
        state.selectedFriendId = state.friends[0]?.id || null;
        state.friendDraft = null;
        if (state.selectedFriendId) selectFriend(state.selectedFriendId);
        renderAll();
      } catch (err) { toast(err.message, true); }
    });
  }

  function renderAlbumEditor(pane) {
    const album = state.albums.find(a => a.id === state.selectedAlbumId);
    if (!album) {
      pane.innerHTML = `<div class="wb-empty" style="margin-top:60px;">选择或创建一个相册。</div>`;
      return;
    }
    pane.innerHTML = `
      <div class="wb-editor-bar">
        <div class="wb-editor-bar-left"><strong>${esc(album.name)}</strong></div>
        <div class="wb-editor-bar-right">
          <button type="button" class="wb-btn danger" id="wb-alb-del">删除相册</button>
          <button type="button" class="wb-btn primary" id="wb-alb-save">保存相册</button>
        </div>
      </div>
      <div class="wb-editor-scroll">
        <div class="wb-card">
          <h3>相册信息</h3>
          <div class="wb-form-grid">
            <div class="wb-field"><label>相册名称</label><input class="wb-input" id="wb-alb-name" value="${esc(album.name)}"></div>
            <div class="wb-field">
              <label>封面图</label>
              <div class="wb-inline-input">
                <input class="wb-input" id="wb-alb-cover" value="${esc(album.coverUrl)}" placeholder="https://...">
                <label class="wb-btn" style="cursor:pointer;">上传<input type="file" id="wb-alb-cover-file" accept="image/*" hidden></label>
              </div>
            </div>
            <div class="wb-field full"><label>相册描述</label><input class="wb-input" id="wb-alb-desc" value="${esc(album.description)}"></div>
          </div>
        </div>
        <div class="wb-card">
          <h3>照片列表（${(album.photos || []).length}）</h3>
          <div class="wb-inline-input">
            <input class="wb-input" id="wb-alb-photo-url" placeholder="图片 URL">
            <input class="wb-input" id="wb-alb-photo-cap" placeholder="照片说明（可选）" style="max-width:190px;">
            <button type="button" class="wb-btn" id="wb-alb-photo-add">添加</button>
            <label class="wb-btn primary" style="cursor:pointer;">上传照片<input type="file" id="wb-alb-photo-file" accept="image/*" multiple hidden></label>
          </div>
          <div class="wb-image-grid">
            ${(album.photos || []).map((photo, idx) => `
              <div class="wb-thumb-card">
                <img src="${esc(safeHref(photo.url))}" alt="${esc(photo.caption)}" data-lightbox="${esc(photo.url)}" data-cap="${esc(photo.caption)}">
                <div class="wb-thumb-cap">${esc(photo.caption || '点击预览')}</div>
                <button type="button" class="wb-thumb-del" data-alb-del-photo="${idx}" aria-label="删除照片">×</button>
              </div>`).join('')}
          </div>
        </div>
      </div>`;

    pane.querySelector('#wb-alb-name').addEventListener('input', e => { album.name = e.target.value; });
    pane.querySelector('#wb-alb-desc').addEventListener('input', e => { album.description = e.target.value; });
    pane.querySelector('#wb-alb-cover').addEventListener('change', e => { album.coverUrl = e.target.value.trim(); });
    pane.querySelector('#wb-alb-cover-file').addEventListener('change', async e => {
      try { album.coverUrl = await readImageAsDataUrl(e.target.files?.[0], 960); toast('封面已载入，请点击保存相册'); renderAlbumEditor(pane); }
      catch (err) { toast(err.message, true); }
    });
    pane.querySelector('#wb-alb-photo-add').addEventListener('click', () => {
      const url = pane.querySelector('#wb-alb-photo-url').value.trim();
      const caption = pane.querySelector('#wb-alb-photo-cap').value.trim();
      if (!safeHref(url)) { toast('请输入有效的图片 URL', true); return; }
      album.photos.push({ id: uid('photo'), url, caption });
      renderAlbumEditor(pane);
    });
    pane.querySelector('#wb-alb-photo-file').addEventListener('change', async e => {
      const files = [...(e.target.files || [])];
      for (const file of files) {
        try {
          const url = await readImageAsDataUrl(file, 1024, 0.78);
          album.photos.push({ id: uid('photo'), url, caption: file.name.replace(/\.[^.]+$/, '') });
        } catch (err) { toast(err.message, true); }
      }
      renderAlbumEditor(pane);
    });
    pane.querySelectorAll('[data-alb-del-photo]').forEach(btn => {
      btn.addEventListener('click', () => { album.photos.splice(Number(btn.dataset.albDelPhoto), 1); renderAlbumEditor(pane); });
    });
    pane.querySelectorAll('[data-lightbox]').forEach(img => {
      img.addEventListener('click', () => showLightbox(img.dataset.lightbox, img.dataset.cap || '相册照片'));
    });
    pane.querySelector('#wb-alb-save').addEventListener('click', async () => {
      try { await saveWorkspaceSection('albums', state.albums, '相册已保存'); renderListPane(); }
      catch (err) { toast(err.message, true); }
    });
    pane.querySelector('#wb-alb-del').addEventListener('click', async () => {
      if (!(await showConfirm('删除相册', `确定删除相册「${album.name}」吗？`, '删除'))) return;
      state.albums = state.albums.filter(a => a.id !== album.id);
      state.selectedAlbumId = state.albums[0]?.id || null;
      try { await saveWorkspaceSection('albums', state.albums, '相册已删除'); renderAll(); }
      catch (err) { toast(err.message, true); }
    });
  }

  function renderHeroEditor(pane) {
    const item = state.heroBg.find(b => b.id === state.selectedHeroId);
    if (!item) {
      pane.innerHTML = `<div class="wb-empty" style="margin-top:60px;">选择或添加一张首页背景图。</div>`;
      return;
    }
    const imgSrc = safeHref(item.url);
    pane.innerHTML = `
      <div class="wb-editor-bar">
        <div class="wb-editor-bar-left"><strong>${esc(item.title)}</strong></div>
        <div class="wb-editor-bar-right">
          <button type="button" class="wb-btn danger" id="wb-hero-del">删除</button>
          <button type="button" class="wb-btn primary" id="wb-hero-save">保存背景设置</button>
        </div>
      </div>
      <div class="wb-editor-scroll">
        <div class="wb-card">
          <h3>背景信息与焦点</h3>
          <div class="wb-form-grid">
            <div class="wb-field"><label>标题</label><input class="wb-input" id="wb-hero-title" value="${esc(item.title)}"></div>
            <div class="wb-field" style="justify-content:end;"><label class="wb-toggle" style="height:34px;"><input type="checkbox" id="wb-hero-enabled" ${item.enabled ? 'checked' : ''}> 启用到首页轮播</label></div>
            <div class="wb-field full">
              <label>背景图片（URL 或本地上传）</label>
              <div class="wb-inline-input">
                <input class="wb-input" id="wb-hero-url" value="${esc(item.url)}" placeholder="https://...">
                <label class="wb-btn" style="cursor:pointer;">上传图片<input type="file" id="wb-hero-file" accept="image/*" hidden></label>
              </div>
            </div>
            <div class="wb-field"><label>水平焦点 X：<span id="wb-hero-x-val">${item.focusX}%</span></label><input type="range" id="wb-hero-x" min="0" max="100" value="${item.focusX}"></div>
            <div class="wb-field"><label>垂直焦点 Y：<span id="wb-hero-y-val">${item.focusY}%</span></label><input type="range" id="wb-hero-y" min="0" max="100" value="${item.focusY}"></div>
          </div>
        </div>
        <div class="wb-card">
          <h3>桌面与手机预览（点击画面直接设置焦点）</h3>
          <div class="wb-hero-previews">
            <div>
              <div class="wb-focus-stage desktop" id="wb-focus-desktop">
                ${imgSrc ? `<img src="${esc(imgSrc)}" style="object-position:${item.focusX}% ${item.focusY}%;" alt="桌面预览">` : ''}
                <span class="wb-focus-dot" style="left:${item.focusX}%;top:${item.focusY}%;"></span>
              </div>
              <div class="wb-focus-label">桌面端预览 (16:9)</div>
            </div>
            <div>
              <div class="wb-focus-stage mobile" id="wb-focus-mobile">
                ${imgSrc ? `<img src="${esc(imgSrc)}" style="object-position:${item.focusX}% ${item.focusY}%;" alt="手机预览">` : ''}
                <span class="wb-focus-dot" style="left:${item.focusX}%;top:${item.focusY}%;"></span>
              </div>
              <div class="wb-focus-label">手机端预览 (9:16)</div>
            </div>
          </div>
        </div>
      </div>`;

    const updateFocus = (x, y) => {
      item.focusX = clamp(Math.round(x), 0, 100);
      item.focusY = clamp(Math.round(y), 0, 100);
      pane.querySelector('#wb-hero-x').value = item.focusX;
      pane.querySelector('#wb-hero-y').value = item.focusY;
      pane.querySelector('#wb-hero-x-val').textContent = `${item.focusX}%`;
      pane.querySelector('#wb-hero-y-val').textContent = `${item.focusY}%`;
      pane.querySelectorAll('.wb-focus-stage img').forEach(img => { img.style.objectPosition = `${item.focusX}% ${item.focusY}%`; });
      pane.querySelectorAll('.wb-focus-dot').forEach(dot => { dot.style.left = `${item.focusX}%`; dot.style.top = `${item.focusY}%`; });
    };

    pane.querySelectorAll('.wb-focus-stage').forEach(stage => {
      stage.addEventListener('click', e => {
        const rect = stage.getBoundingClientRect();
        updateFocus(((e.clientX - rect.left) / rect.width) * 100, ((e.clientY - rect.top) / rect.height) * 100);
      });
    });
    pane.querySelector('#wb-hero-title').addEventListener('input', e => { item.title = e.target.value; });
    pane.querySelector('#wb-hero-enabled').addEventListener('change', e => { item.enabled = e.target.checked; });
    pane.querySelector('#wb-hero-url').addEventListener('change', e => { item.url = e.target.value.trim(); renderHeroEditor(pane); });
    pane.querySelector('#wb-hero-file').addEventListener('change', async e => {
      try { item.url = await readImageAsDataUrl(e.target.files?.[0], 1440, 0.8); renderHeroEditor(pane); }
      catch (err) { toast(err.message, true); }
    });
    pane.querySelector('#wb-hero-x').addEventListener('input', e => updateFocus(Number(e.target.value), item.focusY));
    pane.querySelector('#wb-hero-y').addEventListener('input', e => updateFocus(item.focusX, Number(e.target.value)));
    pane.querySelector('#wb-hero-save').addEventListener('click', async () => {
      try { await saveWorkspaceSection('heroBg', state.heroBg, '首页背景设置已保存'); renderListPane(); }
      catch (err) { toast(err.message, true); }
    });
    pane.querySelector('#wb-hero-del').addEventListener('click', async () => {
      if (!(await showConfirm('删除背景图', `确定删除「${item.title}」吗？`, '删除'))) return;
      state.heroBg = state.heroBg.filter(b => b.id !== item.id);
      state.selectedHeroId = state.heroBg[0]?.id || null;
      try { await saveWorkspaceSection('heroBg', state.heroBg, '已删除'); renderAll(); }
      catch (err) { toast(err.message, true); }
    });
  }

  function renderProfileEditor(pane) {
    const p = state.profile;
    const avatarSrc = safeHref(p.avatarUrl);
    pane.innerHTML = `
      <div class="wb-editor-bar">
        <div class="wb-editor-bar-left"><strong>个人资料</strong></div>
        <div class="wb-editor-bar-right"><button type="button" class="wb-btn primary" id="wb-prof-save">保存资料</button></div>
      </div>
      <div class="wb-editor-scroll">
        <div class="wb-card">
          <div class="wb-profile-preview" style="margin-bottom:16px;">
            ${avatarSrc ? `<img class="wb-avatar-preview" src="${esc(avatarSrc)}" alt="头像">` : `<div class="wb-avatar-preview">${esc((p.name || 'C').slice(0, 1).toUpperCase())}</div>`}
            <div>
              <strong style="font-size:15px;">${esc(p.name || 'Canvas 作者')}</strong>
              <p style="margin:4px 0 0;font-size:12px;color:var(--wb-ink-2);">${esc(p.bio || '')}</p>
            </div>
          </div>
          <div class="wb-form-grid">
            <div class="wb-field"><label>显示名称</label><input class="wb-input" id="wb-prof-name" value="${esc(p.name)}"></div>
            <div class="wb-field">
              <label>头像（URL 或上传）</label>
              <div class="wb-inline-input">
                <input class="wb-input" id="wb-prof-avatar" value="${esc(p.avatarUrl)}" placeholder="https://...">
                <label class="wb-btn" style="cursor:pointer;">上传<input type="file" id="wb-prof-file" accept="image/*" hidden></label>
              </div>
            </div>
            <div class="wb-field full"><label>个人简介</label><textarea class="wb-textarea" id="wb-prof-bio">${esc(p.bio)}</textarea></div>
          </div>
        </div>
        <div class="wb-card">
          <h3>技能标签</h3>
          <div class="wb-inline-input">
            <input class="wb-input" id="wb-prof-skill-input" placeholder="输入技能后点击添加，例如：写作">
            <button type="button" class="wb-btn" id="wb-prof-skill-add">添加</button>
          </div>
          <div class="wb-chip-list">
            ${(p.skills || []).map((s, idx) => `<span class="wb-chip">${esc(s)}<button type="button" data-del-skill="${idx}" aria-label="移除">×</button></span>`).join('')}
          </div>
        </div>
        <div class="wb-card">
          <h3>社交链接</h3>
          <div id="wb-prof-socials">
            ${(p.socials || []).map((s, idx) => `
              <div class="wb-row-item">
                <input class="wb-input" data-soc-label="${idx}" value="${esc(s.label)}" placeholder="名称，例如 GitHub">
                <input class="wb-input" data-soc-url="${idx}" value="${esc(s.url)}" placeholder="https://...">
                <button type="button" class="wb-btn danger sm" data-soc-del="${idx}">删除</button>
              </div>`).join('')}
          </div>
          <button type="button" class="wb-btn sm" id="wb-prof-soc-add">+ 添加社交链接</button>
        </div>
      </div>`;

    pane.querySelector('#wb-prof-name').addEventListener('input', e => { p.name = e.target.value; });
    pane.querySelector('#wb-prof-bio').addEventListener('input', e => { p.bio = e.target.value; });
    pane.querySelector('#wb-prof-avatar').addEventListener('change', e => { p.avatarUrl = e.target.value.trim(); renderProfileEditor(pane); });
    pane.querySelector('#wb-prof-file').addEventListener('change', async e => {
      try { p.avatarUrl = await readImageAsDataUrl(e.target.files?.[0], 512); renderProfileEditor(pane); }
      catch (err) { toast(err.message, true); }
    });
    pane.querySelector('#wb-prof-skill-add').addEventListener('click', () => {
      const val = pane.querySelector('#wb-prof-skill-input').value.trim();
      if (!val) return;
      p.skills = [...new Set([...(p.skills || []), val])];
      renderProfileEditor(pane);
    });
    pane.querySelectorAll('[data-del-skill]').forEach(btn => {
      btn.addEventListener('click', () => { p.skills.splice(Number(btn.dataset.delSkill), 1); renderProfileEditor(pane); });
    });
    pane.querySelectorAll('[data-soc-label]').forEach(el => {
      el.addEventListener('input', () => { p.socials[Number(el.dataset.socLabel)].label = el.value; });
    });
    pane.querySelectorAll('[data-soc-url]').forEach(el => {
      el.addEventListener('input', () => { p.socials[Number(el.dataset.socUrl)].url = el.value; });
    });
    pane.querySelectorAll('[data-soc-del]').forEach(btn => {
      btn.addEventListener('click', () => { p.socials.splice(Number(btn.dataset.socDel), 1); renderProfileEditor(pane); });
    });
    pane.querySelector('#wb-prof-soc-add').addEventListener('click', () => {
      p.socials = [...(p.socials || []), { label: '', url: 'https://' }];
      renderProfileEditor(pane);
    });
    pane.querySelector('#wb-prof-save').addEventListener('click', async () => {
      try { await saveWorkspaceSection('profile', p, '个人资料已保存'); }
      catch (err) { toast(err.message, true); }
    });
  }

  function renderGuestbookEditor(pane) {
    const g = state.guestbook;
    const adminHref = safeHref(g.twikooAdminUrl);
    pane.innerHTML = `
      <div class="wb-editor-bar">
        <div class="wb-editor-bar-left"><strong>留言板配置</strong></div>
        <div class="wb-editor-bar-right">
          ${adminHref ? `<a class="wb-btn" href="${esc(adminHref)}" target="_blank" rel="noopener noreferrer">打开 Twikoo 管理 ↗</a>` : ''}
          <button type="button" class="wb-btn primary" id="wb-gb-save">保存配置</button>
        </div>
      </div>
      <div class="wb-editor-scroll">
        <div class="wb-card">
          <div class="wb-form-grid">
            <div class="wb-field"><label>页面标题</label><input class="wb-input" id="wb-gb-title" value="${esc(g.title)}"></div>
            <div class="wb-field" style="justify-content:end;"><label class="wb-toggle" style="height:34px;"><input type="checkbox" id="wb-gb-enabled" ${g.enabled ? 'checked' : ''}> 启用留言板</label></div>
            <div class="wb-field full"><label>引导说明</label><textarea class="wb-textarea" id="wb-gb-desc">${esc(g.description)}</textarea></div>
            <div class="wb-field full"><label>Twikoo Env ID / 服务地址</label><input class="wb-input" id="wb-gb-env" value="${esc(g.twikooEnvId)}" placeholder="https://your-twikoo-endpoint.vercel.app"></div>
            <div class="wb-field full"><label>Twikoo 管理后台入口 URL</label><input class="wb-input" id="wb-gb-admin" value="${esc(g.twikooAdminUrl)}" placeholder="https://..."></div>
          </div>
        </div>
      </div>`;

    pane.querySelector('#wb-gb-title').addEventListener('input', e => { g.title = e.target.value; });
    pane.querySelector('#wb-gb-desc').addEventListener('input', e => { g.description = e.target.value; });
    pane.querySelector('#wb-gb-env').addEventListener('input', e => { g.twikooEnvId = e.target.value; });
    pane.querySelector('#wb-gb-admin').addEventListener('change', e => { g.twikooAdminUrl = e.target.value.trim(); renderGuestbookEditor(pane); });
    pane.querySelector('#wb-gb-enabled').addEventListener('change', e => { g.enabled = e.target.checked; });
    pane.querySelector('#wb-gb-save').addEventListener('click', async () => {
      try { await saveWorkspaceSection('guestbook', g, '留言板配置已保存'); }
      catch (err) { toast(err.message, true); }
    });
  }

  function renderSiteSettingsEditor(pane) {
    const s = state.siteSettings;
    const iconSrc = safeHref(s.iconUrl);
    pane.innerHTML = `
      <div class="wb-editor-bar">
        <div class="wb-editor-bar-left"><strong>站点设置</strong></div>
        <div class="wb-editor-bar-right">
          <a class="wb-btn" href="/admin/canvas/" target="_blank" rel="noopener noreferrer">↗ 查看画布</a>
          <a class="wb-btn" href="/">↗ 前台分析</a>
          <button type="button" class="wb-btn primary" id="wb-site-save">保存设置</button>
        </div>
      </div>
      <div class="wb-editor-scroll">
        <div class="wb-card">
          <div class="wb-form-grid">
            <div class="wb-field"><label>网站名称</label><input class="wb-input" id="wb-site-name" value="${esc(s.siteName)}" placeholder="画布."></div>
            <div class="wb-field"><label>副标题</label><input class="wb-input" id="wb-site-sub" value="${esc(s.subtitle)}" placeholder="让想法，彼此连接。"></div>
            <div class="wb-field full">
              <label>站点图标（URL 或上传）</label>
              <div class="wb-inline-input">
                <input class="wb-input" id="wb-site-icon" value="${esc(s.iconUrl)}" placeholder="https://...">
                <label class="wb-btn" style="cursor:pointer;">上传图标<input type="file" id="wb-site-file" accept="image/*" hidden></label>
              </div>
            </div>
            <div class="wb-field">
              <label>中文字体预设</label>
              <select class="wb-select" id="wb-site-font">
                ${[['system', '黑体默认（苹方 / 思源黑体）'], ['serif', '宋体衬线（思源宋体 / Songti SC）'], ['grotesk', '现代黑体（鸿蒙黑体 / Noto Sans SC）'], ['mono', '等宽风格（中文混排等宽）']].map(([k, l]) =>
                  `<option value="${k}" ${s.defaultFont === k ? 'selected' : ''}>${l}</option>`
                ).join('')}
              </select>
            </div>
            <div class="wb-field">
              <label>默认主题</label>
              <select class="wb-select" id="wb-site-theme">
                <option value="light" ${s.themeDefault === 'light' ? 'selected' : ''}>浅色模式</option>
                <option value="dark" ${s.themeDefault === 'dark' ? 'selected' : ''}>深色模式</option>
              </select>
            </div>
            <div class="wb-field full"><label>页脚版权文案</label><input class="wb-input" id="wb-site-foot" value="${esc(s.footerText)}" placeholder="溯源 — 内容核查与阅读工作台。"></div>
          </div>
        </div>
        <div class="wb-card">
          <h3>实时预览</h3>
          <div class="wb-site-preview preview-${s.themeDefault === 'dark' ? 'dark' : 'light'} font-${esc(s.defaultFont || 'system')}" id="wb-site-preview">
            <div class="wb-site-preview-head">
              ${iconSrc ? `<img class="wb-site-preview-icon" src="${esc(iconSrc)}" alt="图标">` : `<span class="wb-site-preview-icon">${esc((s.siteName || '溯').slice(0, 1).toUpperCase())}</span>`}
              <strong>${esc(s.siteName || '溯源.')}</strong>
            </div>
            <h4 style="margin:14px 0 6px;font-size:20px;">${esc(s.subtitle || '让事实回归时间轴。')}</h4>
            <p style="margin:0;font-size:13px;opacity:0.75;">不争流量情绪，只还原真实性、时效性与准确性。</p>
            <div class="wb-site-preview-foot">${esc(s.footerText || '溯源 — 内容核查与阅读工作台。')}</div>
          </div>
        </div>
      </div>`;

    const rerenderPreview = () => renderSiteSettingsEditor(pane);
    pane.querySelector('#wb-site-name').addEventListener('input', e => { s.siteName = e.target.value; });
    pane.querySelector('#wb-site-sub').addEventListener('input', e => { s.subtitle = e.target.value; });
    pane.querySelector('#wb-site-foot').addEventListener('input', e => { s.footerText = e.target.value; });
    pane.querySelector('#wb-site-icon').addEventListener('change', e => { s.iconUrl = e.target.value.trim(); rerenderPreview(); });
    pane.querySelector('#wb-site-font').addEventListener('change', e => { s.defaultFont = e.target.value; rerenderPreview(); });
    pane.querySelector('#wb-site-theme').addEventListener('change', e => { s.themeDefault = e.target.value; rerenderPreview(); });
    pane.querySelector('#wb-site-file').addEventListener('change', async e => {
      try { s.iconUrl = await readImageAsDataUrl(e.target.files?.[0], 256); rerenderPreview(); }
      catch (err) { toast(err.message, true); }
    });
    pane.querySelector('#wb-site-save').addEventListener('click', async () => {
      try { await saveWorkspaceSection('siteSettings', s, '站点设置已保存'); rerenderPreview(); }
      catch (err) { toast(err.message, true); }
    });
  }

  renderShell();
  setMobileView(SINGLE_PANE_MODULES.has(state.activeModule) || state.activeModule === 'canvas' ? 'editor' : 'list');
  const initialBody = document.getElementById('wb-body');
  const initialIsCanvas = state.activeModule === 'canvas';
  const initialIsSingle = SINGLE_PANE_MODULES.has(state.activeModule);
  root.classList.toggle('is-canvas-mode', initialIsCanvas);
  root.classList.toggle('is-single-pane', initialIsSingle);
  if (initialBody) {
    initialBody.classList.toggle('wb-canvas-mode', initialIsCanvas);
    initialBody.classList.toggle('wb-single-mode', initialIsSingle);
  }

  window.addEventListener('hashchange', () => {
    const mod = String(location.hash || '').replace(/^#/, '');
    if (ALL_MODULE_IDS.has(mod) && mod !== state.activeModule) {
      switchModule(mod);
    }
  });

  window.addEventListener('canvas:admin-auth', event => {
    const { authenticated, user } = event.detail || {};
    state.authenticated = Boolean(authenticated);
    state.user = user || null;
    const chip = document.getElementById('wb-user-chip');
    if (chip) chip.textContent = authenticated && user?.username ? `管理员 · ${user.username}` : '未登录';
    if (authenticated) loadAllData();
  });

  if (window.__canvasAdminUser) {
    state.authenticated = true;
    state.user = window.__canvasAdminUser;
    const chip = document.getElementById('wb-user-chip');
    if (chip) chip.textContent = `管理员 · ${state.user.username}`;
    loadAllData();
  }
})();
