import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { EventCategory, HotEvent } from '@/types/event';
import { useEventFeed } from '@/hooks/useEventFeed';
import { useAnalysis } from '@/hooks/useAnalysis';
import { useAuth } from '@/hooks/useAuth';
import {
  addComment,
  clearHistory,
  getBookmarks,
  getCommentsMap,
  getFollows,
  getHistory,
  getUserAllComments,
  recordHistory,
  toggleBookmark,
  toggleFollow,
} from '@/store/eventStore';
import { getUserProfile, saveUserProfile, type UserProfile } from '@/store/userStore';
import { Header } from '@/components/Header/Header';
import { BottomNavigation } from '@/components/BottomNavigation/BottomNavigation';
import { SideDrawer } from '@/components/SideDrawer/SideDrawer';
import { SearchPanel } from '@/components/SearchPanel/SearchPanel';
import { AuthModal, AuthRequiredView } from '@/components/AuthGate/AuthGate';
import { HomePage } from '@/pages/Home/HomePage';
import { EventDetailPage } from '@/pages/EventDetail/EventDetailPage';
import { AnalysisPage } from '@/pages/Analysis/AnalysisPage';
import { SearchPage } from '@/pages/Search/SearchPage';
import { TrendingPage } from '@/pages/Trending/TrendingPage';
import { NotificationsPage } from '@/pages/Notifications/NotificationsPage';
import { ProfilePage, type ProfileTab } from '@/pages/Profile/ProfilePage';
import { GuidePage } from '@/pages/Guide/GuidePage';

interface ParsedRoute {
  path: string;
  eventId?: string;
  query: URLSearchParams;
}

