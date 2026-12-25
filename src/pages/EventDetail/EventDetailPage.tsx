import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Bookmark,
  CheckCircle2,
  Clock,
  ExternalLink,
  HelpCircle,
  MessageCircle,
  Send,
  Share2,
  Users,
} from 'lucide-react';
import type { CommentItem, HotEvent } from '@/types/event';
import { getEventStatusMeta } from '@/services/verificationService';
import { getRelatedEvents } from '@/services/eventService';
import { EventTimeline } from '@/components/EventTimeline/EventTimeline';
import { AnalysisCard } from '@/components/AnalysisCard/AnalysisCard';
import { VerificationCard } from '@/components/VerificationCard/VerificationCard';
import { SourceList } from '@/components/SourceList/SourceList';
import { DetailSkeleton } from '@/components/LoadingState/LoadingState';

interface EventDetailPageProps {
  event: HotEvent | undefined;
  allEvents: HotEvent[];
  loading: boolean;
  followed: boolean;
  bookmarked: boolean;
  comments: CommentItem[];
  nickname: string;
  onBack: () => void;
  onOpenEvent: (id: string) => void;
  onToggleFollow: (id: string) => void;
  onToggleBookmark: (id: string) => void;
  onShare: (event: HotEvent) => void;
  onAddComment: (eventId: string, content: string) => void;
  onHydrate: (eventId: string) => void;
}

type DetailTab = 'overview' | 'timeline' | 'analysis' | 'verify' | 'views' | 'sources';

const TABS: Array<{ key: DetailTab; label: string }> = [
  { key: 'overview', label: '概况' },
  { key: 'timeline', label: '时间轴' },
  { key: 'analysis', label: '三+一分析' },
  { key: 'verify', label: '真假鉴别' },
  { key: 'views', label: '多方观点' },
  { key: 'sources', label: '动态与来源' },
];

