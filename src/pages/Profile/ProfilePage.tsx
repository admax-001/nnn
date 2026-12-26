import { useEffect, useState } from 'react';
import { Bell, Bookmark, Edit3, History, Layers, MessageCircle, Settings, Trash2 } from 'lucide-react';
import type { AnalysisTaskRecord } from '@/types/analysis';
import type { CommentItem, HotEvent } from '@/types/event';
import type { HistoryEntry } from '@/store/eventStore';
import type { UserProfile } from '@/store/userStore';
import { formatShortTime } from '@/utils/date';

export type ProfileTab = 'tasks' | 'follows' | 'bookmarks' | 'history' | 'comments' | 'settings';

interface ProfilePageProps {
  initialTab?: ProfileTab;
  profile: UserProfile;
  events: HotEvent[];
  tasks: AnalysisTaskRecord[];
  follows: string[];
  bookmarks: string[];
  history: HistoryEntry[];
  allComments: Array<CommentItem & { eventId: string }>;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onOpenEvent: (id: string) => void;
  onDeleteTask: (task: AnalysisTaskRecord) => void;
  onClearHistory: () => void;
  onToast: (msg: string) => void;
  accountName?: string | null;
  onLogout?: () => void;
}

const TABS: Array<{ key: ProfileTab; label: string; icon: typeof Layers }> = [
  { key: 'tasks', label: '我的分析', icon: Layers },
  { key: 'follows', label: '我关注的', icon: Bell },
  { key: 'bookmarks', label: '我的收藏', icon: Bookmark },
  { key: 'history', label: '浏览历史', icon: History },
  { key: 'comments', label: '我的评论', icon: MessageCircle },
  { key: 'settings', label: '设置', icon: Settings },
];

