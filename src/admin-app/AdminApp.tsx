import { useEffect, useState } from 'react';
import {
  Activity,
  Database,
  FileText,
  HardDrive,
  LayoutDashboard,
  LogOut,
  Moon,
  PanelLeft,
  PanelLeftClose,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  X,
} from 'lucide-react';
import type { AuthUserDTO } from '@/shared/types';
import { apiFetch, setAuthToken } from './api';
import { DashboardView } from './views/DashboardView';
import { EventsWorkbenchView } from './views/EventsWorkbenchView';
import { StorageView } from './views/StorageView';
import {
  AnalysisJobsView,
  ApiStatsView,
  ContentsView,
  EvidenceSourcesView,
  SettingsLogsView,
  UsersRbacView,
} from './views/ModulesViews';

type NavKey = 'dashboard' | 'events' | 'contents' | 'evidence' | 'analysis' | 'storage' | 'users' | 'api' | 'settings';

const NAV_ITEMS: Array<{ key: NavKey; label: string; icon: typeof LayoutDashboard }> = [
  { key: 'dashboard', label: '管理仪表盘', icon: LayoutDashboard },
  { key: 'events', label: '事件三栏工作台', icon: FileText },
  { key: 'contents', label: '内容管理', icon: Database },
  { key: 'evidence', label: '来源与证据', icon: ShieldCheck },
  { key: 'analysis', label: 'AI 任务队列', icon: Sparkles },
  { key: 'storage', label: '外部图床存储', icon: HardDrive },
  { key: 'users', label: '用户与 RBAC', icon: Users },
  { key: 'api', label: 'API 与文档', icon: Activity },
  { key: 'settings', label: '设置与日志', icon: Settings },
];

