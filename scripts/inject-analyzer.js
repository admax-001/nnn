'use strict';
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const out = path.join(root, 'dist');
const assets = path.join(out, 'assets');

fs.mkdirSync(assets, { recursive: true });
fs.copyFileSync(path.join(root, 'src', 'analyzer.css'), path.join(assets, 'analyzer.css'));
fs.copyFileSync(path.join(root, 'src', 'analyzer.js'), path.join(assets, 'analyzer.js'));

const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#FBF9F5">
  <title>溯源 · 网络内容真相与三+一时间轴分析台</title>
  <meta name="description" content="鉴别网络视频、段子、文章与图片的真实性、时效性与准确性，防范断章取义与制造对立，用官方政策、商业逐利、民生公正及小道推断三+一时间轴还原事件全貌。">
  <meta property="og:title" content="溯源 · 网络内容真相与三+一时间轴分析台">
  <meta property="og:description" content="通过上传内容链接、本地视频、图片或段子，审慎核查真实性、时效性与准确性，按三+一视角梳理时间轴。">
  <link rel="stylesheet" href="/assets/analyzer.css">
  <script defer src="/assets/analyzer.js"></script>
</head>
<body class="analyzer-page">
  <header class="sy-topbar">
    <div class="sy-topbar-inner">
      <a class="sy-brand" href="/" aria-label="溯源首页">
        <span class="sy-brand-seal" aria-hidden="true">溯</span>
        <span class="sy-brand-name">溯源</span>
        <span class="sy-brand-sub">内容核查与时间轴</span>
      </a>
      <nav class="sy-nav" aria-label="页面导航">
        <a href="#analyze">开始核查</a>
        <a href="#report">核查报告</a>
        <a href="#method">核查原则</a>
        <a href="#samples">示例归档</a>
      </nav>
      <div class="sy-topbar-actions">
        <a class="sy-admin-link" href="/admin/">管理后台</a>
      </div>
    </div>
  </header>

  <main>
    <section class="sy-hero">
      <div class="sy-container sy-hero-grid">
        <div>
          <div class="sy-eyebrow">视频 · 段子 · 文章 · 图片 · 三+一时间轴核查</div>
          <h1 class="sy-hero-title">不抢流量情绪，<br>把事件的前因后果摆回时间轴。</h1>
          <p class="sy-hero-lead">上传内容链接、本地视频、图片或待核查的段子文本，围绕<strong>真实性、时效性、准确性</strong>逐项检验，警惕<strong>断章、取义、搞对立</strong>的传播偏差，并用<strong>官方政策、商业逐利、民生公正</strong>与单列的<strong>小道推断</strong>梳理完整时间线。</p>
        </div>
        <aside class="sy-hero-principles" aria-label="核心原则">
          <div class="sy-principle-row">
            <span class="sy-principle-key">三维检验</span>
            <span class="sy-principle-val">真实性 · 时效性 · 准确性，附审慎分数与证据局限说明</span>
          </div>
          <div class="sy-principle-row">
            <span class="sy-principle-key">三+一视角</span>
            <span class="sy-principle-val">官方政策 / 商业逐利 / 民生公正，外加标注“未证实”的小道推断</span>
          </div>
          <div class="sy-principle-row">
            <span class="sy-principle-key">流量底线</span>
            <span class="sy-principle-val">逐项排查断章、取义、搞对立，拒绝为了点击率预设结论</span>
          </div>
        </aside>
      </div>
    </section>

    <section class="sy-section" id="analyze">
      <div class="sy-container">
        <div class="sy-section-head">
          <h2 class="sy-section-title">提交待核查内容</h2>
          <span class="sy-section-note">支持公开链接与本地视频关键帧抽取；本地视频仅在浏览器抽样关键帧</span>
        </div>

        <div class="sy-workbench">
          <form class="sy-composer" id="sy-analyzer-form" novalidate>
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
                  <span class="sy-field-hint">支持文章、新闻、公开网页（仅 http/https）</span>
                </label>
                <input id="sy-url-input" class="sy-input" type="url" placeholder="https://example.com/article-or-video-page" autocomplete="off">
              </div>

              <div data-mode-panel="video" hidden>
                <div class="sy-field-label">
                  <span>上传本地视频</span>
                  <span class="sy-field-hint">本机提取时长、分辨率与 4 张关键帧预览</span>
                </div>
                <div class="sy-dropzone" id="sy-video-dropzone" role="button" tabindex="0" aria-label="选择或拖拽本地视频">
                  <input id="sy-video-input" type="file" accept="video/*" hidden>
                  <p class="sy-dropzone-title">点击选择或拖拽本地视频文件</p>
                  <p class="sy-dropzone-sub">支持 MP4、WebM、MOV 等常见浏览器可解码格式，文件不会整段上传服务器</p>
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
                  <p class="sy-dropzone-sub">支持 PNG、JPG、WebP，上传前将自动在浏览器端压缩至合适尺寸</p>
                </div>
                <div id="sy-image-preview-slot" style="margin-top:12px;"></div>
              </div>

              <div data-mode-panel="text" hidden>
                <label class="sy-field-label" for="sy-text-input">
                  <span>段子 / 文章片段 / 聊天消息</span>
                  <span class="sy-field-hint">直接粘贴原文以便逐句核查</span>
                </label>
                <textarea id="sy-text-input" class="sy-textarea" rows="5" placeholder="粘贴需要核查的段子、文章节选、群聊通知或视频文案…"></textarea>
              </div>

              <div id="sy-note-wrap">
                <label class="sy-field-label" for="sy-note-input">
                  <span>补充说明 / 字幕 / 来源背景（选填）</span>
                  <span class="sy-field-hint">有助于还原时间点与语境</span>
                </label>
                <textarea id="sy-note-input" class="sy-textarea" rows="2" style="min-height:72px;" placeholder="例如：最早在哪个平台看到、配文怎么写的、视频里说了什么关键原话…"></textarea>
              </div>

              <div id="sy-status-slot"></div>

              <div class="sy-composer-foot">
                <div class="sy-type-group" aria-label="内容类型">
                  <span>内容类型：</span>
                  <button type="button" class="sy-type-btn active" data-content-type="auto">自动识别</button>
                  <button type="button" class="sy-type-btn" data-content-type="video">视频</button>
                  <button type="button" class="sy-type-btn" data-content-type="joke">段子</button>
                  <button type="button" class="sy-type-btn" data-content-type="article">文章</button>
                  <button type="button" class="sy-type-btn" data-content-type="image">图片</button>
                </div>
                <button type="submit" class="sy-submit-btn" id="sy-submit-btn">开始溯源核查</button>
              </div>
            </div>
          </form>

          <aside class="sy-history-panel" aria-label="历史核查记录">
            <div class="sy-history-head">
              <h3>核查归档</h3>
              <span class="sy-history-count tnum" id="sy-history-count">0 条</span>
            </div>
            <div class="sy-history-list" id="sy-history-list">
              <div class="sy-empty-small">正在读取历史记录…</div>
            </div>
          </aside>
        </div>
      </div>
    </section>

    <section class="sy-section" id="report">
      <div class="sy-container">
        <div class="sy-section-head">
          <h2 class="sy-section-title">核查报告与三+一时间轴</h2>
          <span class="sy-section-note">默认展示标有“示例归档”的演示案例；提交内容后将切换为本次报告</span>
        </div>
        <div id="sy-report-container"></div>
      </div>
    </section>

    <section class="sy-section" id="method">
      <div class="sy-container">
        <div class="sy-section-head">
          <h2 class="sy-section-title">我们的核查原则</h2>
          <span class="sy-section-note">不为了争抢流量而忘记初心</span>
        </div>
        <div class="sy-method-grid">
          <article class="sy-method-item">
            <h3>三项硬标准</h3>
            <p>分别审视<strong>真实性</strong>（有没有原始出处与伪造痕迹）、<strong>时效性</strong>（是不是旧闻翻炒或篡改日期）、<strong>准确性</strong>（标题和断言有没有超出材料边界）。信息不足时，直接标明未知。</p>
          </article>
          <article class="sy-method-item">
            <h3>三+一观察框架</h3>
            <p>同一个事件常在不同立场下呈现截然不同的叙事。我们将时间轴拆解为<strong>官方政策、商业逐利、民生公正</strong>三个主视角，并将未经证实的传闻单列为<strong>＋小道推断</strong>，绝不混为一谈。</p>
          </article>
          <article class="sy-method-item">
            <h3>反流量偏差底线</h3>
            <p>重点识别<strong>断章</strong>（裁剪起因与后续）、<strong>取义</strong>（偷换原话与统计口径）、<strong>搞对立</strong>（用标签挑动情绪站队）。把慢下来的判断权还给每一位读者。</p>
          </article>
        </div>
      </div>
    </section>

    <section class="sy-section" id="samples" style="border-bottom:0;">
      <div class="sy-container">
        <div class="sy-section-head">
          <h2 class="sy-section-title">示例归档</h2>
          <span class="sy-section-note">以下 3 份报告为结构演示案例，点击可切换查看完整三+一时间轴</span>
        </div>
        <div class="sy-samples-grid" id="sy-samples-grid"></div>
      </div>
    </section>
  </main>

  <footer class="sy-footer">
    <div class="sy-container sy-footer-inner">
      <span>溯源 · 网络内容真实性核查与三+一时间轴分析台</span>
      <div class="sy-footer-links">
        <a href="#analyze">返回顶部</a>
        <a href="/admin/">管理后台</a>
      </div>
    </div>
  </footer>
</body>
</html>
`;

fs.writeFileSync(path.join(out, 'index.html'), html, 'utf8');
console.log('Built Truth & 3+1 Timeline Analyzer frontend at dist/index.html');