function parseHash(): ParsedRoute {
  const raw = (window.location.hash || '#/').replace(/^#/, '');
  const [pathPart, qsPart = ''] = raw.split('?');
  const path = pathPart.startsWith('/') ? pathPart : `/${pathPart}`;
  const query = new URLSearchParams(qsPart);
  const eventMatch = path.match(/^\/event\/([^/]+)$/);
  if (eventMatch) {
    return { path: `/event/${eventMatch[1]}`, eventId: decodeURIComponent(eventMatch[1]), query };
  }
  return { path: path || '/', query };
}

export function App() {
  const [route, setRoute] = useState<ParsedRoute>(() => parseHash());
  const [category, setCategory] = useState<EventCategory>('推荐');
  const [searchOpen, setSearchOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [follows, setFollows] = useState<string[]>(() => getFollows());
  const [bookmarks, setBookmarks] = useState<string[]>(() => getBookmarks());
  const [history, setHistory] = useState(() => getHistory());
  const [commentsMap, setCommentsMap] = useState(() => getCommentsMap());
  const [profile, setProfile] = useState<UserProfile>(() => getUserProfile());

  const { events, loading, reload, hydrateDetail } = useEventFeed();
  const { tasks, activeTask, submitting, runAnalysis, deleteTask } = useAnalysis(reload);
  const auth = useAuth();

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const onHash = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const isProtectedHash = (hash: string) => {
    const clean = hash.replace(/^#/, '').split('?')[0];
    return clean === '/analyze' || clean === '/notifications' || clean === '/profile';
  };

  const navigate = useCallback((hash: string) => {
    const normalized = hash.startsWith('#') ? hash : `#${hash}`;
    if (!auth.isAuthenticated && isProtectedHash(normalized)) {
      if (auth.checking) return;
      showToast('请先登录后再查看与编辑');
      auth.openLogin(normalized);
      return;
    }
    if (window.location.hash !== normalized) {
      window.location.hash = normalized;
    } else {
      setRoute(parseHash());
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [auth, showToast]);

  const handleAuthSuccess = useCallback((redirectTo: string | null) => {
    showToast('登录成功');
    if (redirectTo) {
      const normalized = redirectTo.startsWith('#') ? redirectTo : `#${redirectTo}`;
      if (window.location.hash !== normalized) {
        window.location.hash = normalized;
      } else {
        setRoute(parseHash());
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [showToast]);

  const handleLogout = useCallback(async () => {
    await auth.logout();
    showToast('已退出登录');
    window.location.hash = '#/';
    setRoute(parseHash());
  }, [auth, showToast]);

  const openEvent = useCallback(
    (id: string) => {
      const target = events.find(e => e.id === id);
      if (target) {
        setHistory(recordHistory({ eventId: target.id, title: target.title, cover: target.cover }));
      }
      navigate(`#/event/${encodeURIComponent(id)}`);
    },
    [events, navigate]
  );

  const handleToggleFollow = useCallback(
    (id: string) => {
      setFollows(prev => {
        const next = toggleFollow(id);
        showToast(prev.includes(id) ? '已取消关注' : '已关注，将同步该事件动态');
        return next;
      });
    },
    [showToast]
  );

  const handleToggleBookmark = useCallback(
    (id: string) => {
      setBookmarks(prev => {
        const next = toggleBookmark(id);
        showToast(prev.includes(id) ? '已取消收藏' : '已收藏至「我的」');
        return next;
      });
    },
    [showToast]
  );

  const handleShare = useCallback(
    async (event: HotEvent) => {
      const shareUrl = `${window.location.origin}/#/event/${encodeURIComponent(event.id)}`;
      try {
        await navigator.clipboard.writeText(shareUrl);
        showToast('事件链接已复制');
      } catch {
        showToast('请复制浏览器地址栏链接分享');
      }
    },
    [showToast]
  );

  const handleAddComment = useCallback(
    (eventId: string, content: string) => {
      const nextList = addComment(eventId, profile.nickname, content);
      setCommentsMap(prev => ({ ...prev, [eventId]: nextList }));
      showToast('评论已保存至本机');
    },
    [profile.nickname, showToast]
  );

  const handleUpdateProfile = useCallback((patch: Partial<UserProfile>) => {
    setProfile(saveUserProfile(patch));
  }, []);

  const extraCommentCounts = useMemo(() => {
    const out: Record<string, number> = {};
    for (const [id, list] of Object.entries(commentsMap)) out[id] = list.length;
    return out;
  }, [commentsMap]);

  const activeEvent = useMemo(
    () => (route.eventId ? events.find(e => e.id === route.eventId) : undefined),
    [events, route.eventId]
  );

  const unreadCount = useMemo(() => {
    return events.filter(e => follows.includes(e.id)).reduce((sum, e) => sum + e.updates.length, 0);
  }, [events, follows]);

  const profileTab = (route.query.get('tab') as ProfileTab) || 'tasks';
  const searchQuery = route.query.get('q') || '';

  return (
    <div className="min-h-screen bg-white text-[#303030]">
      <Header
        currentRoute={route.path}
        onNavigate={navigate}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenDrawer={() => setDrawerOpen(true)}
      />

      <main>
        <AnimatePresence mode="wait">
          <motion.div
            key={route.path + (route.eventId || '')}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
          >
            {route.path === '/' && (
              <HomePage
                events={events}
                loading={loading}
                category={category}
                defaultSort={profile.defaultFeedSort}
                showMockBanner={profile.showMockBanner}
                follows={follows}
                bookmarks={bookmarks}
                extraCommentCounts={extraCommentCounts}
                onCategoryChange={setCategory}
                onOpenEvent={openEvent}
                onToggleFollow={handleToggleFollow}
                onToggleBookmark={handleToggleBookmark}
                onShare={handleShare}
                onToast={showToast}
                onGoAnalyze={() => navigate('#/analyze')}
              />
            )}

            {route.eventId && (
              <EventDetailPage
                event={activeEvent}
                allEvents={events}
                loading={loading}
                followed={follows.includes(route.eventId)}
                bookmarked={bookmarks.includes(route.eventId)}
                comments={commentsMap[route.eventId] || []}
                nickname={profile.nickname}
                onBack={() => navigate('#/')}
                onOpenEvent={openEvent}
                onToggleFollow={handleToggleFollow}
                onToggleBookmark={handleToggleBookmark}
                onShare={handleShare}
                onAddComment={handleAddComment}
                onHydrate={hydrateDetail}
              />
            )}

            {route.path === '/analyze' && (
              auth.isAuthenticated ? (
                <AnalysisPage
                  tasks={tasks}
                  activeTask={activeTask}
                  submitting={submitting}
                  onSubmit={runAnalysis}
                  onDeleteTask={deleteTask}
                  onOpenEvent={openEvent}
                  onToast={showToast}
                />
              ) : (
                <AuthRequiredView
                  title="登录后使用「分析」"
                  description="提交链接、视频、图片、文档或文本并保存核查记录，需要登录账号。"
                  submitting={auth.submitting}
                  error={auth.error}
                  onLogin={auth.login}
                  onRegister={auth.register}
                  onSuccess={handleAuthSuccess}
                  onCancel={() => navigate('#/')}
                />
              )
            )}

            {route.path === '/search' && (
              <SearchPage
                events={events}
                loading={loading}
                initialQuery={searchQuery}
                follows={follows}
                bookmarks={bookmarks}
                extraCommentCounts={extraCommentCounts}
                onOpenEvent={openEvent}
                onToggleFollow={handleToggleFollow}
                onToggleBookmark={handleToggleBookmark}
                onShare={handleShare}
                onToast={showToast}
              />
            )}

            {route.path === '/trending' && (
              <TrendingPage events={events} onOpenEvent={openEvent} />
            )}

            {route.path === '/notifications' && (
              auth.isAuthenticated ? (
                <NotificationsPage
                  events={events}
                  follows={follows}
                  onOpenEvent={openEvent}
                />
              ) : (
                <AuthRequiredView
                  title="登录后查看「动态」"
                  description="查看关注事件的最新进展与提醒，需要登录账号。"
                  submitting={auth.submitting}
                  error={auth.error}
                  onLogin={auth.login}
                  onRegister={auth.register}
                  onSuccess={handleAuthSuccess}
                  onCancel={() => navigate('#/')}
                />
              )
            )}

            {route.path === '/profile' && (
              auth.isAuthenticated ? (
                <ProfilePage
                  initialTab={profileTab}
                  profile={profile}
                  events={events}
                  tasks={tasks}
                  follows={follows}
                  bookmarks={bookmarks}
                  history={history}
                  allComments={getUserAllComments()}
                  onUpdateProfile={handleUpdateProfile}
                  onOpenEvent={openEvent}
                  onDeleteTask={deleteTask}
                  onClearHistory={() => {
                    clearHistory();
                    setHistory([]);
                  }}
                  onToast={showToast}
                  accountName={auth.user?.displayName || auth.user?.username}
                  onLogout={handleLogout}
                />
              ) : (
                <AuthRequiredView
                  title="登录后访问「我的」"
                  description="管理个人资料、分析记录、收藏、关注与浏览历史，需要登录账号。"
                  submitting={auth.submitting}
                  error={auth.error}
                  onLogin={auth.login}
                  onRegister={auth.register}
                  onSuccess={handleAuthSuccess}
                  onCancel={() => navigate('#/')}
                />
              )
            )}

            {route.path === '/guide' && (
              <GuidePage mode="guide" onBack={() => navigate('#/')} />
            )}

            {route.path === '/about' && (
              <GuidePage mode="about" onBack={() => navigate('#/')} />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <BottomNavigation
        currentRoute={route.path}
        unreadCount={auth.isAuthenticated ? unreadCount : 0}
        onNavigate={navigate}
      />

      <SearchPanel
        open={searchOpen}
        events={events}
        onClose={() => setSearchOpen(false)}
        onSelectEvent={openEvent}
        onSubmitSearch={q => navigate(`#/search?q=${encodeURIComponent(q)}`)}
      />

      <SideDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onNavigate={navigate}
        userName={auth.user?.displayName || auth.user?.username || null}
        onOpenLogin={() => auth.openLogin()}
        onLogout={handleLogout}
      />

      <AuthModal
        open={auth.modalOpen}
        onClose={auth.closeLogin}
        submitting={auth.submitting}
        error={auth.error}
        onLogin={auth.login}
        onRegister={auth.register}
        onSuccess={handleAuthSuccess}
      />

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#303030] px-4 py-2 text-[13px] font-medium text-white shadow-lg md:bottom-8"
            role="status"
            aria-live="polite"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
export default App;
