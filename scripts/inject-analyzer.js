'use strict';
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const out = path.join(root, 'dist');
const assets = path.join(out, 'assets');
const coversSrc = path.join(root, 'src', 'assets', 'covers');
const coversOut = path.join(assets, 'covers');

fs.mkdirSync(assets, { recursive: true });
fs.copyFileSync(path.join(root, 'src', 'analyzer.css'), path.join(assets, 'analyzer.css'));
fs.copyFileSync(path.join(root, 'src', 'analyzer.js'), path.join(assets, 'analyzer.js'));

if (fs.existsSync(coversSrc)) {
  fs.mkdirSync(coversOut, { recursive: true });
  for (const file of fs.readdirSync(coversSrc)) {
    if (/\.(png|jpe?g|webp)$/i.test(file)) {
      fs.copyFileSync(path.join(coversSrc, file), path.join(coversOut, file));
    }
  }
}

const homeHtml = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#FFFFFF">
  <title>溯源 · 内容真相与三+一时间轴</title>
  <meta name="description" content="鉴别网络视频、段子、文章与图片的真实性、时效性与准确性，防范断章取义与制造对立，用官方政策、商业逐利、民生公正及小道推断三+一时间轴还原事件全貌。">
  <meta property="og:title" content="溯源 · 内容真相与三+一时间轴">
  <meta property="og:description" content="通过上传内容链接、本地视频、图片或段子，审慎核查真实性、时效性与准确性，按三+一视角梳理时间轴。">
  <link rel="stylesheet" href="/assets/analyzer.css">
  <script defer src="/assets/analyzer.js"></script>
