import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bold,
  Code,
  ExternalLink,
  Eye,
  Heading2,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  Pencil,
  Play,
  Plus,
  Quote,
  RefreshCw,
  Save,
  Trash2,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '../api';
import { renderMarkdownSafe } from '../markdown';

const CONTENT_TYPE_LABELS: Record<string, string> = {
  article: '文章',
  image: '图片',
  video: '视频',
  joke: '段子',
  tip: '爆料',
  submission: '用户提交',
};

const REVIEW_STATUS_LABELS: Record<string, string> = {
  pending: '待审核',
  approved: '已通过',
  hidden: '已隐藏',
  rejected: '已驳回',
};

const EVIDENCE_STATUS_LABELS: Record<string, string> = {
  pending: '待核实',
  verified: '已核实',
  disputed: '存疑争议',
  rejected: '已驳回',
  unavailable: '不可用',
};

interface ContentDraft {
  id: number | null;
  title: string;
  contentType: string;
  summary: string;
  externalUrl: string;
  reviewStatus: string;
  bodyMd: string;
}

const EMPTY_DRAFT: ContentDraft = {
  id: null,
  title: '',
  contentType: 'article',
  summary: '',
  externalUrl: '',
  reviewStatus: 'pending',
  bodyMd: '',
};

export function ContentsView() {
  const [items, setItems] = useState<any[]>([]);
  const [filterType, setFilterType] = useState('');
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<ContentDraft | null>(null);
  const [viewMode, setViewMode] = useState<'edit' | 'preview'>('edit');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const load = async () => {
    const query = filterType ? `?type=${encodeURIComponent(filterType)}` : '';
    const res = await apiFetch<{ items: any[] }>(`/api/v1/contents${query}`);
    if (res.success && res.data) {
      setItems(res.data.items || []);
    } else if (res.error) {
      setFeedback({ ok: false, text: res.error.message });
    }
  };

  useEffect(() => {
    load();
  }, [filterType]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      it =>
        String(it.title || '').toLowerCase().includes(q) ||
        String(it.summary || '').toLowerCase().includes(q)
    );
  }, [items, search]);

  const openEditor = async (item?: any) => {
    setFeedback(null);
    setViewMode('edit');
    setConfirmDeleteId(null);
    if (!item) {
      setDraft({ ...EMPTY_DRAFT });
      return;
    }
    const res = await apiFetch<any>(`/api/v1/contents/${item.id}`);
    const row = res.success && res.data ? res.data : item;
    setDraft({
      id: Number(row.id),
      title: row.title || '',
      contentType: row.content_type || 'article',
      summary: row.summary || '',
      externalUrl: row.external_url || '',
      reviewStatus: row.review_status || 'pending',
      bodyMd: row.body_md || '',
    });
  };

  const insertMarkdown = (prefix: string, suffix = '', placeholder = '') => {
    if (!draft) return;
    const el = textareaRef.current;
    if (!el) {
      setDraft({ ...draft, bodyMd: `${draft.bodyMd}${prefix}${placeholder}${suffix}` });
      return;
    }
    const start = el.selectionStart ?? draft.bodyMd.length;
    const end = el.selectionEnd ?? start;
    const selected = draft.bodyMd.slice(start, end) || placeholder;
    const next = draft.bodyMd.slice(0, start) + prefix + selected + suffix + draft.bodyMd.slice(end);
    setDraft({ ...draft, bodyMd: next });
    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + prefix.length + selected.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const saveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    if (!draft.title.trim()) {
      setFeedback({ ok: false, text: '请先填写标题。' });
      return;
    }
    setSaving(true);
    setFeedback(null);
    const payload = {
      title: draft.title.trim(),
      contentType: draft.contentType,
      summary: draft.summary.trim(),
      externalUrl: draft.externalUrl.trim(),
      reviewStatus: draft.reviewStatus,
      bodyMd: draft.bodyMd,
    };
    const res = draft.id
      ? await apiFetch<any>(`/api/v1/contents/${draft.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
      : await apiFetch<any>('/api/v1/contents', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
    setSaving(false);
    if (res.success && res.data) {
      setDraft({
        id: Number(res.data.id),
        title: res.data.title || '',
        contentType: res.data.content_type || 'article',
        summary: res.data.summary || '',
        externalUrl: res.data.external_url || '',
        reviewStatus: res.data.review_status || 'pending',
        bodyMd: res.data.body_md || '',
      });
      setFeedback({ ok: true, text: draft.id ? '文章已保存更新。' : '文章已创建并保存。' });
      load();
    } else {
      setFeedback({ ok: false, text: res.error?.message || '保存失败，请检查权限或字段格式。' });
    }
  };

  const removeItem = async (id: number) => {
    const res = await apiFetch(`/api/v1/contents/${id}`, { method: 'DELETE' });
    if (res.success) {
      setConfirmDeleteId(null);
      if (draft?.id === id) setDraft(null);
      setFeedback({ ok: true, text: '已删除该内容记录。' });
      load();
    } else {
      setFeedback({ ok: false, text: res.error?.message || '删除失败。' });
    }
  };

  const previewHtml = useMemo(() => renderMarkdownSafe(draft?.bodyMd || ''), [draft?.bodyMd]);

  if (draft) {
    return (
      <form onSubmit={saveDraft} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => { setDraft(null); setFeedback(null); }}
            className="admin-card inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>返回列表</span>
          </button>

          <div className="flex items-center gap-2">
            {draft.id && (
              confirmDeleteId === draft.id ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => removeItem(draft.id!)}
                    className="h-9 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white"
                  >
                    确认删除
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="admin-card h-9 rounded-lg px-2.5 text-xs"
                  >
                    取消
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(draft.id)}
                  className="admin-card inline-flex h-9 items-center gap-1 rounded-lg px-3 text-xs text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">删除</span>
                </button>
              )
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#F52F4F] px-4 text-xs font-semibold text-white disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? '保存中…' : '保存文章'}</span>
            </button>
          </div>
        </div>

        {feedback && (
          <p className={`rounded-lg px-3 py-2 text-xs ${feedback.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
            {feedback.text}
          </p>
        )}

        <div className="admin-card space-y-3 rounded-xl p-3.5 sm:p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-[var(--adm-muted)]">文章标题</label>
              <input
                value={draft.title}
                onChange={e => setDraft({ ...draft, title: e.target.value })}
                placeholder="输入文章标题…"
                required
                className="h-10 w-full rounded-lg border border-[var(--adm-border)] bg-transparent px-3 text-sm sm:h-9 sm:text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[var(--adm-muted)]">内容类型</label>
              <select
                value={draft.contentType}
                onChange={e => setDraft({ ...draft, contentType: e.target.value })}
                className="h-10 w-full rounded-lg border border-[var(--adm-border)] bg-transparent px-2.5 text-sm sm:h-9 sm:text-xs"
              >
                {Object.entries(CONTENT_TYPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[var(--adm-muted)]">审核状态</label>
              <select
                value={draft.reviewStatus}
                onChange={e => setDraft({ ...draft, reviewStatus: e.target.value })}
                className="h-10 w-full rounded-lg border border-[var(--adm-border)] bg-transparent px-2.5 text-sm sm:h-9 sm:text-xs"
              >
                {Object.entries(REVIEW_STATUS_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[var(--adm-muted)]">摘要</label>
              <input
                value={draft.summary}
                onChange={e => setDraft({ ...draft, summary: e.target.value })}
                placeholder="一句话概括内容要点…"
                className="h-10 w-full rounded-lg border border-[var(--adm-border)] bg-transparent px-3 text-xs sm:h-9"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[var(--adm-muted)]">原文 / 外部链接（选填）</label>
              <input
                type="url"
                value={draft.externalUrl}
                onChange={e => setDraft({ ...draft, externalUrl: e.target.value })}
                placeholder="https://..."
                className="h-10 w-full rounded-lg border border-[var(--adm-border)] bg-transparent px-3 text-xs sm:h-9"
              />
            </div>
          </div>
        </div>

        {/* Markdown 编辑器 + 实时预览（手机切换 / 桌面分栏） */}
        <div className="admin-card overflow-hidden rounded-xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--adm-border)] px-3 py-2">
            <div className="flex flex-wrap items-center gap-1">
              <button type="button" onClick={() => insertMarkdown('\n## ', '', '小标题')} className="inline-flex h-8 w-8 items-center justify-center rounded border border-[var(--adm-border)] hover:bg-black/5" aria-label="二级标题">
                <Heading2 className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => insertMarkdown('**', '**', '加粗文字')} className="inline-flex h-8 w-8 items-center justify-center rounded border border-[var(--adm-border)] hover:bg-black/5" aria-label="加粗">
                <Bold className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => insertMarkdown('*', '*', '斜体文字')} className="inline-flex h-8 w-8 items-center justify-center rounded border border-[var(--adm-border)] hover:bg-black/5" aria-label="斜体">
                <Italic className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => insertMarkdown('\n> ', '', '引用内容')} className="inline-flex h-8 w-8 items-center justify-center rounded border border-[var(--adm-border)] hover:bg-black/5" aria-label="引用">
                <Quote className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => insertMarkdown('\n- ', '', '列表项')} className="inline-flex h-8 w-8 items-center justify-center rounded border border-[var(--adm-border)] hover:bg-black/5" aria-label="列表">
                <List className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => insertMarkdown('[', '](https://)', '链接文字')} className="inline-flex h-8 w-8 items-center justify-center rounded border border-[var(--adm-border)] hover:bg-black/5" aria-label="插入链接">
                <Link2 className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => insertMarkdown('![', '](https://)', '图片说明')} className="inline-flex h-8 w-8 items-center justify-center rounded border border-[var(--adm-border)] hover:bg-black/5" aria-label="插入图片">
                <ImageIcon className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => insertMarkdown('\n```\n', '\n```\n', '代码内容')} className="inline-flex h-8 w-8 items-center justify-center rounded border border-[var(--adm-border)] hover:bg-black/5" aria-label="代码块">
                <Code className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-[var(--adm-border)] p-0.5 text-xs lg:hidden">
              <button
                type="button"
                onClick={() => setViewMode('edit')}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 ${viewMode === 'edit' ? 'bg-[#EFEFEF] font-semibold text-[#303030]' : 'text-[var(--adm-muted)]'}`}
              >
                <Pencil className="h-3 w-3" /> 编辑
              </button>
              <button
                type="button"
                onClick={() => setViewMode('preview')}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 ${viewMode === 'preview' ? 'bg-[#EFEFEF] font-semibold text-[#303030]' : 'text-[var(--adm-muted)]'}`}
              >
                <Eye className="h-3 w-3" /> 预览
              </button>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 lg:divide-x lg:divide-[var(--adm-border)]">
            <div className={`${viewMode === 'preview' ? 'hidden lg:block' : 'block'}`}>
              <textarea
                ref={textareaRef}
                value={draft.bodyMd}
                onChange={e => setDraft({ ...draft, bodyMd: e.target.value })}
                placeholder="在此编写 Markdown 正文，支持标题、列表、引用、链接、图片与代码块…"
                className="min-h-[340px] w-full resize-y bg-transparent p-3.5 font-mono text-[13px] leading-relaxed focus:outline-none sm:min-h-[420px]"
              />
            </div>
            <div className={`${viewMode === 'edit' ? 'hidden lg:block' : 'block'} min-h-[340px] p-3.5 text-xs sm:min-h-[420px]`}>
              <p className="mb-2 text-[11px] font-medium text-[var(--adm-muted)]">实时预览</p>
              <div
                className="prose max-w-none text-[13px] leading-relaxed"
                dangerouslySetInnerHTML={{ __html: previewHtml }}
              />
            </div>
          </div>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold sm:text-xl">内容与文章管理</h2>
          <p className="text-xs text-[var(--adm-muted)]">支持在线编写 Markdown 正文、实时预览与审核状态管理</p>
        </div>
        <button
          type="button"
          onClick={() => openEditor()}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#F52F4F] px-3.5 text-xs font-semibold text-white"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>新建文章</span>
        </button>
      </div>

      {feedback && (
        <p className={`rounded-lg px-3 py-2 text-xs ${feedback.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
          {feedback.text}
        </p>
      )}

      <div className="admin-card flex flex-col gap-2 rounded-xl p-3 sm:flex-row sm:items-center">
        <input
          type="search"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="搜索标题或摘要…"
          className="h-10 w-full min-w-0 flex-1 rounded-lg border border-[var(--adm-border)] bg-transparent px-3 text-xs sm:h-9"
        />
        <select
          value={filterType}
          onChange={e => setFilterType(e.target.value)}
          className="h-10 w-full rounded-lg border border-[var(--adm-border)] bg-transparent px-2.5 text-xs sm:h-9 sm:w-36"
        >
          <option value="">全部类型</option>
          {Object.entries(CONTENT_TYPE_LABELS).map(([k, label]) => (
            <option key={k} value={k}>{label}</option>
          ))}
        </select>
      </div>

      <div className="admin-card divide-y divide-[var(--adm-border)] rounded-xl">
        {filteredItems.length === 0 ? (
          <p className="py-10 text-center text-xs text-[var(--adm-muted)]">
            暂无内容记录，点击右上角「新建文章」即可在线编写 Markdown。
          </p>
        ) : (
          filteredItems.map(it => (
            <div key={it.id} className="flex flex-col gap-2 p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                    {CONTENT_TYPE_LABELS[it.content_type] || it.content_type}
                  </span>
                  <span className="shrink-0 rounded bg-[#F5F5F5] px-1.5 py-0.5 text-[10px] text-[#555555]">
                    {REVIEW_STATUS_LABELS[it.review_status] || it.review_status}
                  </span>
                  <strong className="break-words text-[13px] font-semibold">{it.title}</strong>
                </div>
                {it.summary && (
                  <p className="mt-1 line-clamp-2 text-[11.5px] text-[var(--adm-muted)]">{it.summary}</p>
                )}
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center">
                <button
                  type="button"
                  onClick={() => openEditor(it)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--adm-border)] px-3 text-xs font-medium hover:bg-black/5"
                >
                  <Pencil className="h-3 w-3" /> 编辑
                </button>
                {confirmDeleteId === it.id ? (
                  <>
                    <button
                      type="button"
                      onClick={() => removeItem(it.id)}
                      className="h-8 rounded-lg bg-red-600 px-2.5 text-[11px] font-medium text-white"
                    >
                      确认
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="h-8 rounded-lg border border-[var(--adm-border)] px-2.5 text-[11px]"
                    >
                      取消
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(it.id)}
                    className="inline-flex h-8 items-center justify-center rounded-lg border border-[var(--adm-border)] px-2.5 text-[var(--adm-muted)] hover:text-red-600"
                    aria-label="删除内容"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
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
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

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
    setFeedback(null);
    const res = await apiFetch('/api/v1/sources', {
      method: 'POST',
      body: JSON.stringify({ name: sName.trim(), url: sUrl.trim(), sourceType: 'media' }),
    });
    if (res.success) {
      setSName('');
      setSUrl('');
      setFeedback({ ok: true, text: '已添加信息来源。' });
      load();
    } else {
      setFeedback({ ok: false, text: res.error?.message || '添加来源失败。' });
    }
  };

  const addEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eTitle.trim()) return;
    setFeedback(null);
    const res = await apiFetch('/api/v1/evidence', {
      method: 'POST',
      body: JSON.stringify({ title: eTitle.trim(), evidenceType: 'document', status: 'pending' }),
    });
    if (res.success) {
      setETitle('');
      setFeedback({ ok: true, text: '已新增证据条目。' });
      load();
    } else {
      setFeedback({ ok: false, text: res.error?.message || '新增证据失败。' });
    }
  };

  const updateEvidenceStatus = async (id: number, status: string) => {
    const res = await apiFetch(`/api/v1/evidence/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (res.success) {
      setFeedback({ ok: true, text: '已更新证据核实状态。' });
      load();
    } else {
      setFeedback({ ok: false, text: res.error?.message || '更新状态失败。' });
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold sm:text-xl">来源与证据管理</h2>
        <p className="text-xs text-[var(--adm-muted)]">转载来源自动归组，不重复计入独立信源数量</p>
      </div>

      {feedback && (
        <p className={`rounded-lg px-3 py-2 text-xs ${feedback.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
          {feedback.text}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {/* 信息来源卡片 */}
        <div className="admin-card min-w-0 space-y-3 rounded-xl p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <h3 className="text-sm font-semibold">信息来源（独立组：{indepCount}）</h3>
            <span className="text-[11px] text-[var(--adm-muted)]">转载不重复计为独立来源</span>
          </div>

          <form onSubmit={addSource} className="flex flex-col gap-2 sm:flex-row">
            <input
              value={sName}
              onChange={e => setSName(e.target.value)}
              placeholder="来源名称"
              className="h-10 w-full min-w-0 flex-1 rounded-lg border border-[var(--adm-border)] bg-transparent px-3 text-xs sm:h-9"
            />
            <input
              type="url"
              value={sUrl}
              onChange={e => setSUrl(e.target.value)}
              placeholder="https://来源链接（选填）"
              className="h-10 w-full min-w-0 flex-1 rounded-lg border border-[var(--adm-border)] bg-transparent px-3 text-xs sm:h-9"
            />
            <button
              type="submit"
              className="h-10 w-full shrink-0 rounded-lg bg-[#303030] px-4 text-xs font-medium text-white sm:h-9 sm:w-auto"
            >
              添加
            </button>
          </form>

          <div className="divide-y divide-[var(--adm-border)] text-xs">
            {sources.length === 0 ? (
              <p className="py-5 text-center text-[var(--adm-muted)]">暂无来源记录</p>
            ) : (
              sources.map(s => (
                <div key={s.id} className="flex flex-col gap-1.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <strong className="break-words">{s.name}</strong>
                      <span className="rounded bg-[#F5F5F5] px-1.5 py-0.5 text-[10px] text-[#555555]">
                        {s.is_independent ? '独立' : '转载'}
                      </span>
                    </div>
                    <p className="mt-0.5 break-all text-[11px] text-[var(--adm-muted)]">
                      归组：{s.independent_group || '-'}
                      {s.url ? ` · ${s.url}` : ''}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* 证据管理卡片 */}
        <div className="admin-card min-w-0 space-y-3 rounded-xl p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <h3 className="text-sm font-semibold">证据管理</h3>
            <span className="text-[11px] text-[var(--adm-muted)]">可直接在列表中调整核实状态</span>
          </div>

          <form onSubmit={addEvidence} className="flex flex-col gap-2 sm:flex-row">
            <input
              value={eTitle}
              onChange={e => setETitle(e.target.value)}
              placeholder="证据标题或材料摘要"
              className="h-10 w-full min-w-0 flex-1 rounded-lg border border-[var(--adm-border)] bg-transparent px-3 text-xs sm:h-9"
            />
            <button
              type="submit"
              className="h-10 w-full shrink-0 rounded-lg bg-[#F52F4F] px-4 text-xs font-medium text-white sm:h-9 sm:w-auto"
            >
              新增
            </button>
          </form>

          <div className="divide-y divide-[var(--adm-border)] text-xs">
            {evidence.length === 0 ? (
              <p className="py-5 text-center text-[var(--adm-muted)]">暂无证据记录</p>
            ) : (
              evidence.map(ev => (
                <div key={ev.id} className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <span className="min-w-0 flex-1 break-words font-medium">{ev.title}</span>
                  <select
                    value={ev.status || 'pending'}
                    onChange={e => updateEvidenceStatus(ev.id, e.target.value)}
                    className="h-9 w-full shrink-0 rounded-lg border border-[var(--adm-border)] bg-transparent px-2 text-xs sm:h-8 sm:w-28"
                    aria-label="调整证据状态"
                  >
                    {Object.entries(EVIDENCE_STATUS_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>{label}</option>
                    ))}
                  </select>
                </div>
              ))
            )}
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold sm:text-xl">AI 异步分析任务队列</h2>
        <button type="button" onClick={load} className="admin-card inline-flex h-8 items-center gap-1 rounded-lg px-3 text-xs">
          <RefreshCw className="h-3.5 w-3.5" /> 刷新
        </button>
      </div>
      <form onSubmit={submit} className="admin-card flex flex-col gap-2 rounded-xl p-3.5 sm:flex-row sm:p-4">
        <select value={inputMode} onChange={e => setInputMode(e.target.value as any)} className="h-10 w-full rounded-lg border border-[var(--adm-border)] bg-transparent px-2.5 text-xs sm:h-9 sm:w-24">
          <option value="url">链接</option><option value="text">文本</option>
        </select>
        <input value={inputRef} onChange={e => setInputRef(e.target.value)} placeholder="提交待异步分析的链接或文本…" className="h-10 w-full min-w-0 flex-1 rounded-lg border border-[var(--adm-border)] bg-transparent px-3 text-xs sm:h-9" />
        <button type="submit" className="h-10 w-full shrink-0 rounded-lg bg-[#F52F4F] px-4 text-xs font-semibold text-white sm:h-9 sm:w-auto">创建任务</button>
      </form>
      <div className="admin-card divide-y divide-[var(--adm-border)] rounded-xl text-xs">
        {jobs.length === 0 ? <p className="py-8 text-center text-[var(--adm-muted)]">队列暂无任务</p> : jobs.map(j => (
          <div key={j.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1">
              <p className="break-all font-medium">{j.input_ref}</p>
              <p className="mt-0.5 text-[11px] text-[var(--adm-muted)]">{j.status} · {j.progress}% · {j.error_message || j.current_stage}</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={async () => { await apiFetch(`/api/v1/analysis/jobs/${j.id}/retry`, { method: 'POST' }); load(); }} className="inline-flex h-8 items-center gap-1 rounded border border-[var(--adm-border)] px-2.5 text-[11px]">
                <Play className="h-3 w-3" /> 重试
              </button>
              <button type="button" onClick={async () => { await apiFetch(`/api/v1/analysis/jobs/${j.id}/cancel`, { method: 'POST' }); load(); }} className="inline-flex h-8 items-center gap-1 rounded border border-[var(--adm-border)] px-2.5 text-[11px]">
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
      <h2 className="text-lg font-bold sm:text-xl">用户与 RBAC 权限管理</h2>
      <div className="admin-card overflow-x-auto rounded-xl">
        <table className="w-full min-w-[420px] text-left text-xs">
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
                    className="h-8 rounded border border-[var(--adm-border)] bg-transparent px-1.5 text-xs"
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold sm:text-xl">API 监控与 OpenAPI 文档</h2>
        <a href="/api/v1/openapi.json" target="_blank" rel="noopener noreferrer" className="admin-card inline-flex h-8 items-center gap-1 rounded-lg px-3 text-xs text-[#F52F4F]">
          查看 OpenAPI 3.1 JSON <ExternalLink className="h-3 w-3" />
        </a>
      </div>
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 text-xs lg:grid-cols-5">
            {Object.entries(data.health || {}).map(([k, v]) => (
              <div key={k} className="admin-card min-w-0 rounded-xl p-3">
                <p className="truncate text-[var(--adm-muted)]">{k}</p>
                <p className="mt-1 font-semibold">{String(v)}</p>
              </div>
            ))}
          </div>
          <div className="admin-card overflow-x-auto rounded-xl">
            <table className="w-full min-w-[460px] text-left text-xs">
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold sm:text-xl">系统设置与操作审计日志</h2>
        <button type="button" onClick={saveAll} className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#F52F4F] px-3.5 text-xs font-semibold text-white">
          <Save className="h-3.5 w-3.5" /> 保存设置
        </button>
      </div>
      {savedMsg && <p className="text-xs text-emerald-600">{savedMsg}</p>}
      <div className="admin-card divide-y divide-[var(--adm-border)] rounded-xl">
        {settings.map((s, idx) => (
          <div key={s.setting_key} className="flex flex-col gap-2 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1">
              <p className="break-all font-semibold">{s.setting_key}</p>
              <p className="text-[var(--adm-muted)]">{s.description}</p>
            </div>
            <input
              value={s.setting_value}
              onChange={e => setSettings(prev => prev.map((it, i) => i === idx ? { ...it, setting_value: e.target.value } : it))}
              className="h-9 w-full rounded-lg border border-[var(--adm-border)] bg-transparent px-2.5 text-xs sm:h-8 sm:w-64"
            />
          </div>
        ))}
      </div>
      <div className="admin-card rounded-xl p-4">
        <h3 className="mb-2 text-sm font-semibold">最近管理员操作审计</h3>
        <div className="divide-y divide-[var(--adm-border)] text-xs">
          {audits.length === 0 ? <p className="py-4 text-center text-[var(--adm-muted)]">暂无审计记录</p> : audits.slice(0, 20).map(a => (
            <div key={a.id} className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:justify-between">
              <span className="break-words"><strong>{a.actor_name}</strong> · {a.action} · <span className="text-[var(--adm-muted)]">{a.after_summary || a.target_type}</span></span>
              <span className="shrink-0 tabular-nums text-[var(--adm-muted)]">{String(a.created_at || '').slice(0, 19).replace('T', ' ')}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
