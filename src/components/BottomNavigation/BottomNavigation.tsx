import { Bell, Home, PlusSquare, User } from 'lucide-react';

interface BottomNavigationProps {
  currentRoute: string;
  unreadCount?: number;
  onNavigate: (hash: string) => void;
}

const ITEMS = [
  { key: 'home', label: '首页', hash: '#/', icon: Home, match: (r: string) => r === '/' || r.startsWith('/event/') || r === '/trending' },
  { key: 'analyze', label: '分析', hash: '#/analyze', icon: PlusSquare, match: (r: string) => r === '/analyze' },
  { key: 'notifications', label: '动态', hash: '#/notifications', icon: Bell, match: (r: string) => r === '/notifications' },
  { key: 'profile', label: '我的', hash: '#/profile', icon: User, match: (r: string) => r === '/profile' },
];

export function BottomNavigation({
  currentRoute,
  unreadCount = 0,
  onNavigate,
}: BottomNavigationProps) {
  return (
    <nav
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-[#F0F0F0] bg-white/95 backdrop-blur-md md:hidden"
      aria-label="底部导航"
    >
      <div className="mx-auto grid h-14 max-w-lg grid-cols-4">
        {ITEMS.map(item => {
          const Icon = item.icon;
          const active = item.match(currentRoute);
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onNavigate(item.hash)}
              className={`relative flex flex-col items-center justify-center gap-0.5 transition-colors ${
                active ? 'text-[#F52F4F]' : 'text-[#888888]'
              }`}
              aria-label={item.label}
              aria-current={active ? 'page' : undefined}
            >
              <span className="relative">
                <Icon className="h-[21px] w-[21px]" strokeWidth={active ? 2.2 : 1.75} />
                {item.key === 'notifications' && unreadCount > 0 && (
                  <span className="absolute -right-1.5 -top-1 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-[#F52F4F] px-1 text-[9px] font-bold text-white tabular-nums">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </span>
              <span className={`text-[10.5px] leading-none ${active ? 'font-semibold' : 'font-medium'}`}>
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