</head>
<body class="analyzer-page sy-feed-page" data-page="home">
  <!-- Minimal Sticky Topbar: Coral-red Brand Pill (left) + Search & Menu (right) -->
  <header class="sy-topbar-ref">
    <div class="sy-topbar-ref-inner">
      <a class="sy-brand-pill" href="/" aria-label="溯源首页">
        <svg class="sy-brand-glyph" viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M10 6.5v4l2.5 1.8"/></svg>
        <span class="sy-brand-pill-text">溯源</span>
      </a>

      <nav class="sy-desktop-links" aria-label="桌面端导航">
        <a href="/" class="active">发现</a>
        <a href="/analyze/">在线核查</a>
        <a href="/admin/">管理后台</a>
      </nav>

      <div class="sy-topbar-icons">
        <button type="button" class="sy-bare-icon" id="sy-search-toggle" aria-label="搜索" aria-expanded="false">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.8-3.8"/></svg>
        </button>
        <button type="button" class="sy-bare-icon" id="sy-sidebar-toggle" aria-label="打开菜单" aria-expanded="false">
          <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
        </button>
      </div>
    </div>

    <div class="sy-search-drawer" id="sy-search-drawer" hidden>
      <div class="sy-search-drawer-inner">
        <div class="sy-search-box" role="search">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" class="sy-search-icon" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.8-3.8"/></svg>
          <input id="sy-global-search" class="sy-search-input" type="search" placeholder="搜索文章、八卦、视频或核查案例…" autocomplete="off" aria-label="搜索内容">
          <button type="button" class="sy-search-clear" id="sy-search-clear" aria-label="清空搜索" hidden>×</button>
        </div>
        <button type="button" class="sy-search-close" id="sy-search-close">取消</button>
      </div>
    </div>
  </header>

  <div class="sy-sidebar-backdrop" id="sy-sidebar-backdrop"></div>

  <!-- Slide-over Sidebar Drawer (keeps feed clean & pure) -->
  <aside class="sy-drawer" id="sy-sidebar" aria-label="目录与趣味互动">
    <div class="sy-drawer-head">
      <span class="sy-drawer-title">溯源目录</span>
      <button type="button" class="sy-bare-icon" id="sy-sidebar-close" aria-label="关闭侧边栏">×</button>
    </div>

    <div class="sy-side-block">
      <h2 class="sy-side-title">栏目切换</h2>
      <div class="sy-side-nav" id="sy-side-nav"></div>
    </div>

    <div class="sy-side-block">
      <h2 class="sy-side-title">真伪辨识小挑战 <small id="sy-quiz-streak">连对 0</small></h2>
      <div class="sy-quiz-box" id="sy-quiz-box"></div>
    </div>

    <div class="sy-side-block">
      <h2 class="sy-side-title">热门标签</h2>
      <div class="sy-side-tags" id="sy-side-tags"></div>
    </div>

    <div class="sy-side-block">
      <h2 class="sy-side-title">我的足迹 <small>本机保存</small></h2>
      <div class="sy-footprint-row"><span>已读内容</span><strong id="sy-stat-read">0</strong></div>
      <div class="sy-footprint-row"><span>收藏卡片</span><strong id="sy-stat-saved">0</strong></div>
      <div class="sy-side-quick-links">
        <a href="/analyze/" class="sy-side-item sy-side-btn-link">提交核查</a>
        <a href="/admin/" class="sy-side-item sy-side-btn-link">管理后台</a>
      </div>
    </div>
  </aside>

  <main class="sy-ref-main">
    <!-- Single-row scrollable category strip matching reference screenshot -->
    <nav class="sy-cat-strip" aria-label="内容分类">
      <div class="sy-cat-strip-inner" id="sy-cat-strip">
        <button type="button" class="sy-cat-tab active" data-cat="all">推荐</button>
        <button type="button" class="sy-cat-tab" data-cat="gossip">八卦</button>
        <button type="button" class="sy-cat-tab" data-cat="article">文章</button>
        <button type="button" class="sy-cat-tab" data-cat="video">视频</button>
        <button type="button" class="sy-cat-tab" data-cat="joke">段子</button>
        <button type="button" class="sy-cat-tab" data-cat="image">图片</button>
        <button type="button" class="sy-cat-tab" data-cat="saved">收藏</button>
      </div>
    </nav>

    <!-- Optional announcement banner (hidden when disabled) -->
    <div class="sy-ref-wrap">
      <div class="sy-announcement-slot" id="sy-announcement-slot" hidden></div>
    </div>

    <!-- Pure Staggered Masonry Waterfall Feed -->
    <section class="sy-waterfall-section" id="feed" aria-label="卡片文章瀑布流">
      <div class="sy-ref-wrap">
        <div class="sy-active-filter-bar" id="sy-active-filter-bar" hidden>
          <span id="sy-active-filter-label"></span>
          <button type="button" class="sy-text-action" id="sy-feed-reset">重置 ×</button>
        </div>

        <div class="sy-masonry-cols" id="sy-feed-grid">
          <div class="sy-empty-feed">正在加载内容…</div>
        </div>
      </div>
    </section>
  </main>

  <!-- Floating Quick Actions (bottom-right, matching reference screenshot) -->
  <div class="sy-fab-stack" aria-label="快捷操作">
    <a class="sy-fab" href="/analyze/" id="sy-fab-analyze" title="提交核查 / 上传图片视频" aria-label="提交核查">
      <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="1.5"/><path d="M21 15l-4.5-4.5L7 20"/></svg>
    </a>
    <button type="button" class="sy-fab" id="sy-fab-refresh" title="换一批推荐顺序" aria-label="刷新推荐">
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0 2.3 5.7"/><path d="M20 4v7h-7"/></svg>
    </button>
  </div>

  <!-- Fixed Bottom 4-Icon Bar (matching reference screenshot) -->
  <nav class="sy-bottom-bar" aria-label="底部导航">
    <button type="button" class="sy-bnav-item active" data-bnav="home" aria-label="首页">
      <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10.5L12 3.8l8 6.7V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19v-8.5z"/><path d="M9.5 14a2.5 2.5 0 0 0 5 0"/></svg>
    </button>
    <a class="sy-bnav-item" href="/analyze/" data-bnav="analyze" aria-label="提交核查">
      <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>
    </a>
    <button type="button" class="sy-bnav-item" data-bnav="gossip" aria-label="八卦动态">
      <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16v-5a6 6 0 1 1 12 0v5l1.5 2H4.5L6 16z"/><path d="M10 19a2 2 0 0 0 4 0"/></svg>
    </button>
    <button type="button" class="sy-bnav-item" data-bnav="me" aria-label="我的">
      <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.5" r="3.6"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>
    </button>
  </nav>

  <div class="sy-toast" id="sy-toast" role="status" aria-live="polite"></div>
