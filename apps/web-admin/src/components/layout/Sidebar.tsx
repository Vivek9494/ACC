import { NavLink } from 'react-router';

import { navItemsFor } from '@/app/nav';
import { useAuth } from '@/auth/auth-context';
import { cn } from '@/lib/utils';

export function Sidebar({
  mobileOpen,
  onNavigate,
}: {
  /** Below md: drawer open state. */
  mobileOpen?: boolean;
  /** Called after a nav click so the mobile drawer can close. */
  onNavigate?: () => void;
}): React.ReactElement {
  const { user } = useAuth();
  const items = user ? navItemsFor(user.role) : [];

  return (
    <aside
      id="app-sidebar"
      className={cn(
        'fixed inset-y-0 left-0 z-40 flex h-screen w-60 shrink-0 flex-col text-white transition-transform duration-200 md:sticky md:translate-x-0',
        // md–lg: icons only; lg+: full labels
        'md:w-16 lg:w-60',
        mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0',
      )}
      style={{ backgroundImage: 'var(--grad-navy)' }}
    >
      <div className="flex h-16 items-center gap-3 border-b border-white/15 px-3 md:justify-center lg:justify-start lg:px-5">
        <img
          src="/brand/asc-logo.png"
          alt="Hariprabodham Cricket Club logo"
          width={36}
          height={36}
          className="size-9 shrink-0 object-contain"
        />
        <div className="min-w-0 leading-tight md:hidden lg:block">
          <p className="truncate text-sm font-bold text-white">Hariprabodham Cricket Club</p>
          <p className="text-xs text-white/60">Admin Dashboard</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-4 lg:px-3" aria-label="Main">
        {items.map(({ path, label, icon: Icon, available }) => (
          <NavLink
            key={path}
            to={path}
            title={label}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'group relative flex items-center gap-3 rounded-[15px] px-3 py-2.5 text-sm font-semibold outline-none transition-[background,color] focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[color:rgba(1,180,186,0.35)]',
                'md:justify-center lg:justify-start',
                isActive
                  ? 'nav-active'
                  : 'text-white/85 hover:bg-white/10 hover:text-white',
              )
            }
          >
            <Icon className="size-5 shrink-0" />
            <span className="flex-1 max-md:inline md:hidden lg:inline">{label}</span>
            {!available ? (
              <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-white/70 uppercase max-md:inline md:hidden lg:inline">
                Soon
              </span>
            ) : null}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-white/15 px-3 py-3 text-xs text-white/50 max-md:block md:hidden lg:block">
        Data hosted in Canada
      </div>
    </aside>
  );
}
