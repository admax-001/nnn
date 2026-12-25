import { useEffect, useState } from 'react';
import { ExternalLink, Play, RefreshCw, Save, XCircle } from 'lucide-react';
import { apiFetch } from '../api';

export function ContentsView() {
  const [items, setItems] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [type, setType] = useState('article');
  const load = async () => {
    const res = await apiFetch<{ items: any[] }>('/api/v1/contents');
    if (res.success && res.data) setItems(res.data.items || []);
  };
  useEffect(() => { load(); }, []);
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await apiFetch('/api/v1/contents', { method: 'POST', body: JSON.stringify({ title: title.trim(), contentType: type }) });
    setTitle('');
    load();
  };
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">内容管理</h2>
      <form onSubmit={add} className="admin-card flex flex-wrap gap-2 rounded-xl p-4">
        <input value={title} onChange={e => setTitle(e.target.value)} placeholder="新增内容标题…" className="h-9 flex-1 rounded-lg border border-[var(--adm-border)] bg-transparent px-3 text-xs" />
        <select value={type} onChange={e => setType(e.target.value)} className="h-9 rounded-lg border border-[var(--adm-border)] bg-transparent px-2 text-xs">
          <option value="article">文章</option><option value="image">图片</option><option value="video">视频</option><option value="joke">段子</option><option value="tip">爆料</option><option value="submission">用户提交</option>
        </select>
        <button type="submit" className="h-9 rounded-lg bg-[#F52F4F] px-4 text-xs font-semibold text-white">新增</button>
      </form>
      <div className="admin-card divide-y divide-[var(--adm-border)] rounded-xl">
        {items.length === 0 ? <p className="py-8 text-center text-xs text-[var(--adm-muted)]">暂无内容记录</p> : items.map(it => (
          <div key={it.id} className="flex items-center justify-between px-4 py-3 text-xs">
            <div><span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-700">{it.content_type}</span><strong>{it.title}</strong></div>
            <span className="text-[var(--adm-muted)]">{it.review_status}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function EvidenceSourcesView() {
  const [sources, setSources] = useState<any[]>([]);
  const [indepCount, setIndepCount] = useState(0);
  const [evidence, setEvidence] = useState<any[]>([]);
  const [sName, setSName] = useState('');
  const [sUrl, setSUrl] = useState('');
  const [eTitle, setETitle] = useState('');

  const load = async () => {
    const [sRes, eRes] = await Promise.all([
      apiFetch<{ items: any[]; independentGroupCount: number }>('/api/v1/sources'),
      apiFetch<{ items: any[] }>('/api/v1/evidence'),
    ]);
    if (sRes.success && sRes.data) {
      setSources(sRes.data.items || []);
      setIndepCount(sRes.data.independentGroupCount || 0);
    }
    if (eRes.success && eRes.data) setEvidence(eRes.data.items || []);
  };
  useEffect(() => { load(); }, []);

  const addSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sName.trim()) return;
    await apiFetch('/api/v1/sources', { method: 'POST', body: JSON.stringify({ name: sName.trim(), url: sUrl.trim(), sourceType: 'media' }) });
    setSName(''); setSUrl(''); load();
  };
  const addEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eTitle.trim()) return;
    await apiFetch('/api/v1/evidence', { method: 'POST', body: JSON.stringify({ title: eTitle.trim(), evidenceType: 'document', status: 'pending' }) });
    setETitle(''); load();
  };

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-bold">来源与证据管理</h2>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="admin-card rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">信息来源（独立组：{indepCount}）</h3>
            <span className="text-[11px] text-[var(--adm-muted)]">转载不重复计为独立来源</span>
          </div>
          <form onSubmit={addSource} className="flex gap-2">
            <input value={sName} onChange={e => setSName(e.target.value)} placeholder="来源名称" className="h-8 flex-1 rounded border border-[var(--adm-border)] bg-transparent px-2 text-xs" />
            <input value={sUrl} onChange={e => setSUrl(e.target.value)} placeholder="https://..." className="h-8 flex-1 rounded border border-[var(--adm-border)] bg-transparent px-2 text-xs" />
            <button type="submit" className="h-8 rounded bg-[#303030] px-3 text-xs text-white">添加</button>
          </form>
          <div className="divide-y divide-[var(--adm-border)] text-xs">
            {sources.length === 0 ? <p className="py-4 text-center text-[var(--adm-muted)]">暂无来源</p> : sources.map(s => (
              <div key={s.id} className="py-2 flex items-center justify-between">
                <span><strong>{s.name}</strong> <span className="text-[var(--adm-muted)]">({s.independent_group})</span></span>
                <span className="text-[11px] text-[var(--adm-muted)]">{s.is_independent ? '独立' : '转载'}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="admin-card rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-semibold">证据管理（pending / verified / disputed / rejected）</h3>
          <form onSubmit={addEvidence} className="flex gap-2">
            <input value={eTitle} onChange={e => setETitle(e.target.value)} placeholder="证据标题" className="h-8 flex-1 rounded border border-[var(--adm-border)] bg-transparent px-2 text-xs" />
            <button type="submit" className="h-8 rounded bg-[#F52F4F] px-3 text-xs text-white">新增</button>
          </form>
          <div className="divide-y divide-[var(--adm-border)] text-xs">
            {evidence.length === 0 ? <p className="py-4 text-center text-[var(--adm-muted)]">暂无证据</p> : evidence.map(ev => (
              <div key={ev.id} className="py-2 flex items-center justify-between">
                <span>{ev.title}</span>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] text-slate-700">{ev.status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AnalysisJobsView() {
  const [jobs, setJobs] = useState<any[]>([]);
  const [inputRef, setInputRef] = useState('');
  const [inputMode, setInputMode] = useState<'url' | 'text'>('url');
  const load = async () => {
    const res = await apiFetch<{ items: any[] }>('/api/v1/analysis/jobs');
    if (res.success && res.data) setJobs(res.data.items || []);
  };
  useEffect(() => { load(); }, []);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputRef.trim()) return;
    await apiFetch('/api/v1/analysis/jobs', {
      method: 'POST',
      body: JSON.stringify({ inputMode, inputRef: inputRef.trim(), jobType: 'full_analysis' }),
    });
    setInputRef('');
    load();
  };
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">AI 异步分析任务队列</h2>
        <button type="button" onClick={load} className="admin-card inline-flex h-8 items-center gap-1 rounded-lg px-3 text-xs">
          <RefreshCw className="h-3.5 w-3.5" /> 刷新
        </button>
      </div>
      <form onSubmit={submit} className="admin-card flex flex-wrap gap-2 rounded-xl p-4">
        <select value={inputMode} onChange={e => setInputMode(e.target.value as any)} className="h-9 rounded-lg border border-[var(--adm-border)] bg-transparent px-2 text-xs">
          <option value="url">链接</option><option value="text">文本</option>
        </select>
        <input value={inputRef} onChange={e => setInputRef(e.target.value)} placeholder="提交待异步分析的链接或文本…" className="h-9 flex-1 rounded-lg border border-[var(--adm-border)] bg-transparent px-3 text-xs" />
        <button type="submit" className="h-9 rounded-lg bg-[#F52F4F] px-4 text-xs font-semibold text-white">创建任务</button>
      </form>
      <div className="admin-card divide-y divide-[var(--adm-border)] rounded-xl text-xs">
        {jobs.length === 0 ? <p className="py-8 text-center text-[var(--adm-muted)]">队列暂无任务</p> : jobs.map(j => (
          <div key={j.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium truncate">{j.input_ref}</p>
              <p className="text-[11px] text-[var(--adm-muted)]">{j.status} · {j.progress}% · {j.error_message || j.current_stage}</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={async () => { await apiFetch(`/api/v1/analysis/jobs/${j.id}/retry`, { method: 'POST' }); load(); }} className="inline-flex items-center gap-1 rounded border border-[var(--adm-border)] px-2 py-1 text-[11px]">
                <Play className="h-3 w-3" /> 重试
              </button>
              <button type="button" onClick={async () => { await apiFetch(`/api/v1/analysis/jobs/${j.id}/cancel`, { method: 'POST' }); load(); }} className="inline-flex items-center gap-1 rounded border border-[var(--adm-border)] px-2 py-1 text-[11px]">
                <XCircle className="h-3 w-3" /> 取消
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function UsersRbacView() {
  const [users, setUsers] = useState<any[]>([]);
  const load = async () => {
    const res = await apiFetch<{ items: any[] }>('/api/v1/admin/users');
    if (res.success && res.data) setUsers(res.data.items || []);
  };
  useEffect(() => { load(); }, []);
  const update = async (id: number, body: Record<string, unknown>) => {
    await apiFetch(`/api/v1/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
    load();
  };
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">用户与 RBAC 权限管理</h2>
      <div className="admin-card overflow-x-auto rounded-xl">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[var(--adm-border)] text-[var(--adm-muted)]">
            <tr><th className="px-4 py-2.5">用户名</th><th className="px-4 py-2.5">角色</th><th className="px-4 py-2.5">状态</th><th className="px-4 py-2.5">操作</th></tr>
          </thead>
          <tbody className="divide-y divide-[var(--adm-border)]">
            {users.map(u => (
              <tr key={u.id}>
                <td className="px-4 py-2.5 font-medium">{u.username}</td>
                <td className="px-4 py-2.5">
                  <select
                    value={u.roles?.[0] || 'user'}
                    onChange={e => update(u.id, { roleCode: e.target.value })}
                    className="h-7 rounded border border-[var(--adm-border)] bg-transparent px-1.5 text-xs"
                  >
                    <option value="super_admin">super_admin</option>
                    <option value="admin">admin</option>
                    <option value="editor">editor</option>
                    <option value="reviewer">reviewer</option>
                    <option value="user">user</option>
                  </select>
                </td>
                <td className="px-4 py-2.5">{u.status}</td>
                <td className="px-4 py-2.5">
                  <button
                    type="button"
                    onClick={() => update(u.id, { status: u.status === 'banned' ? 'active' : 'banned' })}
                    className="text-[#F52F4F] hover:underline"
                  >
                    {u.status === 'banned' ? '解封' : '封禁'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ApiStatsView() {
  const [data, setData] = useState<any>(null);
  useEffect(() => {
    apiFetch('/api/v1/admin/api-stats').then(r => { if (r.success) setData(r.data); });
  }, []);
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">API 监控与 OpenAPI 文档</h2>
        <a href="/api/v1/openapi.json" target="_blank" rel="noopener noreferrer" className="admin-card inline-flex h-8 items-center gap-1 rounded-lg px-3 text-xs text-[#F52F4F]">
          查看 OpenAPI 3.1 JSON <ExternalLink className="h-3 w-3" />
        </a>
      </div>
      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 text-xs">
            {Object.entries(data.health || {}).map(([k, v]) => (
              <div key={k} className="admin-card rounded-xl p-3">
                <p className="text-[var(--adm-muted)]">{k}</p>
                <p className="mt-1 font-semibold">{String(v)}</p>
              </div>
            ))}
          </div>
          <div className="admin-card overflow-x-auto rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--adm-border)] text-[var(--adm-muted)]">
                <tr><th className="px-4 py-2.5">方法</th><th className="px-4 py-2.5">路径</th><th className="px-4 py-2.5">调用次数</th><th className="px-4 py-2.5">错误数</th><th className="px-4 py-2.5">均耗时(ms)</th></tr>
              </thead>
              <tbody className="divide-y divide-[var(--adm-border)] tabular-nums">
                {(data.endpoints || []).map((ep: any, i: number) => (
                  <tr key={i}><td className="px-4 py-2 font-mono">{ep.method}</td><td className="px-4 py-2 font-mono">{ep.path}</td><td className="px-4 py-2">{ep.calls}</td><td className="px-4 py-2">{ep.errors}</td><td className="px-4 py-2">{ep.avgLatencyMs}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

export function SettingsLogsView() {
  const [settings, setSettings] = useState<any[]>([]);
  const [audits, setAudits] = useState<any[]>([]);
  const [savedMsg, setSavedMsg] = useState('');
  const load = async () => {
    const [sRes, lRes] = await Promise.all([
      apiFetch<{ items: any[] }>('/api/v1/admin/settings'),
      apiFetch<{ auditLogs: any[] }>('/api/v1/admin/logs'),
    ]);
    if (sRes.success && sRes.data) setSettings(sRes.data.items || []);
    if (lRes.success && lRes.data) setAudits(lRes.data.auditLogs || []);
  };
  useEffect(() => { load(); }, []);
  const saveAll = async () => {
    const res = await apiFetch('/api/v1/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({ settings: settings.map(s => ({ key: s.setting_key, value: s.setting_value })) }),
    });
    if (res.success) { setSavedMsg('系统设置已保存'); setTimeout(() => setSavedMsg(''), 2000); }
  };
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">系统设置与操作审计日志</h2>
        <button type="button" onClick={saveAll} className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#F52F4F] px-3 text-xs font-semibold text-white">
          <Save className="h-3.5 w-3.5" /> 保存设置
        </button>
      </div>
      {savedMsg && <p className="text-xs text-emerald-600">{savedMsg}</p>}
      <div className="admin-card divide-y divide-[var(--adm-border)] rounded-xl">
        {settings.map((s, idx) => (
          <div key={s.setting_key} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
            <div className="min-w-[200px]">
              <p className="font-semibold">{s.setting_key}</p>
              <p className="text-[var(--adm-muted)]">{s.description}</p>
            </div>
            <input
              value={s.setting_value}
              onChange={e => setSettings(prev => prev.map((it, i) => i === idx ? { ...it, setting_value: e.target.value } : it))}
              className="h-8 w-64 rounded border border-[var(--adm-border)] bg-transparent px-2.5 text-xs"
            />
          </div>
        ))}
      </div>
      <div className="admin-card rounded-xl p-4">
        <h3 className="mb-2 text-sm font-semibold">最近管理员操作审计</h3>
        <div className="divide-y divide-[var(--adm-border)] text-xs">
          {audits.length === 0 ? <p className="py-4 text-center text-[var(--adm-muted)]">暂无审计记录</p> : audits.slice(0, 20).map(a => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span><strong>{a.actor_name}</strong> · {a.action} · <span className="text-[var(--adm-muted)]">{a.after_summary || a.target_type}</span></span>
              <span className="tabular-nums text-[var(--adm-muted)]">{String(a.created_at || '').slice(0, 19).replace('T', ' ')}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
