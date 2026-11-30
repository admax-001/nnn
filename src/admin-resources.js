'use strict';

(() => {
  if (!document.body.classList.contains('admin-page')) return;
  const resourceNames = ['pages', 'comments', 'assets', 'readers', 'projects'];
  const segments = location.pathname.split('/').filter(Boolean);
  const resource = segments.at(-1);
  if (!resourceNames.includes(resource)) return;

  const main = document.querySelector('.admin-main');
  if (!main) return;
  document.querySelector('.admin-crud-panel')?.remove();
  const labels = { pages: '页面', comments: '评论', assets: '媒体库', readers: '读者', projects: '项目' };
  const label = labels[resource];
  const panel = document.createElement('section');
  panel.className = 'admin-crud-panel';
  panel.innerHTML = `<header class="admin-crud-head"><div><h2>${label}管理</h2><span class="admin-crud-status" id="manage-status">正在读取…</span></div>${resource === 'readers' ? '' : '<button type="button" class="admin-crud-button primary" id="manage-create">新增</button>'}</header><div class="admin-crud-tabs" id="comment-filters"></div><div id="manage-form-host"></div><div class="admin-crud-list" id="manage-list"></div>`;
  main.append(panel);
  const status = panel.querySelector('#manage-status');
  const list = panel.querySelector('#manage-list');
  const formHost = panel.querySelector('#manage-form-host');
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
  const config = {
    pages: { fields: [['slug','Slug'],['title','标题'],['summary','摘要'],['content','Markdown 正文','textarea'],['draft','草稿','boolean'],['sortOrder','排序','number']] },
    comments: { fields: [['postSlug','文章 Slug'],['author','作者'],['body','评论内容','textarea'],['status','状态','status']] },
    assets: { fields: [['name','文件名'],['url','资源 URL'],['mimeType','MIME 类型'],['sizeBytes','大小（字节）','number'],['altText','替代文本']] },
    projects: { fields: [['slug','Slug'],['name','项目名称'],['description','项目说明','textarea'],['postSlugs','关联文章 Slug（逗号分隔）'],['sortOrder','排序','number'],['enabled','启用','boolean']] },
  };
  let commentStatus = '';
  let editingId = null;

  async function api(url, options = {}) {
    const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store', ...options, headers: { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}) } });
    const payload = await response.json().catch(() => null);
    if (!response.ok || payload?.code !== 0) throw new Error(payload?.message || `请求失败 (${response.status})`);
    return payload.data;
  }
  const resourceUrl = `/api/v1/admin/manage/${resource}`;
  function displayValue(item) {
    if (resource === 'pages') return `${item.slug} · ${item.draft ? '草稿' : '已发布'} · ${item.summary || ''}`;
    if (resource === 'comments') return `${item.postSlug || '未关联文章'} · ${item.author || '匿名'} · ${item.status}`;
    if (resource === 'assets') return `${item.url} · ${item.mimeType} · ${item.sizeBytes} B`;
    if (resource === 'projects') return `${item.slug} · ${item.enabled ? '启用' : '停用'} · ${(item.postSlugs || []).join(', ')}`;
    return `${item.date} · 最近访问 ${item.lastSeen}`;
  }
  function form(item = {}) {
    editingId = item.id || null;
    const fields = config[resource].fields.map(([name, title, type]) => {
      const value = item[name];
      if (type === 'textarea') return `<label class="wide">${title}<textarea name="${name}" ${name === 'content' || name === 'body' ? 'required' : ''}>${esc(value || '')}</textarea></label>`;
      if (type === 'boolean') return `<label>${title}<select name="${name}"><option value="true" ${value ? 'selected' : ''}>是</option><option value="false" ${value === false ? 'selected' : ''}>否</option></select></label>`;
      if (type === 'status') return `<label>${title}<select name="status">${['pending','approved','spam','trash'].map(v => `<option value="${v}" ${value === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`;
      const shown = name === 'postSlugs' ? (value || []).join(', ') : value ?? '';
      return `<label>${title}<input name="${name}" type="${type || 'text'}" value="${esc(shown)}" ${['slug','title','name','url','body'].includes(name) ? 'required' : ''}></label>`;
    }).join('');
    formHost.innerHTML = `<form class="admin-crud-form" id="manage-form">${fields}<div class="actions"><button class="admin-crud-button primary" type="submit">保存</button><button class="admin-crud-button" type="button" id="manage-cancel">取消</button></div></form>`;
    const formEl = formHost.querySelector('form');
    formEl.addEventListener('submit', async event => {
      event.preventDefault();
      const raw = Object.fromEntries(new FormData(formEl));
      const body = {};
      for (const [name, , type] of config[resource].fields) {
        if (!(name in raw)) continue;
        if (type === 'boolean') body[name] = raw[name] === 'true';
        else if (type === 'number') body[name] = Number(raw[name] || 0);
        else if (name === 'postSlugs') body[name] = raw[name].split(',').map(value => value.trim()).filter(Boolean);
        else body[name] = raw[name];
      }
      try {
        await api(`${resourceUrl}${editingId ? `/${editingId}` : ''}`, { method: editingId ? 'PATCH' : 'POST', body: JSON.stringify(body) });
        formHost.replaceChildren(); await load();
      } catch (error) { status.textContent = error.message || '保存失败'; status.classList.add('admin-crud-error'); }
    });
    formEl.querySelector('#manage-cancel').addEventListener('click', () => { formHost.replaceChildren(); editingId = null; });
  }
  async function load() {
    status.textContent = '正在读取…'; status.classList.remove('admin-crud-error'); list.replaceChildren();
    try {
      const query = resource === 'comments' && commentStatus ? `?status=${encodeURIComponent(commentStatus)}&page_size=100` : '?page_size=100';
      const data = await api(resourceUrl + query);
      const items = data.items || [];
      list.innerHTML = items.map(item => `<article class="admin-crud-row"><div><strong>${esc(resource === 'readers' ? item.visitor : resource === 'comments' ? item.author || '匿名评论' : item.title || item.name)}</strong><small>${esc(displayValue(item))}</small></div><div class="admin-crud-actions">${resource === 'readers' ? '' : `<button class="admin-crud-button" type="button" data-edit="${item.id}">编辑</button>`}<button class="admin-crud-button danger" type="button" data-delete="${item.id}">删除</button></div></article>`).join('') || '<p class="admin-crud-message">暂无记录。</p>';
      list.querySelectorAll('[data-edit]').forEach(button => button.addEventListener('click', async () => {
        try { const item = await api(`${resourceUrl}/${button.dataset.edit}`); form(item); }
        catch (error) { status.textContent = error.message || '读取记录失败'; status.classList.add('admin-crud-error'); }
      }));
      list.querySelectorAll('[data-delete]').forEach(button => button.addEventListener('click', async () => {
        const item = items.find(row => String(row.id) === button.dataset.delete);
        const display = resource === 'readers' ? item?.visitor : item?.title || item?.name || item?.author || item?.slug || item?.url;
        if (!confirm(`确定删除${display ? `「${display}」` : '此记录'}？此操作无法撤销。`)) return;
        try { await api(`${resourceUrl}/${button.dataset.delete}`, { method: 'DELETE' }); await load(); }
        catch (error) { status.textContent = error.message || '删除失败'; status.classList.add('admin-crud-error'); }
      }));
      status.textContent = `${data.total} 条记录`;
    } catch (error) { status.textContent = error.message || '读取失败'; status.classList.add('admin-crud-error'); }
  }

  if (resource === 'comments') {
    const filters = panel.querySelector('#comment-filters');
    filters.innerHTML = [['','全部'],['pending','待审核'],['approved','已通过'],['spam','垃圾评论'],['trash','回收站']].map(([value,label]) => `<button type="button" class="admin-crud-button ${value === commentStatus ? 'primary' : ''}" data-status="${value}">${label}</button>`).join('');
    filters.querySelectorAll('[data-status]').forEach(button => button.addEventListener('click', () => { commentStatus = button.dataset.status; load(); }));
  }
  panel.querySelector('#manage-create')?.addEventListener('click', () => form());
  // Projects can be managed as content records; readers are privacy-minimized access logs.
  load();
})();