export function EventDetailPage({
  event,
  allEvents,
  loading,
  followed,
  bookmarked,
  comments,
  nickname,
  onBack,
  onOpenEvent,
  onToggleFollow,
  onToggleBookmark,
  onShare,
  onAddComment,
  onHydrate,
}: EventDetailPageProps) {
  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [commentText, setCommentText] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setActiveTab('overview');
    setImgFailed(false);
    if (event?.analysisId) {
      onHydrate(event.id);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [event?.id]);

  if (loading && !event) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-6">
        <DetailSkeleton />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <p className="text-[15px] text-[#555555]">未找到该事件记录，可能已被移除或链接有误。</p>
        <button
          type="button"
          onClick={onBack}
          className="mt-5 inline-flex h-10 items-center rounded-full bg-[#F52F4F] px-5 text-[14px] font-medium text-white"
        >
          返回首页瀑布流
        </button>
      </div>
    );
  }

  const statusMeta = getEventStatusMeta(event.status);
  const related = getRelatedEvents(event, allEvents, 3);

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    onAddComment(event.id, commentText.trim());
    setCommentText('');
  };

  return (
    <div className="mx-auto max-w-4xl px-3 pb-24 pt-3 sm:px-5 md:pb-14">
      <div className="mb-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-[13.5px] font-medium text-[#555555] hover:bg-[#F5F5F5] hover:text-[#303030]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>返回</span>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onToggleFollow(event.id)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[12.5px] font-medium transition-colors ${
              followed
                ? 'border-[#F52F4F] bg-[#FFF1F3] text-[#F52F4F]'
                : 'border-[#E8E8E8] bg-white text-[#444444] hover:bg-[#F7F7F7]'
            }`}
          >
            <Bell className={`h-3.5 w-3.5 ${followed ? 'fill-current' : ''}`} />
            <span>{followed ? '已关注' : '关注'}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleBookmark(event.id)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium transition-colors ${
              bookmarked
                ? 'border-[#F52F4F] bg-[#FFF1F3] text-[#F52F4F]'
                : 'border-[#E8E8E8] bg-white text-[#444444] hover:bg-[#F7F7F7]'
            }`}
            aria-label={bookmarked ? '取消收藏' : '收藏'}
          >
            <Bookmark className={`h-3.5 w-3.5 ${bookmarked ? 'fill-current' : ''}`} />
            <span className="hidden sm:inline">{bookmarked ? '已收藏' : '收藏'}</span>
          </button>

          <button
            type="button"
            onClick={() => onShare(event)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E8E8E8] bg-white text-[#444444] hover:bg-[#F7F7F7]"
            aria-label="分享链接"
          >
            <Share2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 顶部事件卡片头 */}
      <section className="overflow-hidden rounded-3xl border border-[#F0F0F0] bg-white peanut-shadow-soft">
        <div className="relative aspect-[16/9] max-h-[340px] w-full overflow-hidden bg-[#F4F4F5]">
          {!imgFailed ? (
            <img
              src={event.cover}
              alt={event.title}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[#F3F4F6] text-[13px] text-[#888888]">
              {event.category}
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/45 to-transparent" />
          <div className="absolute bottom-3 left-4 right-4 flex flex-wrap items-center gap-2">
            <span
              className="rounded-md px-2.5 py-1 text-[12px] font-semibold"
              style={{ color: statusMeta.fg, backgroundColor: statusMeta.bg }}
            >
              {statusMeta.label}
            </span>
            {event.isMock && (
              <span className="rounded-md bg-black/55 px-2 py-1 text-[11px] font-medium text-white">
                示例数据 · 演示结构
              </span>
            )}
          </div>
        </div>

        <div className="p-4 sm:p-6">
          <p className="text-[12.5px] text-[#888888] tabular-nums">
            <span className="font-semibold text-[#F52F4F]">{event.category}</span>
            <span className="mx-2 text-[#DCDCDC]">·</span>
            <span>首次公开：{event.firstPublicAt}</span>
            <span className="mx-2 text-[#DCDCDC]">·</span>
            <span>更新：{event.updatedAt}</span>
          </p>
          <h1 className="mt-2 font-display text-[21px] font-bold leading-[1.35] text-[#303030] sm:text-[26px]">
            {event.title}
          </h1>
          <p className="mt-2.5 text-[14.5px] leading-[1.65] text-[#555555]">{event.summary}</p>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#F4F4F4] pt-3.5 text-[12.5px] text-[#777777] tabular-nums">
            <span>
              信息完整度 <strong className="text-[#303030]">{event.completeness}%</strong>
            </span>
            <span>
              关联来源 <strong className="text-[#303030]">{event.sourceCount}</strong> 条
            </span>
            <span>
              关注人数{' '}
              <strong className="text-[#303030]">
                {event.followCount + (followed ? 1 : 0)}
              </strong>
            </span>
            <span>
              评论 <strong className="text-[#303030]">{event.commentCount + comments.length}</strong>
            </span>
          </div>

          {/* 完整度进度条 */}
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#F2F2F3]">
            <div
              className="h-full rounded-full bg-[#F52F4F] transition-all duration-500"
              style={{ width: `${Math.max(8, Math.min(100, event.completeness))}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11.5px] text-[#888888]">{statusMeta.desc}</p>
        </div>
      </section>

      {/* 六大模块切换 */}
      <div className="sticky top-14 z-20 -mx-3 mt-4 border-b border-[#F0F0F0] bg-white/95 px-3 backdrop-blur-md sm:-mx-5 sm:px-5">
        <div className="no-scrollbar flex items-center gap-1 overflow-x-auto py-2" role="tablist">
          {TABS.map(tab => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.key)}
                className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-[13.5px] font-medium transition-colors ${
                  active
                    ? 'bg-[#303030] text-white'
                    : 'text-[#666666] hover:bg-[#F5F5F5] hover:text-[#303030]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 模块内容 */}
      <div className="mt-5">
        {activeTab === 'overview' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#F0F0F0] bg-white p-4 sm:p-5">
              <h2 className="font-display text-[16px] font-semibold text-[#303030]">事情经过</h2>
              <p className="mt-2 text-[14px] leading-[1.75] text-[#444444]">
                {event.overviewNarrative}
              </p>

              <h3 className="mt-4 font-display text-[14px] font-semibold text-[#303030]">
                为什么引发关注
              </h3>
              <p className="mt-1.5 text-[13.5px] leading-[1.7] text-[#555555]">{event.whyViral}</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#DCEEE4] bg-[#EEF8F2] p-4">
                <div className="flex items-center gap-2 text-[#1E7A50]">
                  <CheckCircle2 className="h-4 w-4" />
                  <h3 className="font-display text-[14.5px] font-semibold">目前已确认</h3>
                </div>
                <ul className="mt-2.5 space-y-2 text-[13px] leading-[1.6] text-[#284E3C] list-disc pl-4">
                  {event.knownFacts.map((fact, idx) => (
                    <li key={idx}>{fact}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-[#F2E0C9] bg-[#FFF6EB] p-4">
                <div className="flex items-center gap-2 text-[#B85D0E]">
                  <HelpCircle className="h-4 w-4" />
                  <h3 className="font-display text-[14.5px] font-semibold">仍待核实</h3>
                </div>
                <ul className="mt-2.5 space-y-2 text-[13px] leading-[1.6] text-[#6A4018] list-disc pl-4">
                  {event.stillUnconfirmed.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#F0F0F0] bg-white p-4">
                <div className="flex items-center gap-2 text-[#303030]">
                  <Users className="h-4 w-4 text-[#888888]" />
                  <h3 className="font-display text-[14px] font-semibold">主要涉及主体</h3>
                </div>
                <p className="mt-2 text-[13px] leading-[1.7] text-[#555555]">
                  {event.subjects.join('、')}
                </p>
              </div>
              <div className="rounded-2xl border border-[#F0F0F0] bg-white p-4">
                <h3 className="font-display text-[14px] font-semibold text-[#303030]">核心争议点</h3>
                <ul className="mt-2 space-y-1.5 text-[13px] leading-[1.6] text-[#555555] list-disc pl-4">
                  {event.mainDisputes.map((d, i) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'timeline' && <EventTimeline nodes={event.timeline} />}

        {activeTab === 'analysis' && <AnalysisCard analysis={event.analysis} />}

        {activeTab === 'verify' && <VerificationCard claims={event.verifications} />}

        {activeTab === 'views' && (
          <div className="space-y-3">
            {event.stakeholders.length === 0 ? (
              <p className="rounded-2xl border border-[#F0F0F0] bg-[#FAFAFA] px-4 py-6 text-center text-[13px] text-[#888888]">
                当前事件暂未整理多方公开观点。
              </p>
            ) : (
              event.stakeholders.map(view => (
                <article
                  key={view.id}
                  className="rounded-2xl border border-[#F0F0F0] bg-white p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-[#F4F4F5] px-2 py-0.5 text-[11.5px] font-medium text-[#555555]">
                        {view.role}
                      </span>
                      <span className="font-display text-[14px] font-semibold text-[#303030]">
                        {view.name}
                      </span>
                    </div>
                    <span className="text-[11.5px] text-[#888888] tabular-nums">
                      {view.publishedAt}
                    </span>
                  </div>
                  <p className="mt-2 text-[13.5px] leading-[1.65] text-[#444444]">{view.stance}</p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#888888]">
                    <span>来源备注：{view.sourceNote}</span>
                    {view.sourceUrl && (
                      <a
                        href={view.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#F52F4F] hover:underline"
                      >
                        <span>查看原文</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </article>
              ))
            )}
          </div>
        )}

        {activeTab === 'sources' && (
          <div className="space-y-6">
            <div>
              <h2 className="mb-3 font-display text-[16px] font-semibold text-[#303030]">
                最新动态记录
              </h2>
              <div className="space-y-2.5">
                {event.updates.map(up => (
                  <div
                    key={up.id}
                    className="rounded-2xl border border-[#F0F0F0] bg-white px-4 py-3 text-[13px]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[12px] text-[#888888] tabular-nums">
                        <Clock className="h-3.5 w-3.5" />
                        {up.updatedAt}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          up.verified
                            ? 'bg-[#EEF8F2] text-[#1E7A50]'
                            : 'bg-[#F3F4F6] text-[#666B73]'
                        }`}
                      >
                        {up.verified ? '已核实动态' : '待交叉印证'}
                      </span>
                    </div>
                    <p className="mt-1.5 font-medium text-[#303030]">{up.headline}</p>
                    <p className="mt-1 text-[12px] text-[#777777]">
                      {up.publisher}
                      <span className="mx-1.5 text-[#D8D8D8]">·</span>
                      {up.relationToPrevious}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h2 className="mb-3 font-display text-[16px] font-semibold text-[#303030]">
                可追溯来源列表
              </h2>
              <SourceList sources={event.sources} />
            </div>
          </div>
        )}
      </div>

      {/* 本地讨论区 */}
      <section className="mt-8 rounded-2xl border border-[#F0F0F0] bg-white p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <MessageCircle className="h-4 w-4 text-[#F52F4F]" />
          <h2 className="font-display text-[15.5px] font-semibold text-[#303030]">
            理性讨论（{comments.length} 条本地评论）
          </h2>
        </div>

        <form onSubmit={handleCommentSubmit} className="mt-3 flex gap-2">
          <input
            type="text"
            value={commentText}
            onChange={e => setCommentText(e.target.value)}
            placeholder={`以「${nickname}」身份补充线索或观点（保存在本机）…`}
            className="h-10 flex-1 rounded-full border border-[#E5E5E5] bg-[#FAFAFA] px-4 text-[13.5px] text-[#303030] placeholder:text-[#999999] focus:border-[#F52F4F] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex h-10 shrink-0 items-center gap-1 rounded-full bg-[#F52F4F] px-4 text-[13px] font-medium text-white hover:bg-[#DE2342]"
          >
            <Send className="h-3.5 w-3.5" />
            <span>发送</span>
          </button>
        </form>

        <div className="mt-4 divide-y divide-[#F4F4F4]">
          {comments.length === 0 ? (
            <p className="py-4 text-center text-[13px] text-[#999999]">还没有评论，欢迎分享可核查的线索。</p>
          ) : (
            comments.map(c => (
              <div key={c.id} className="py-3">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-semibold text-[#303030]">{c.author}</span>
                  <span className="text-[#999999] tabular-nums">{c.createdAt}</span>
                </div>
                <p className="mt-1 text-[13.5px] leading-[1.6] text-[#444444]">{c.content}</p>
              </div>
            ))
          )}
        </div>
      </section>

      {/* 相关事件 */}
      {related.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 font-display text-[15.5px] font-semibold text-[#303030]">
            继续看相关事件
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {related.map(item => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenEvent(item.id)}
                className="flex flex-col overflow-hidden rounded-2xl border border-[#F0F0F0] bg-white text-left transition-shadow hover:peanut-shadow-card"
              >
                <img
                  src={item.cover}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="aspect-[16/10] w-full object-cover bg-[#F4F4F5]"
                />
                <div className="p-3">
                  <p className="line-clamp-2 font-display text-[13.5px] font-semibold text-[#303030]">
                    {item.title}
                  </p>
                  <p className="mt-1 text-[11.5px] text-[#888888]">
                    {item.category} · {item.status}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