</body>
</html>
`;

const analyzeHtml = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#FFFFFF">
  <title>在线核查 · 溯源</title>
  <meta name="description" content="上传链接、本地视频、图片或段子，生成真实性、时效性、准确性三维评分与三+一时间轴核查报告。">
  <link rel="stylesheet" href="/assets/analyzer.css">
  <script defer src="/assets/analyzer.js"></script>
</head>
<body class="analyzer-page sy-feed-page sy-sub-page" data-page="analyze">
  <header class="sy-topbar-ref">
    <div class="sy-topbar-ref-inner">
      <a class="sy-brand-pill" href="/" aria-label="返回溯源首页">
        <svg class="sy-brand-glyph" viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M10 6.5v4l2.5 1.8"/></svg>
        <span class="sy-brand-pill-text">溯源</span>
      </a>
      <nav class="sy-desktop-links" aria-label="页面导航">
        <a href="/">发现</a>
        <a href="/analyze/" class="active">在线核查</a>
        <a href="/admin/">管理后台</a>
      </nav>
      <div class="sy-topbar-icons">
        <a class="sy-bare-icon" href="/" aria-label="返回首页">
          <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>
        </a>
      </div>
    </div>
  </header>

  <main class="sy-ref-wrap sy-sub-main">
    <div class="sy-sub-head">
      <div>
        <h1 class="sy-sub-title">提交待核查内容</h1>
        <p class="sy-sub-desc">上传链接、本地视频、图片或段子，生成真实性、时效性、准确性与三+一时间轴报告。</p>
      </div>
      <a class="sy-action-btn" href="/">← 返回发现页</a>
    </div>

    <div class="sy-workbench sy-clean-workbench">
      <form class="sy-composer sy-clean-card" id="sy-analyzer-form" novalidate>
        <div class="sy-mode-tabs" role="tablist" aria-label="输入方式">
          <button type="button" class="sy-mode-tab active" data-mode-tab="url">链接分析</button>
          <button type="button" class="sy-mode-tab" data-mode-tab="video">本地视频</button>
          <button type="button" class="sy-mode-tab" data-mode-tab="image">图片核验</button>
          <button type="button" class="sy-mode-tab" data-mode-tab="text">文本段子</button>
        </div>

        <div class="sy-composer-body">
          <div data-mode-panel="url">
            <label class="sy-field-label" for="sy-url-input">
              <span>内容链接</span>
              <span class="sy-field-hint">支持文章、新闻、公开网页</span>
            </label>
            <input id="sy-url-input" class="sy-input" type="url" placeholder="https://example.com/article-or-video-page" autocomplete="off">
          </div>

          <div data-mode-panel="video" hidden>
            <div class="sy-field-label">
              <span>上传本地视频</span>
              <span class="sy-field-hint">本机提取时长、分辨率与 4 张关键帧</span>
            </div>
            <div class="sy-dropzone" id="sy-video-dropzone" role="button" tabindex="0" aria-label="选择或拖拽本地视频">
              <input id="sy-video-input" type="file" accept="video/*" hidden>
              <p class="sy-dropzone-title">点击选择或拖拽本地视频文件</p>
              <p class="sy-dropzone-sub">支持 MP4、WebM、MOV 等常见格式</p>
            </div>
            <div id="sy-video-preview-slot" style="margin-top:12px;"></div>
          </div>

          <div data-mode-panel="image" hidden>
            <div class="sy-field-label">
              <span>上传待核验图片</span>
              <span class="sy-field-hint">截图、聊天记录、网传海报均可</span>
            </div>
            <div class="sy-dropzone" id="sy-image-dropzone" role="button" tabindex="0" aria-label="选择或拖拽图片">
              <input id="sy-image-input" type="file" accept="image/*" hidden>
              <p class="sy-dropzone-title">点击选择或拖拽需要核验的图片</p>
              <p class="sy-dropzone-sub">支持 PNG、JPG、WebP</p>
            </div>
            <div id="sy-image-preview-slot" style="margin-top:12px;"></div>
          </div>

          <div data-mode-panel="text" hidden>
            <label class="sy-field-label" for="sy-text-input">
              <span>段子 / 文章片段 / 聊天消息</span>
              <span class="sy-field-hint">直接粘贴原文以便逐句核查</span>
            </label>
            <textarea id="sy-text-input" class="sy-textarea" rows="4" placeholder="粘贴需要核查的段子、文章节选、群聊通知或视频文案…"></textarea>
          </div>

          <div id="sy-note-wrap">
            <label class="sy-field-label" for="sy-note-input">
              <span>补充说明 / 字幕 / 来源背景（选填）</span>
            </label>
            <textarea id="sy-note-input" class="sy-textarea" rows="2" style="min-height:68px;" placeholder="例如：最早在哪个平台看到、配文怎么写的…"></textarea>
          </div>

          <div id="sy-status-slot"></div>

          <div class="sy-composer-foot">
            <div class="sy-type-group" aria-label="内容类型">
              <span>类型：</span>
              <button type="button" class="sy-type-btn active" data-content-type="auto">自动</button>
              <button type="button" class="sy-type-btn" data-content-type="video">视频</button>
              <button type="button" class="sy-type-btn" data-content-type="joke">段子</button>
              <button type="button" class="sy-type-btn" data-content-type="article">文章</button>
              <button type="button" class="sy-type-btn" data-content-type="image">图片</button>
            </div>
            <button type="submit" class="sy-submit-btn sy-submit-coral" id="sy-submit-btn">开始溯源核查</button>
          </div>
        </div>
      </form>

      <aside class="sy-history-panel sy-clean-card" aria-label="历史核查记录">
        <div class="sy-history-head">
          <h3>核查归档</h3>
          <span class="sy-history-count tnum" id="sy-history-count">0 条</span>
        </div>
        <div class="sy-history-list" id="sy-history-list">
          <div class="sy-empty-small">正在读取历史记录…</div>
        </div>
      </aside>
    </div>

    <section class="sy-principles-strip" aria-label="核查原则">
      <article class="sy-principle-card">
        <h3>三项硬标准</h3>
        <p>分别审视<strong>真实性</strong>、<strong>时效性</strong>、<strong>准确性</strong>。信息不足时直接标明未知。</p>
      </article>
      <article class="sy-principle-card">
        <h3>三+一观察框架</h3>
        <p>按<strong>官方政策、商业逐利、民生公正</strong>拆解时间轴，未证实传闻单列为<strong>小道推断</strong>。</p>
      </article>
      <article class="sy-principle-card">
        <h3>反流量偏差底线</h3>
        <p>警惕<strong>断章</strong>、<strong>取义</strong>、<strong>搞对立</strong>，把慢下来的判断权还给读者。</p>
      </article>
    </section>
  </main>

  <nav class="sy-bottom-bar" aria-label="底部导航">
    <a class="sy-bnav-item" href="/" aria-label="首页">
      <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10.5L12 3.8l8 6.7V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19v-8.5z"/></svg>
    </a>
    <a class="sy-bnav-item active" href="/analyze/" aria-label="提交核查">
      <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>
    </a>
    <a class="sy-bnav-item" href="/?tab=gossip" aria-label="八卦动态">
      <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16v-5a6 6 0 1 1 12 0v5l1.5 2H4.5L6 16z"/><path d="M10 19a2 2 0 0 0 4 0"/></svg>
    </a>
    <a class="sy-bnav-item" href="/?tab=saved" aria-label="我的收藏">
      <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.5" r="3.6"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>
    </a>
  </nav>

  <div class="sy-toast" id="sy-toast" role="status" aria-live="polite"></div>
</body>
</html>
`;

