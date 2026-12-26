import { useEffect, useRef, useState } from 'react';
import {
  Bold,
  Check,
  Code,
  Columns3,
  Heading2,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  Maximize2,
  Minimize2,
  Plus,
  Quote,
  Save,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '../api';
import { renderMarkdownSafe } from '../markdown';

const SECTION_DEFS = [
  { key: 'official_policy', label: '一、官方政策', spec: false },
  { key: 'commercial_interest', label: '二、商业逐利', spec: false },
  { key: 'public_justice', label: '三、民生公正', spec: false },
  { key: 'rumor_inference', label: '四、小道推断（推测，尚未证实）', spec: true },
] as const;

export function EventsWorkbenchView() {
  const [events, setEvents] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [search, setSearch] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [creating, setCreating] = useState(false);

  // Workbench states
  const [centerMode, setCenterMode] = useState<'overview' | 'official_policy' | 'commercial_interest' | 'public_justice' | 'rumor_inference'>('overview');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [overviewMd, setOverviewMd] = useState('');
  const [lifecycleStatus, setLifecycleStatus] = useState('draft');
  const [truthStatus, setTruthStatus] = useState('持续发展中');
  const [sectionDrafts, setSectionDrafts] = useState<Record<string, { contentMd: string; evidenceGapNote: string }>>({});
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [leftWidth, setLeftWidth] = useState(280);
  const [rightWidth, setRightWidth] = useState(320);

  // Timeline quick add
  const [tlStage, setTlStage] = useState('');
  const [tlKind, setTlKind] = useState<'occurred' | 'published' | 'media_reported' | 'official_response' | 'unknown'>('published');
  const [tlTime, setTlTime] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const dragRef = useRef<'left' | 'right' | null>(null);
  const editorPanelRef = useRef<HTMLDivElement>(null);
  const mdTextareaRef = useRef<HTMLTextAreaElement>(null);

  const focusMarkdownEditor = () => {
    requestAnimationFrame(() => {
      editorPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      mdTextareaRef.current?.focus();
    });
  };

  const loadList = async () => {
    const res = await apiFetch<{ items: any[] }>(`/api/v1/admin/events`);
    if (res.success && res.data) {
      setEvents(res.data.items || []);
    }
  };

  const loadDetail = async (id: number) => {
    const res = await apiFetch<any>(`/api/v1/events/${id}`);
    if (res.success && res.data) {
      setDetail(res.data);
      const evt = res.data.event;
      setTitle(evt.title || '');
      setSummary(evt.summary || '');
      setOverviewMd(evt.overview_md || '');
      setLifecycleStatus(evt.lifecycle_status || 'draft');
      setTruthStatus(evt.truth_status || '持续发展中');
      const drafts: Record<string, { contentMd: string; evidenceGapNote: string }> = {};
      for (const s of res.data.sections || []) {
        drafts[s.module_type] = {
          contentMd: s.content_md || '',
          evidenceGapNote: s.evidence_gap_note || '',
        };
      }
      setSectionDrafts(drafts);
      setSaveState('idle');
    }
  };

  useEffect(() => {
    loadList();
  }, []);

  useEffect(() => {
    if (selectedId) loadDetail(selectedId);
  }, [selectedId]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (dragRef.current === 'left') {
        setLeftWidth(Math.min(420, Math.max(200, e.clientX - 240)));
      } else if (dragRef.current === 'right') {
        setRightWidth(Math.min(460, Math.max(240, window.innerWidth - e.clientX - 24)));
      }
    };
    const onUp = () => { dragRef.current = null; };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  const handleCreate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setFeedback(null);
    const titleToUse = newTitle.trim() || `未命名事件 ${new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`;
    if (titleToUse.length < 2) {
      setFeedback({ ok: false, text: '事件标题至少需要 2 个字符。' });
      return;
    }
    setCreating(true);
    const res = await apiFetch<any>('/api/v1/events', {
      method: 'POST',
      body: JSON.stringify({
        title: titleToUse,
        summary: '待补充事件摘要',
        lifecycleStatus: 'draft',
        truthStatus: '持续发展中',
      }),
    });
    setCreating(false);
    const createdId = Number(res.data?.id || res.data?.event?.id || 0);
    if (res.success && createdId > 0) {
      setNewTitle('');
      setCenterMode('overview');
      await loadList();
      setSelectedId(createdId);
      setFeedback({ ok: true, text: '已新建事件并打开在线 Markdown 编辑器。' });
      focusMarkdownEditor();
    } else {
      setFeedback({ ok: false, text: res.error?.message || '新建事件失败，请检查登录状态或权限。' });
    }
  };

  const insertMarkdown = (prefix: string, suffix = '', placeholder = '') => {
    const el = mdTextareaRef.current;
    const current = centerMode === 'overview' ? overviewMd : (sectionDrafts[centerMode]?.contentMd || '');
    const start = el?.selectionStart ?? current.length;
    const end = el?.selectionEnd ?? start;
    const selected = current.slice(start, end) || placeholder;
    const next = current.slice(0, start) + prefix + selected + suffix + current.slice(end);
    if (centerMode === 'overview') {
      setOverviewMd(next);
    } else {
      setSectionDrafts(prev => ({
        ...prev,
        [centerMode]: {
          contentMd: next,
          evidenceGapNote: prev[centerMode]?.evidenceGapNote || '',
        },
      }));
    }
    requestAnimationFrame(() => {
      el?.focus();
      const cursor = start + prefix.length + selected.length;
      el?.setSelectionRange(cursor, cursor);
    });
  };

  const handleSave = async () => {
    if (!selectedId) return;
    setSaveState('saving');
    setFeedback(null);
    let res;
    if (centerMode === 'overview') {
      res = await apiFetch(`/api/v1/events/${selectedId}`, {
        method: 'PATCH',
        body: JSON.stringify({ title, summary, overviewMd, lifecycleStatus, truthStatus }),
      });
      if (res.success) await loadList();
    } else {
      const draft = sectionDrafts[centerMode] || { contentMd: '', evidenceGapNote: '' };
      res = await apiFetch(`/api/v1/analysis/events/${selectedId}/sections/${centerMode}`, {
        method: 'PUT',
        body: JSON.stringify({
          contentMd: draft.contentMd,
          evidenceGapNote: draft.evidenceGapNote,
        }),
      });
    }
    if (res.success) {
      setSaveState('saved');
      setFeedback({ ok: true, text: '内容已保存。' });
      setTimeout(() => setSaveState('idle'), 1800);
      await loadDetail(selectedId);
    } else {
      setSaveState('idle');
      setFeedback({ ok: false, text: res.error?.message || '保存失败，请检查权限或登录状态。' });
    }
  };

  const handleDelete = async (id: number) => {
    await apiFetch(`/api/v1/events/${id}`, { method: 'DELETE' });
    if (selectedId === id) {
      setSelectedId(null);
      setDetail(null);
    }
    loadList();
  };

  const handleAddTimeline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !tlStage.trim()) return;
    await apiFetch(`/api/v1/events/${selectedId}/timeline`, {
      method: 'POST',
      body: JSON.stringify({
        stageLabel: tlStage.trim(),
        timeKind: tlKind,
        occurredAt: tlKind === 'occurred' ? tlTime || null : null,
        publicPublishedAt: tlKind !== 'occurred' ? tlTime || null : null,
        credibility: 'pending',
      }),
    });
    setTlStage('');
    setTlTime('');
    loadDetail(selectedId);
  };

  const filteredEvents = events.filter(e =>
    !search.trim() || String(e.title).toLowerCase().includes(search.toLowerCase())
  );

  const previewHtml = renderMarkdownSafe(
    centerMode === 'overview' ? overviewMd : sectionDrafts[centerMode]?.contentMd || ''
  );

  return (
    <div className={fullscreen ? 'fixed inset-0 z-50 bg-[var(--adm-bg)] p-3 flex flex-col' : 'space-y-4'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold">事件管理与三栏工作台</h2>
          <p className="text-xs text-[var(--adm-muted)]">
            左侧资料与时间轴 · 中间 Markdown 与三+一分析编辑 · 右侧安全实时预览与状态
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setLeftCollapsed(v => !v)}
            className="admin-card inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs"
          >
            <Columns3 className="h-3.5 w-3.5" /> {leftCollapsed ? '展开左栏' : '收起左栏'}
          </button>
          <button
            type="button"
            onClick={() => setRightCollapsed(v => !v)}
            className="admin-card inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs"
          >
            <Columns3 className="h-3.5 w-3.5" /> {rightCollapsed ? '展开预览' : '收起预览'}
          </button>
          <button
            type="button"
            onClick={() => setFullscreen(v => !v)}
            className="admin-card inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs"
          >
            {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            <span>{fullscreen ? '退出全屏' : '全屏编辑'}</span>
          </button>
          {selectedId && (
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#F52F4F] px-3 text-xs font-semibold text-white hover:bg-[#DE2342]"
            >
              {saveState === 'saved' ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
              <span>{saveState === 'saving' ? '保存中…' : saveState === 'saved' ? '已保存' : '保存更改'}</span>
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <p className={`rounded-lg px-3 py-2 text-xs ${feedback.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
          {feedback.text}
        </p>
      )}

      {/* 三栏容器 */}
      <div className={`flex flex-col lg:flex-row gap-0 admin-card rounded-xl overflow-hidden ${fullscreen ? 'flex-1 min-h-0' : 'min-h-[600px]'}`}>
        {/* 左栏：事件列表 + 资料 + 时间轴 */}
        {!leftCollapsed && (
          <div
            className="flex flex-col border-b lg:border-b-0 lg:border-r border-[var(--adm-border)] shrink-0 overflow-y-auto p-3 space-y-3"
            style={{ width: typeof window !== 'undefined' && window.innerWidth >= 1024 ? leftWidth : '100%' }}
          >
            <form onSubmit={handleCreate} className="flex gap-1.5">
              <input
                type="text"
                value={newTitle}
                onChange={e => setNewTitle(e.target.value)}
                placeholder="新建事件标题…"
                className="h-8 flex-1 rounded-lg border border-[var(--adm-border)] bg-transparent px-2.5 text-xs"
              />
              <button
                type="submit"
                disabled={creating}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F52F4F] text-white disabled:opacity-60"
                aria-label="创建事件并打开 Markdown 编辑器"
                title="创建事件并打开 Markdown 编辑器"
              >
                <Plus className="h-4 w-4" />
              </button>
            </form>

            <input
              type="search"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="筛选事件…"
              className="h-8 w-full rounded-lg border border-[var(--adm-border)] bg-transparent px-2.5 text-xs"
            />

            <div className="space-y-1">
              {filteredEvents.length === 0 ? (
                <p className="py-4 text-center text-xs text-[var(--adm-muted)]">暂无事件，先新建一条吧</p>
              ) : (
                filteredEvents.map(e => (
                  <div
                    key={e.id}
                    className={`flex items-start justify-between gap-1 rounded-lg px-2.5 py-2 text-xs cursor-pointer ${
                      selectedId === e.id ? 'bg-[#FFF1F3] text-[#F52F4F]' : 'hover:bg-black/5'
                    }`}
                    onClick={() => setSelectedId(e.id)}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{e.title}</p>
                      <p className="text-[11px] opacity-75">{e.lifecycle_status} · {e.truth_status}</p>
                    </div>
                    <button
                      type="button"
                      onClick={ev => { ev.stopPropagation(); handleDelete(e.id); }}
                      className="opacity-60 hover:opacity-100"
                      aria-label="软删除"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {selectedId && detail && (
              <div className="border-t border-[var(--adm-border)] pt-3 space-y-2">
                <p className="text-xs font-semibold">时间轴节点（{detail.timeline?.length || 0}）</p>
                <div className="space-y-1.5 text-[11px]">
                  {(detail.timeline || []).map((n: any) => (
                    <div key={n.id} className="rounded border border-[var(--adm-border)] p-1.5">
                      <p className="font-medium">{n.stage_label}</p>
                      <p className="text-[var(--adm-muted)]">{n.time_kind} · {n.occurred_at || n.public_published_at || '待核实'}</p>
                    </div>
                  ))}
                </div>
                <form onSubmit={handleAddTimeline} className="space-y-1.5 pt-1">
                  <input
                    type="text"
                    value={tlStage}
                    onChange={e => setTlStage(e.target.value)}
                    placeholder="新增节点阶段…"
                    className="h-7 w-full rounded border border-[var(--adm-border)] bg-transparent px-2 text-[11px]"
                  />
                  <div className="flex gap-1">
                    <select value={tlKind} onChange={e => setTlKind(e.target.value as any)} className="h-7 flex-1 rounded border border-[var(--adm-border)] bg-transparent px-1 text-[11px]">
                      <option value="occurred">实际发生</option>
                      <option value="published">公开发布</option>
                      <option value="media_reported">媒体报道</option>
                      <option value="official_response">官方回应</option>
                      <option value="unknown">时间待核实</option>
                    </select>
                    <input
                      type="text"
                      value={tlTime}
                      onChange={e => setTlTime(e.target.value)}
                      placeholder="YYYY-MM-DD"
                      className="h-7 w-24 rounded border border-[var(--adm-border)] bg-transparent px-1.5 text-[11px]"
                    />
                  </div>
                  <button type="submit" className="h-7 w-full rounded bg-[#303030] text-[11px] text-white">
                    + 添加时间节点
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {/* 左栏拖动条 */}
        {!leftCollapsed && (
          <div
            className="hidden lg:block w-1 cursor-col-resize hover:bg-[#F52F4F]/40"
            onMouseDown={() => { dragRef.current = 'left'; }}
          />
        )}

        {/* 中栏：Markdown 与 三+一分析独立编辑器 */}
        <div ref={editorPanelRef} className="flex-1 min-w-0 flex flex-col p-4 space-y-3 overflow-y-auto">
          {!selectedId ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 py-12 text-center text-sm text-[var(--adm-muted)]">
              <p>请在左侧选择一条事件，或点击下方按钮新建并进入在线 Markdown 编辑器</p>
              <button
                type="button"
                onClick={() => handleCreate()}
                disabled={creating}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#F52F4F] px-4 text-xs font-semibold text-white hover:bg-[#DE2342] disabled:opacity-60"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{creating ? '创建中…' : '新建事件并开始 Markdown 编辑'}</span>
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-1.5 border-b border-[var(--adm-border)] pb-2.5">
                <button
                  type="button"
                  onClick={() => setCenterMode('overview')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                    centerMode === 'overview' ? 'bg-[#303030] text-white' : 'border border-[var(--adm-border)]'
                  }`}
                >
                  事件概况 (Markdown)
                </button>
                {SECTION_DEFS.map(sec => (
                  <button
                    key={sec.key}
                    type="button"
                    onClick={() => setCenterMode(sec.key)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                      centerMode === sec.key
                        ? sec.spec
                          ? 'bg-slate-600 text-white'
                          : 'bg-[#F52F4F] text-white'
                        : 'border border-[var(--adm-border)]'
                    }`}
                  >
                    {sec.label}
                  </button>
                ))}
              </div>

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
                <button type="button" onClick={() => insertMarkdown('[', '](https://)', '链接文字')} className="inline-flex h-8 w-8 items-center justify-center rounded border border-[var(--adm-border)] hover:bg-black/5" aria-label="链接">
                  <Link2 className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => insertMarkdown('![', '](https://)', '图片说明')} className="inline-flex h-8 w-8 items-center justify-center rounded border border-[var(--adm-border)] hover:bg-black/5" aria-label="图片">
                  <ImageIcon className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => insertMarkdown('\n```\n', '\n```\n', '代码内容')} className="inline-flex h-8 w-8 items-center justify-center rounded border border-[var(--adm-border)] hover:bg-black/5" aria-label="代码块">
                  <Code className="h-3.5 w-3.5" />
                </button>
              </div>

              {centerMode === 'overview' ? (
                <div className="space-y-3 flex-1 flex flex-col">
                  <input
                    type="text"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    placeholder="事件标题"
                    className="h-10 w-full rounded-lg border border-[var(--adm-border)] bg-transparent px-3 text-base font-semibold"
                  />
                  <input
                    type="text"
                    value={summary}
                    onChange={e => setSummary(e.target.value)}
                    placeholder="一句话摘要"
                    className="h-9 w-full rounded-lg border border-[var(--adm-border)] bg-transparent px-3 text-xs"
                  />
                  <textarea
                    ref={mdTextareaRef}
                    value={overviewMd}
                    onChange={e => setOverviewMd(e.target.value)}
                    placeholder="使用 Markdown 编写事件经过、已知事实与争议点…"
                    className="flex-1 min-h-[280px] w-full rounded-lg border border-[var(--adm-border)] bg-transparent p-3 font-mono text-xs leading-relaxed"
                  />
                </div>
              ) : (
                <div className="space-y-3 flex-1 flex flex-col">
                  {centerMode === 'rumor_inference' && (
                    <div className="rounded-lg border border-dashed border-slate-400 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                      ⚠️ 此模块强制标记为「推测，尚未证实」，严禁与已核实事实混写。
                    </div>
                  )}
                  <textarea
                    ref={mdTextareaRef}
                    value={sectionDrafts[centerMode]?.contentMd || ''}
                    onChange={e =>
                      setSectionDrafts(prev => ({
                        ...prev,
                        [centerMode]: {
                          contentMd: e.target.value,
                          evidenceGapNote: prev[centerMode]?.evidenceGapNote || '',
                        },
                      }))
                    }
                    placeholder={`编写「${SECTION_DEFS.find(s => s.key === centerMode)?.label}」独立分析内容…`}
                    className="flex-1 min-h-[220px] w-full rounded-lg border border-[var(--adm-border)] bg-transparent p-3 font-mono text-xs leading-relaxed"
                  />
                  <input
                    type="text"
                    value={sectionDrafts[centerMode]?.evidenceGapNote || ''}
                    onChange={e =>
                      setSectionDrafts(prev => ({
                        ...prev,
                        [centerMode]: {
                          contentMd: prev[centerMode]?.contentMd || '',
                          evidenceGapNote: e.target.value,
                        },
                      }))
                    }
                    placeholder="证据缺口说明 / 待核实点（选填）"
                    className="h-9 w-full rounded-lg border border-[var(--adm-border)] bg-transparent px-3 text-xs"
                  />
                </div>
              )}
            </>
          )}
        </div>

        {/* 右栏拖动条 */}
        {!rightCollapsed && (
          <div
            className="hidden lg:block w-1 cursor-col-resize hover:bg-[#F52F4F]/40"
            onMouseDown={() => { dragRef.current = 'right'; }}
          />
        )}

        {/* 右栏：实时安全预览 + 发布状态 + 历史版本 */}
        {!rightCollapsed && (
          <div
            className="border-t lg:border-t-0 lg:border-l border-[var(--adm-border)] shrink-0 overflow-y-auto p-3.5 space-y-4"
            style={{ width: typeof window !== 'undefined' && window.innerWidth >= 1024 ? rightWidth : '100%' }}
          >
            {selectedId && (
              <>
                <div className="space-y-2">
                  <p className="text-xs font-semibold">审核与发布状态</p>
                  <select
                    value={lifecycleStatus}
                    onChange={e => setLifecycleStatus(e.target.value)}
                    className="h-8 w-full rounded-lg border border-[var(--adm-border)] bg-transparent px-2 text-xs"
                  >
                    <option value="draft">草稿 (draft)</option>
                    <option value="pending_review">待审核 (pending_review)</option>
                    <option value="tracking">跟踪中 (tracking)</option>
                    <option value="verified">已核实 (verified)</option>
                    <option value="published">已发布 (published)</option>
                    <option value="unpublished">已下架 (unpublished)</option>
                    <option value="archived">已归档 (archived)</option>
                  </select>
                  <select
                    value={truthStatus}
                    onChange={e => setTruthStatus(e.target.value)}
                    className="h-8 w-full rounded-lg border border-[var(--adm-border)] bg-transparent px-2 text-xs"
                  >
                    <option value="持续发展中">持续发展中</option>
                    <option value="已有官方回应">已有官方回应</option>
                    <option value="多方说法不一致">多方说法不一致</option>
                    <option value="部分信息已核实">部分信息已核实</option>
                    <option value="暂无可靠证据">暂无可靠证据</option>
                    <option value="事件已基本明朗">事件已基本明朗</option>
                  </select>
                </div>

                <div>
                  <p className="mb-1.5 text-xs font-semibold">实时安全预览</p>
                  <div
                    className="rounded-lg border border-[var(--adm-border)] p-3 text-xs leading-relaxed min-h-[120px]"
                    dangerouslySetInnerHTML={{ __html: previewHtml || '<span style="color:#888">暂无内容预览</span>' }}
                  />
                </div>

                <div>
                  <p className="mb-1.5 text-xs font-semibold">历史版本（{detail?.versions?.length || 0}）</p>
                  <div className="space-y-1 text-[11px] text-[var(--adm-muted)]">
                    {(detail?.versions || []).slice(0, 6).map((v: any) => (
                      <div key={v.id} className="rounded border border-[var(--adm-border)] px-2 py-1.5">
                        <span className="font-semibold text-[var(--adm-ink)]">v{v.version_no}</span> · {v.lifecycle_status} · {v.change_note}
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
