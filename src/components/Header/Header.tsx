import { Menu, Search } from 'lucide-react';

interface HeaderProps {
  currentRoute: string;
  onNavigate: (hash: string) => void;
  onOpenSearch: () => void;
  onOpenDrawer: () => void;
}

export function PeanutLogo() {
  return (
    <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#F52F4F] text-white shadow-sm">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
        <path
          d="M12 3.5c-2.6 0-4.6 1.85-4.6 4.2 0 1.45.75 2.55 1.1 3.3.3.65.25 1.45-.1 2.05-.7 1.2-1.5 2.1-1.5 3.65 0 2.5 2.15 4.3 5.1 4.3s5.1-1.8 5.1-4.3c0-1.55-.8-2.45-1.5-3.65-.35-.6-.4-1.4-.1-2.05.35-.75 1.1-1.85 1.1-3.3 0-2.35-2-4.2-4.6-4.2Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="8.1" r="1.15" fill="currentColor" />
        <circle cx="12" cy="16.2" r="1.35" fill="currentColor" />
      </svg>
    </span>
  );
}

const DESKTOP_LINKS = [
  { label: '发现', hash: '#/', match: (r: string) => r === '/' || r.startsWith('/event/') },
  { label: '分析', hash: '#/analyze', match: (r: string) => r === '/analyze' },
  { label: '热榜', hash: '#/trending', match: (r: string) => r === '/trending' },
  { label: '我的', hash: '#/profile', match: (r: string) => r === '/profile' },
];

export function Header({ currentRoute, onNavigate, onOpenSearch, onOpenDrawer }: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 h-14 border-b border-[#F0F0F0] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between px-3 sm:px-5">
        <button
          type="button"
          onClick={() => onNavigate('#/')}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg pr-2 text-left transition-opacity hover:opacity-85"
          aria-label="返回花生首页"
        >
          <PeanutLogo />
          <span className="font-display text-[19px] font-bold tracking-tight text-[#303030]">
            花生
          </span>
        </button>

        <nav className="hidden items-center gap-1 md:flex" aria-label="主导航">
          {DESKTOP_LINKS.map(link => {
            const active = link.match(currentRoute);
            return (
              <button
                key={link.hash}
                type="button"
                onClick={() => onNavigate(link.hash)}
                className={`relative inline-flex h-10 items-center rounded-full px-4 text-[14px] font-medium transition-colors ${
                  active
                    ? 'bg-[#FFF1F3] text-[#F52F4F]'
                    : 'text-[#666666] hover:bg-[#F7F7F7] hover:text-[#303030]'
                }`}
              >
                {link.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenSearch}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#303030] transition-colors hover:bg-[#F5F5F5]"
            aria-label="打开搜索"
          >
            <Search className="h-[20px] w-[20px]" strokeWidth={1.9} />
          </button>
          <button
            type="button"
            onClick={onOpenDrawer}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#303030] transition-colors hover:bg-[#F5F5F5]"
            aria-label="打开菜单"
          >
            <Menu className="h-[21px] w-[21px]" strokeWidth={1.9} />
          </button>
        </div>
      </div>
    </header>
  );
}
