'use strict';

(function () {
  const body = document.body;
  if (!body?.classList.contains('admin-page')) return;

  body.classList.add('admin-auth-pending');
  const root = document.createElement('section');
  root.className = 'admin-auth-gate';
  root.setAttribute('aria-labelledby', 'admin-auth-title');
  let authMode = 'login';
  let allowFirstRunSetup = false;

  root.innerHTML = `
    <form class="admin-auth-card" id="admin-auth-form" autocomplete="on">
      <div class="admin-auth-mark" aria-hidden="true">溯</div>
      <p class="admin-auth-kicker">SUYUAN ADMIN</p>
      <h1 id="admin-auth-title">溯源管理后台登录</h1>
      <p class="admin-auth-description" id="admin-auth-description">登录后进入数据概览、核查记录与阅读画布工作台。</p>
      <div class="admin-auth-mode-switch" id="admin-auth-mode-switch" hidden>
        <button type="button" class="admin-auth-mode-btn active" data-auth-mode="bootstrap">首次初始化</button>
        <button type="button" class="admin-auth-mode-btn" data-auth-mode="login">账号登录</button>
      </div>
      <p class="admin-auth-hint" id="admin-auth-hint" hidden>当前为首次运行环境，请创建管理员账号（用户名 3–48 位，密码至少 6 位）。</p>
      <label for="admin-auth-username">用户名</label>
      <input id="admin-auth-username" name="username" autocomplete="username" required maxlength="48" spellcheck="false" placeholder="例如 admin">
      <label for="admin-auth-password">密码</label>
      <input id="admin-auth-password" name="password" type="password" autocomplete="current-password" required maxlength="256" placeholder="请输入密码">
      <p class="admin-auth-error" id="admin-auth-error" role="alert" hidden></p>
      <button class="admin-auth-submit" id="admin-auth-submit" type="submit">登录后台</button>
      <p class="admin-auth-footnote">会话通过 HttpOnly Cookie 安全维持；此处不会保存密码。</p>
    </form>`;
  document.body.append(root);

  const form = document.getElementById('admin-auth-form');
  const titleEl = document.getElementById('admin-auth-title');
  const descEl = document.getElementById('admin-auth-description');
  const modeSwitch = document.getElementById('admin-auth-mode-switch');
  const hintEl = document.getElementById('admin-auth-hint');
  const message = document.getElementById('admin-auth-error');
  const submit = document.getElementById('admin-auth-submit');
  const passwordInput = document.getElementById('admin-auth-password');

  const showError = text => { message.textContent = text; message.hidden = false; };
  const emitAuth = (authenticated, user = null) => {
    window.__canvasAdminUser = authenticated ? user : null;
    window.dispatchEvent(new CustomEvent('canvas:admin-auth', { detail: { authenticated, user } }));
  };
  const applyMode = mode => {
    authMode = mode;
    message.hidden = true;
    const isSetup = mode === 'bootstrap';
    titleEl.textContent = isSetup ? '初始化管理员' : '溯源管理后台登录';
    descEl.textContent = isSetup ? '创建首个管理员账号以启用工作台。' : '登录后进入数据概览、核查记录与阅读画布工作台。';
    submit.textContent = isSetup ? '创建并进入后台' : '登录后台';
    passwordInput.setAttribute('autocomplete', isSetup ? 'new-password' : 'current-password');
    hintEl.hidden = !isSetup;
    modeSwitch.querySelectorAll('[data-auth-mode]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.authMode === mode);
    });
  };
  const setAuthenticated = (authenticated, user = null) => {
    body.classList.toggle('admin-authenticated', authenticated);
    body.classList.toggle('admin-auth-pending', !authenticated);
    root.hidden = authenticated;
    emitAuth(authenticated, user);
  };

  modeSwitch.addEventListener('click', event => {
    const btn = event.target.closest('[data-auth-mode]');
    if (!btn) return;
    applyMode(btn.dataset.authMode === 'bootstrap' ? 'bootstrap' : 'login');
  });

  async function checkSetupStatus() {
    try {
      const response = await fetch('/api/v1/auth/status', { credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' } });
      const result = await response.json();
      if (response.ok && result?.code === 0 && result.data) {
        allowFirstRunSetup = Boolean(result.data.allowFirstRunSetup && !result.data.initialized);
        modeSwitch.hidden = !allowFirstRunSetup;
        applyMode(allowFirstRunSetup ? 'bootstrap' : 'login');
        return;
      }
    } catch (_) { /* Fallback to normal login form. */ }
    modeSwitch.hidden = true;
    applyMode('login');
  }

  async function checkSession() {
    try {
      const response = await fetch('/api/v1/auth/me', { credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' } });
      const result = await response.json();
      if (response.ok && result?.code === 0) {
        setAuthenticated(true, result.data || null);
        document.getElementById('admin-refresh')?.click();
        return;
      }
    } catch (_) { /* Keep the login form available if the network is unavailable. */ }
    await checkSetupStatus();
    setAuthenticated(false, null);
    document.getElementById('admin-auth-username')?.focus();
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    message.hidden = true;
    submit.disabled = true;
    const isSetup = authMode === 'bootstrap';
    submit.textContent = isSetup ? '正在创建…' : '正在验证…';
    const username = document.getElementById('admin-auth-username').value.trim();
    const password = passwordInput.value;
    const endpoint = isSetup ? '/api/v1/auth/bootstrap' : '/api/v1/auth/login';
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const result = await response.json();
      if (!response.ok || result?.code !== 0) throw new Error(result?.message || (isSetup ? '初始化失败，请检查用户名和密码要求。' : '登录失败，请检查账号密码。'));
      passwordInput.value = '';
      allowFirstRunSetup = false;
      modeSwitch.hidden = true;
      applyMode('login');
      setAuthenticated(true, result.data || { username });
      document.getElementById('admin-refresh')?.click();
    } catch (error) {
      showError(error.message || '认证服务暂不可用，请稍后重试。');
      passwordInput.focus();
    } finally {
      submit.disabled = false;
      submit.textContent = authMode === 'bootstrap' ? '创建并进入后台' : '登录后台';
    }
  });

  window.__canvasAdminLogout = async () => {
    try {
      await fetch('/api/v1/auth/logout', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    } finally {
      await checkSetupStatus();
      setAuthenticated(false, null);
      document.getElementById('admin-auth-username')?.focus();
    }
  };

  if (!body.classList.contains('admin-workbench-page')) {
    const account = document.createElement('button');
    account.type = 'button';
    account.className = 'admin-auth-logout';
    account.textContent = '退出登录';
    account.addEventListener('click', async () => {
      account.disabled = true;
      try {
        await window.__canvasAdminLogout();
      } finally {
        account.disabled = false;
      }
    });
    document.querySelector('.admin-main')?.prepend(account);
  }
  checkSession();
})();
