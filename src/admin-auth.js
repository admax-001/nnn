'use strict';

(function () {
  const body = document.body;
  if (!body?.classList.contains('admin-page')) return;

  body.classList.add('admin-auth-pending');
  const root = document.createElement('section');
  root.className = 'admin-auth-gate';
  root.setAttribute('aria-labelledby', 'admin-auth-title');
  root.innerHTML = `
    <form class="admin-auth-card" id="admin-auth-form" autocomplete="on">
      <div class="admin-auth-mark" aria-hidden="true">c</div>
      <p class="admin-auth-kicker">CANVAS ADMIN</p>
      <h1 id="admin-auth-title">管理员登录</h1>
      <p class="admin-auth-description">登录后访问站点管理控制台。</p>
      <label for="admin-auth-username">用户名</label>
      <input id="admin-auth-username" name="username" autocomplete="username" required maxlength="48" spellcheck="false">
      <label for="admin-auth-password">密码</label>
      <input id="admin-auth-password" name="password" type="password" autocomplete="current-password" required maxlength="256">
      <p class="admin-auth-error" id="admin-auth-error" role="alert" hidden></p>
      <button class="admin-auth-submit" id="admin-auth-submit" type="submit">登录后台</button>
      <p class="admin-auth-footnote">使用已配置的管理员账号；此处不会保存密码。</p>
    </form>`;
  document.body.append(root);

  const form = document.getElementById('admin-auth-form');
  const message = document.getElementById('admin-auth-error');
  const submit = document.getElementById('admin-auth-submit');
  const showError = text => { message.textContent = text; message.hidden = false; };
  const setAuthenticated = authenticated => {
    body.classList.toggle('admin-authenticated', authenticated);
    body.classList.toggle('admin-auth-pending', !authenticated);
    root.hidden = authenticated;
  };

  async function checkSession() {
    try {
      const response = await fetch('/api/v1/auth/me', { credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' } });
      const result = await response.json();
      if (response.ok && result?.code === 0) {
        setAuthenticated(true);
        document.getElementById('admin-refresh')?.click();
        return;
      }
    } catch (_) { /* Keep the login form available if the network is unavailable. */ }
    setAuthenticated(false);
    document.getElementById('admin-auth-username')?.focus();
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    message.hidden = true;
    submit.disabled = true;
    submit.textContent = '正在验证…';
    const username = document.getElementById('admin-auth-username').value.trim();
    const password = document.getElementById('admin-auth-password').value;
    try {
      const response = await fetch('/api/v1/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const result = await response.json();
      if (!response.ok || result?.code !== 0) throw new Error(result?.message || '登录失败，请检查账号密码。');
      document.getElementById('admin-auth-password').value = '';
      setAuthenticated(true);
      document.getElementById('admin-refresh')?.click();
    } catch (error) {
      showError(error.message || '登录服务暂不可用，请稍后重试。');
      document.getElementById('admin-auth-password').focus();
    } finally {
      submit.disabled = false;
      submit.textContent = '登录后台';
    }
  });

  const account = document.createElement('button');
  account.type = 'button';
  account.className = 'admin-auth-logout';
  account.textContent = '退出登录';
  account.addEventListener('click', async () => {
    account.disabled = true;
    try {
      await fetch('/api/v1/auth/logout', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    } finally {
      setAuthenticated(false);
      account.disabled = false;
      document.getElementById('admin-auth-username')?.focus();
    }
  });
  document.querySelector('.admin-main')?.prepend(account);
  checkSession();
})();