export function ProfilePage({
  initialTab = 'tasks',
  profile,
  events,
  tasks,
  follows,
  bookmarks,
  history,
  allComments,
  onUpdateProfile,
  onOpenEvent,
  onDeleteTask,
  onClearHistory,
  onToast,
  accountName,
  onLogout,
}: ProfilePageProps) {
  const [tab, setTab] = useState<ProfileTab>(initialTab);
  const [editing, setEditing] = useState(false);
  const [nickname, setNickname] = useState(profile.nickname);
  const [bio, setBio] = useState(profile.bio);
  const [avatarText, setAvatarText] = useState(profile.avatarText);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const followedEvents = events.filter(e => follows.includes(e.id));
  const bookmarkedEvents = events.filter(e => bookmarks.includes(e.id));

  const saveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile({
      nickname: nickname.trim() || '花生用户',
      bio: bio.trim(),
      avatarText: (avatarText.trim() || nickname.trim() || '花').slice(0, 2),
    });
    setEditing(false);
    onToast('个人资料已保存至本机');
  };

  return (
    <div className="mx-auto max-w-4xl px-3 pb-24 pt-5 sm:px-5 md:pb-14">
      {/* 用户资料卡 */}
      <section className="rounded-3xl border border-[#F0F0F0] bg-white p-5 peanut-shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#F52F4F] font-display text-[20px] font-bold text-white">
              {profile.avatarText}
            </span>
            <div>
              <h1 className="font-display text-[19px] font-bold text-[#303030]">
                {profile.nickname}
              </h1>
              <p className="mt-0.5 text-[13px] text-[#777777]">
                {accountName ? `账号：${accountName} · ` : ''}{profile.bio}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setEditing(v => !v)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E5E5E5] px-3.5 text-[12.5px] font-medium text-[#444444] hover:bg-[#F7F7F7]"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>{editing ? '取消' : '编辑资料'}</span>
            </button>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex h-9 items-center rounded-full border border-[#F5DCE1] bg-[#FFF8F9] px-3.5 text-[12.5px] font-medium text-[#F52F4F] hover:bg-[#FFF1F3]"
              >
                退出登录
              </button>
            )}
          </div>
        </div>

        {editing && (
          <form onSubmit={saveEdit} className="mt-4 grid gap-3 border-t border-[#F2F2F2] pt-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[12px] text-[#888888]">头像文字（1-2字）</label>
              <input
                type="text"
                maxLength={2}
                value={avatarText}
                onChange={e => setAvatarText(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3 text-[13.5px]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[12px] text-[#888888]">昵称</label>
              <input
                type="text"
                value={nickname}
                onChange={e => setNickname(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3 text-[13.5px]"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="mb-1 block text-[12px] text-[#888888]">简介</label>
              <input
                type="text"
                value={bio}
                onChange={e => setBio(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3 text-[13.5px]"
              />
            </div>
            <div className="sm:col-span-3 flex justify-end">
              <button
                type="submit"
                className="h-9 rounded-full bg-[#F52F4F] px-5 text-[13px] font-medium text-white hover:bg-[#DE2342]"
              >
                保存资料
              </button>
            </div>
          </form>
        )}

        <div className="mt-5 grid grid-cols-4 gap-2 border-t border-[#F4F4F4] pt-4 text-center tabular-nums">
          <div>
            <p className="font-display text-[18px] font-bold text-[#303030]">{tasks.length}</p>
            <p className="text-[11.5px] text-[#888888]">分析</p>
          </div>
          <div>
            <p className="font-display text-[18px] font-bold text-[#303030]">{followedEvents.length}</p>
            <p className="text-[11.5px] text-[#888888]">关注</p>
          </div>
          <div>
            <p className="font-display text-[18px] font-bold text-[#303030]">{bookmarkedEvents.length}</p>
            <p className="text-[11.5px] text-[#888888]">收藏</p>
          </div>
          <div>
            <p className="font-display text-[18px] font-bold text-[#303030]">{history.length}</p>
            <p className="text-[11.5px] text-[#888888]">历史</p>
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div className="no-scrollbar mt-4 flex items-center gap-1 overflow-x-auto border-b border-[#F0F0F0] pb-2">
        {TABS.map(t => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors ${
                active ? 'bg-[#303030] text-white' : 'text-[#666666] hover:bg-[#F5F5F5]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Content */}
      <div className="mt-4">
        {tab === 'tasks' && (
          <div className="space-y-2.5">
            {tasks.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-[#E5E5E5] bg-[#FAFAFA] py-10 text-center text-[13px] text-[#888888]">
                还没有提交过分析任务。
              </p>
            ) : (
              tasks.map(task => (
                <div
                  key={task.id}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-[#F0F0F0] bg-white p-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium text-[#303030]">
                      {task.inputPreview}
                    </p>
                    <p className="mt-1 text-[12px] text-[#888888]">
                      {task.status === 'completed' ? '已完成' : '待配置或连接后端'} ·{' '}
                      {formatShortTime(task.createdAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#999999] hover:bg-[#F5F5F5]"
                    aria-label="删除任务"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {(tab === 'follows' || tab === 'bookmarks') && (
          <div className="space-y-2.5">
            {(tab === 'follows' ? followedEvents : bookmarkedEvents).length === 0 ? (
              <p className="rounded-2xl border border-dashed border-[#E5E5E5] bg-[#FAFAFA] py-10 text-center text-[13px] text-[#888888]">
                {tab === 'follows' ? '暂未关注任何事件。' : '暂未收藏任何事件。'}
              </p>
            ) : (
              (tab === 'follows' ? followedEvents : bookmarkedEvents).map(evt => (
                <button
                  key={evt.id}
                  type="button"
                  onClick={() => onOpenEvent(evt.id)}
                  className="flex w-full items-center gap-3 rounded-2xl border border-[#F0F0F0] bg-white p-3 text-left hover:peanut-shadow-soft"
                >
                  <img
                    src={evt.cover}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-14 w-20 shrink-0 rounded-xl object-cover bg-[#F4F4F5]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 font-display text-[14px] font-semibold text-[#303030]">
                      {evt.title}
                    </p>
                    <p className="mt-1 text-[11.5px] text-[#888888]">
                      {evt.category} · {evt.status}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        )}

        {tab === 'history' && (
          <div className="space-y-3">
            {history.length > 0 && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    onClearHistory();
                    onToast('已清空浏览历史');
                  }}
                  className="text-[12.5px] font-medium text-[#888888] hover:text-[#F52F4F]"
                >
                  清空浏览历史
                </button>
              </div>
            )}
            {history.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-[#E5E5E5] bg-[#FAFAFA] py-10 text-center text-[13px] text-[#888888]">
                还没有浏览记录。
              </p>
            ) : (
              <div className="divide-y divide-[#F3F3F3] overflow-hidden rounded-2xl border border-[#F0F0F0] bg-white">
                {history.map(item => (
                  <button
                    key={item.eventId}
                    type="button"
                    onClick={() => onOpenEvent(item.eventId)}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-[#FAFAFA]"
                  >
                    <img
                      src={item.cover}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="h-11 w-16 shrink-0 rounded-lg object-cover bg-[#F4F4F5]"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-medium text-[#303030]">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-[#888888] tabular-nums">
                        浏览于 {formatShortTime(item.viewedAt)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'comments' && (
          <div className="space-y-2.5">
            {allComments.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-[#E5E5E5] bg-[#FAFAFA] py-10 text-center text-[13px] text-[#888888]">
                还没有发表过评论。
              </p>
            ) : (
              allComments.map(c => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onOpenEvent(c.eventId)}
                  className="block w-full rounded-2xl border border-[#F0F0F0] bg-white p-4 text-left hover:bg-[#FAFAFA]"
                >
                  <p className="text-[13.5px] text-[#303030]">{c.content}</p>
                  <p className="mt-1 text-[11.5px] text-[#888888] tabular-nums">
                    {c.author} · {c.createdAt}
                  </p>
                </button>
              ))
            )}
          </div>
        )}

        {tab === 'settings' && (
          <div className="space-y-3 rounded-2xl border border-[#F0F0F0] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[14px] font-medium text-[#303030]">首页默认排序</p>
                <p className="text-[12px] text-[#888888]">影响推荐频道下事件卡片的排列优先级</p>
              </div>
              <select
                value={profile.defaultFeedSort}
                onChange={e => {
                  onUpdateProfile({ defaultFeedSort: e.target.value as UserProfile['defaultFeedSort'] });
                  onToast('已更新默认排序');
                }}
                className="h-9 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3 text-[13px]"
              >
                <option value="recommended">综合推荐</option>
                <option value="latest">最新更新</option>
                <option value="heat">讨论热度</option>
              </select>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[#F4F4F4] pt-3">
              <div>
                <p className="text-[14px] font-medium text-[#303030]">显示示例数据说明</p>
                <p className="text-[12px] text-[#888888]">在首页底部展示演示事件与真实接口的区分说明</p>
              </div>
              <button
                type="button"
                onClick={() => onUpdateProfile({ showMockBanner: !profile.showMockBanner })}
                className={`h-7 w-12 rounded-full p-0.5 transition-colors ${
                  profile.showMockBanner ? 'bg-[#F52F4F]' : 'bg-[#D4D4D8]'
                }`}
                aria-label="切换显示示例数据说明"
              >
                <span
                  className={`block h-6 w-6 rounded-full bg-white shadow transition-transform ${
                    profile.showMockBanner ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
