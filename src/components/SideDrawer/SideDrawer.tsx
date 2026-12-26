import { AnimatePresence, motion } from 'framer-motion';
import {
  Bookmark,
  BookOpen,
  ChevronRight,
  Flame,
  History,
  Info,
  Layers,
  ShieldCheck,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { PeanutLogo } from '@/components/Header/Header';

interface SideDrawerProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (hash: string) => void;
  userName?: string | null;
  onOpenLogin?: () => void;
  onLogout?: () => void;
}

const MENU_GROUPS = [
  {
    title: '内容探索',
    items: [
      { label: '热点排行榜', desc: '按热度与完整度并列查看', hash: '#/trending', icon: Flame },
      { label: '事件分析', desc: '提交链接、视频、图片或文本', hash: '#/analyze', icon: Sparkles },
      { label: '内容鉴别', desc: '筛选不同核验状态的事件', hash: '#/search', icon: ShieldCheck },
    ],
  },
  {
    title: '我的记录',
    items: [
      { label: '我的分析', desc: '查看已提交的核查任务', hash: '#/profile?tab=tasks', icon: Layers },
      { label: '我的收藏', desc: '保存的重要事件与报告', hash: '#/profile?tab=bookmarks', icon: Bookmark },
      { label: '浏览历史', desc: '最近读过的事件记录', hash: '#/profile?tab=history', icon: History },
    ],
  },
  {
    title: '平台信息',
    items: [
      { label: '使用说明', desc: '了解三+一分析与状态含义', hash: '#/guide', icon: BookOpen },
      { label: '关于花生', desc: '真实性优先，证据优先', hash: '#/about', icon: Info },
    ],
  },
];

export function SideDrawer({ open, onClose, onNavigate, userName, onOpenLogin, onLogout }: SideDrawerProps) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/35 backdrop-blur-[2px]"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="fixed inset-y-0 right-0 z-50 flex w-[84vw] max-w-[330px] flex-col bg-white shadow-2xl"
            aria-label="侧边菜单"
          >
            <div className="flex h-14 items-center justify-between border-b border-[#F0F0F0] px-4">
              <div className="flex items-center gap-2">
                <PeanutLogo />
                <span className="font-display text-[17px] font-bold text-[#303030]">花生菜单</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[#666666] hover:bg-[#F5F5F5]"
                aria-label="关闭菜单"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4">
              <div className="space-y-5">
                {MENU_GROUPS.map(group => (
                  <div key={group.title}>
                    <p className="mb-2 px-1 text-[12px] font-medium text-[#888888]">{group.title}</p>
                    <div className="space-y-1">
                      {group.items.map(item => {
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.hash}
                            type="button"
                            onClick={() => {
                              onNavigate(item.hash);
                              onClose();
                            }}
                            className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors hover:bg-[#F7F7F7]"
                          >
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F6F6F7] text-[#555555]">
                              <Icon className="h-[18px] w-[18px]" strokeWidth={1.85} />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-[14px] font-medium text-[#303030]">
                                {item.label}
                              </span>
                              <span className="block truncate text-[12px] text-[#888888]">
                                {item.desc}
                              </span>
                            </span>
                            <ChevronRight className="h-4 w-4 shrink-0 text-[#CCCCCC]" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pb-safe space-y-2 border-t border-[#F0F0F0] p-4">
              {userName ? (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F7F7F8] px-3 py-2 text-[13px]">
                  <span className="truncate font-medium text-[#303030]">已登录：{userName}</span>
                  {onLogout && (
                    <button
                      type="button"
                      onClick={() => {
                        onLogout();
                        onClose();
                      }}
                      className="shrink-0 text-[12px] font-medium text-[#F52F4F] hover:underline"
                    >
                      退出登录
                    </button>
                  )}
                </div>
              ) : (
                onOpenLogin && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenLogin();
                    }}
                    className="flex h-10 w-full items-center justify-center rounded-xl bg-[#F52F4F] text-[13.5px] font-semibold text-white hover:bg-[#DE2342]"
                  >
                    登录 / 注册账号
                  </button>
                )
              )}
              <a
                href="/admin/"
                className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] text-[13px] font-medium text-[#444444] transition-colors hover:bg-[#F2F2F2]"
              >
                <Wrench className="h-4 w-4" />
                <span>进入管理后台</span>
              </a>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