export function AdminApp() {
  const [checking, setChecking] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [user, setUser] = useState<AuthUserDTO | null>(null);
  const [nav, setNav] = useState<NavKey>('dashboard');
  const [dark, setDark] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);

  // Login / Bootstrap form
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const checkStatus = async () => {
    setChecking(true);
    const res = await apiFetch<{ needsSetup: boolean; authenticated: boolean; user: AuthUserDTO | null }>(
      '/api/v1/auth/status'
    );
    if (res.success && res.data) {
      setNeedsSetup(res.data.needsSetup);
      setUser(res.data.user);
      setAuthError('');
    } else if (res.error?.message) {
      setAuthError(res.error.message);
    }
    setChecking(false);
  };

  useEffect(() => {
    checkStatus();
  }, []);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setSubmitting(true);
    const endpoint = needsSetup ? '/api/v1/auth/bootstrap' : '/api/v1/auth/login';
    const res = await apiFetch<{ user: AuthUserDTO; token?: string }>(endpoint, {
      method: 'POST',
      body: JSON.stringify({ username: username.trim(), password }),
    });
    setSubmitting(false);
    if (res.success && res.data?.user) {
      if (res.data.token) setAuthToken(res.data.token);
      setUser(res.data.user);
      setNeedsSetup(false);
      setPassword('');
    } else {
      setAuthError(res.error?.message || '登录失败，请检查账号和密码');
    }
  };

  const handleLogoutToHome = async () => {
    await apiFetch('/api/v1/auth/logout', { method: 'POST' });
    setAuthToken(null);
    setUser(null);
    window.location.href = '/';
  };

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-gray-500">
        正在验证管理员会话…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F7F9] px-4">
        <div className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-7 shadow-sm">
          <div className="mb-6 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F52F4F] text-lg font-bold text-white">
              花
            </span>
            <div>
              <h1 className="text-lg font-bold text-[#1F2329]">
                {needsSetup ? '首次初始化唯一超级管理员' : '花生管理后台登录'}
              </h1>
              <p className="text-xs text-[#6B7280]">
                {needsSetup ? '完成后初始化入口将自动锁定' : '仅授权管理员可访问后台 API'}
              </p>
            </div>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#374151]">管理员账号</label>
              <input
                type="text"
                required
                value={username}
                onChange={e => setUsername(e.target.value)}
                autoComplete="username"
                className="h-10 w-full rounded-lg border border-[#D1D5DB] px-3 text-sm focus:border-[#F52F4F] focus:outline-none"
                placeholder="请输入账号"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#374151]">密码</label>
              <input
                type="password"
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                autoComplete={needsSetup ? 'new-password' : 'current-password'}
                className="h-10 w-full rounded-lg border border-[#D1D5DB] px-3 text-sm focus:border-[#F52F4F] focus:outline-none"
                placeholder={needsSetup ? '至少 8 位安全密码' : '请输入密码'}
              />
            </div>

            {authError && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{authError}</p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="h-10 w-full rounded-lg bg-[#F52F4F] text-sm font-semibold text-white transition-colors hover:bg-[#DE2342] disabled:opacity-60"
            >
              {submitting ? '提交中…' : needsSetup ? '创建唯一管理员并进入后台' : '登录后台'}
            </button>
          </form>

          <button
            type="button"
            onClick={handleLogoutToHome}
            className="mt-3 h-10 w-full rounded-lg border border-[#E5E7EB] text-sm font-medium text-[#4B5563] hover:bg-[#F9FAFB]"
          >
            退出登录
          </button>
        </div>
      </div>
    );
  }

  const currentItem = NAV_ITEMS.find(n => n.key === nav);
  const handleSelectNav = (key: NavKey) => {
    setNav(key);
    setMobileDrawerOpen(false);
  };

  return (
    <div className={`admin-shell flex ${dark ? 'admin-dark' : ''}`}>
      {/* Desktop Sidebar */}
      {desktopSidebarOpen && (
        <aside className="hidden w-56 shrink-0 flex-col border-r border-[var(--adm-border)] bg-[var(--adm-card)] md:flex">
          <div className="flex h-14 items-center gap-2.5 border-b border-[var(--adm-border)] px-4">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F52F4F] text-sm font-bold text-white">
              花
            </span>
            <span className="font-bold">花生管理后台</span>
          </div>

          <nav className="flex-1 space-y-0.5 p-2.5">
            {NAV_ITEMS.map(item => {
              const Icon = item.icon;
              const active = nav === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleSelectNav(item.key)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                    active ? 'bg-[#FFF1F3] text-[#F52F4F]' : 'text-[var(--adm-muted)] hover:bg-black/5'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="border-t border-[var(--adm-border)] p-3 text-xs">
            <p className="truncate font-semibold">{user.displayName}</p>
            <p className="truncate text-[var(--adm-muted)]">{user.roles.join(', ')}</p>
          </div>
        </aside>
      )}

      {/* Mobile Slide-out Sidebar Drawer */}
      <div
        className={`fixed inset-0 z-50 md:hidden transition-opacity duration-200 ${
          mobileDrawerOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
        aria-hidden={!mobileDrawerOpen}
      >
        <div
          className="absolute inset-0 bg-black/40"
          onClick={() => setMobileDrawerOpen(false)}
        />
        <aside
          className={`relative flex h-full w-64 max-w-[82vw] flex-col border-r border-[var(--adm-border)] bg-[var(--adm-card)] shadow-xl transition-transform duration-200 ${
            mobileDrawerOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex h-14 items-center justify-between border-b border-[var(--adm-border)] px-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F52F4F] text-sm font-bold text-white">
                花
              </span>
              <span className="font-bold">花生管理后台</span>
            </div>
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--adm-border)] text-[var(--adm-muted)]"
              aria-label="关闭侧边栏"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <nav className="flex-1 space-y-0.5 overflow-y-auto p-2.5">
            {NAV_ITEMS.map(item => {
              const Icon = item.icon;
              const active = nav === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleSelectNav(item.key)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                    active ? 'bg-[#FFF1F3] text-[#F52F4F]' : 'text-[var(--adm-muted)] hover:bg-black/5'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="border-t border-[var(--adm-border)] p-3 text-xs">
            <p className="truncate font-semibold">{user.displayName}</p>
            <p className="truncate text-[var(--adm-muted)]">{user.roles.join(', ')}</p>
          </div>
        </aside>
      </div>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between gap-3 border-b border-[var(--adm-border)] bg-[var(--adm-card)] px-4">
          <div className="flex min-w-0 items-center">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-[var(--adm-border)] bg-transparent px-3 text-xs font-medium transition-colors hover:bg-black/5 md:hidden"
              aria-label="展开侧边栏导航"
              aria-expanded={mobileDrawerOpen}
            >
              <PanelLeft className="h-4 w-4 shrink-0" />
              <span className="truncate">{currentItem?.label}</span>
            </button>
            <button
              type="button"
              onClick={() => setDesktopSidebarOpen(v => !v)}
              className="hidden h-9 items-center gap-2 rounded-lg border border-[var(--adm-border)] bg-transparent px-3 text-xs font-medium transition-colors hover:bg-black/5 md:inline-flex"
              aria-label={desktopSidebarOpen ? '收起侧边栏' : '展开侧边栏'}
              aria-expanded={desktopSidebarOpen}
            >
              {desktopSidebarOpen ? (
                <PanelLeftClose className="h-4 w-4 shrink-0" />
              ) : (
                <PanelLeft className="h-4 w-4 shrink-0" />
              )}
              <span className="truncate">{currentItem?.label}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDark(v => !v)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--adm-border)]"
              aria-label="切换深色模式"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={handleLogoutToHome}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--adm-border)] px-2.5 text-xs font-medium hover:bg-black/5"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">退出登录</span>
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-x-hidden overflow-y-auto p-3.5 sm:p-5">
          {nav === 'dashboard' && <DashboardView />}
          {nav === 'events' && <EventsWorkbenchView />}
          {nav === 'contents' && <ContentsView />}
          {nav === 'evidence' && <EvidenceSourcesView />}
          {nav === 'analysis' && <AnalysisJobsView />}
          {nav === 'storage' && <StorageView />}
          {nav === 'users' && <UsersRbacView />}
          {nav === 'api' && <ApiStatsView />}
          {nav === 'settings' && <SettingsLogsView />}
        </main>
      </div>
    </div>
  );
}
export default AdminApp;