const reportHtml = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#FFFFFF">
  <title>核查报告全文 · 溯源</title>
  <meta name="description" content="查看完整三维核查评分、断章取义风险审查以及官方政策、商业逐利、民生公正与小道推断三+一时间轴。">
  <link rel="stylesheet" href="/assets/analyzer.css">
  <script defer src="/assets/analyzer.js"></script>
</head>
<body class="analyzer-page sy-feed-page sy-sub-page" data-page="report">
  <header class="sy-topbar-ref">
    <div class="sy-topbar-ref-inner">
      <a class="sy-brand-pill" href="/" aria-label="返回溯源首页">
        <svg class="sy-brand-glyph" viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M10 6.5v4l2.5 1.8"/></svg>
        <span class="sy-brand-pill-text">溯源</span>
      </a>
      <nav class="sy-desktop-links" aria-label="页面导航">
        <a href="/">发现</a>
        <a href="/analyze/">在线核查</a>
        <a href="/admin/">管理后台</a>
      </nav>
      <div class="sy-topbar-icons">
        <a class="sy-bare-icon" href="/" aria-label="返回首页">
          <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>
        </a>
      </div>
    </div>
  </header>

  <main class="sy-ref-wrap sy-report-main">
    <div class="sy-report-page-bar">
      <a class="sy-back-link" href="/">← 返回瀑布流</a>
      <div class="sy-report-page-actions">
        <button type="button" class="sy-action-btn" id="sy-rp-bookmark">☆ 收藏报告</button>
        <button type="button" class="sy-action-btn" id="sy-rp-share">复制链接</button>
        <a class="sy-action-btn" href="/analyze/">+ 核查新内容</a>
      </div>
    </div>

    <div id="sy-report-container">
      <div class="sy-empty-feed">正在加载完整核查报告…</div>
    </div>

    <section class="sy-section" style="border-bottom:0;padding-top:36px;">
      <div class="sy-section-head">
        <h2 class="sy-section-title">继续阅读其他档案</h2>
        <a class="sy-back-link" href="/">查看全部 →</a>
      </div>
      <div class="sy-samples-grid" id="sy-samples-grid"></div>
    </section>
  </main>

  <nav class="sy-bottom-bar" aria-label="底部导航">
    <a class="sy-bnav-item" href="/" aria-label="首页">
      <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10.5L12 3.8l8 6.7V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19v-8.5z"/></svg>
    </a>
    <a class="sy-bnav-item" href="/analyze/" aria-label="提交核查">
      <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>
    </a>
    <a class="sy-bnav-item" href="/?tab=gossip" aria-label="八卦动态">
      <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16v-5a6 6 0 1 1 12 0v5l1.5 2H4.5L6 16z"/><path d="M10 19a2 2 0 0 0 4 0"/></svg>
    </a>
    <a class="sy-bnav-item" href="/?tab=saved" aria-label="我的收藏">
      <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.5" r="3.6"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>
    </a>
  </nav>

  <div class="sy-toast" id="sy-toast" role="status" aria-live="polite"></div>
</body>
</html>
`;

fs.writeFileSync(path.join(out, 'index.html'), homeHtml, 'utf8');
fs.mkdirSync(path.join(out, 'analyze'), { recursive: true });
fs.writeFileSync(path.join(out, 'analyze', 'index.html'), analyzeHtml, 'utf8');
fs.mkdirSync(path.join(out, 'report'), { recursive: true });
fs.writeFileSync(path.join(out, 'report', 'index.html'), reportHtml, 'utf8');
console.log('Built Truth & 3+1 Timeline Analyzer masonry portal (dist/index.html + dist/analyze/index.html + dist/report/index.html)');
