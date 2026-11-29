(async () => {
  const base = location.origin;

  async function request(path, options = {}) {
    const response = await fetch(base + path, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      credentials: 'same-origin',
    });
    const body = await response.json().catch(() => null);
    return { status: response.status, body };
  }

  const meBefore = await request('/api/v1/auth/me');
  console.log('me-before', meBefore);

  const login = await request('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username: 'domedome', password: '654321' }),
  });
  console.log('login', login);

  if (login.status === 200) {
    const meAfter = await request('/api/v1/auth/me');
    const logout = await request('/api/v1/auth/logout', { method: 'POST', body: '{}' });
    console.log('me-after', meAfter);
    console.log('logout', logout);
  }
})();
