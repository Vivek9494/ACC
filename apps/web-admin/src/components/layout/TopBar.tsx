import { ADMIN_USER_ROLE_LABELS } from '@acc/types';
import { ChevronDown, LogOut, Menu, Settings, X } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router';

import { navItemForPath } from '@/app/nav';
import { useAuth } from '@/auth/auth-context';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

function initials(firstName: string, lastName: string): string {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase() || '?';
}

export function TopBar({
  mobileOpen,
  onToggleMobile,
}: {
  mobileOpen: boolean;
  onToggleMobile: () => void;
}): React.ReactElement {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const section = navItemForPath(pathname);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-border bg-white/95 px-4 backdrop-blur md:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          className="inline-flex size-11 items-center justify-center rounded-[15px] text-navy hover:bg-navy-tint md:hidden"
          aria-label={mobileOpen ? 'Close navigation' : 'Open navigation'}
          aria-expanded={mobileOpen}
          aria-controls="app-sidebar"
          onClick={onToggleMobile}
        >
          {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
        <h1 className="truncate text-xl font-bold tracking-tight text-navy md:text-2xl">
          {section?.label ?? 'Admin'}
        </h1>
      </div>

      {user ? (
        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center gap-3 rounded-[15px] px-2 py-1.5 outline-none hover:bg-navy-tint/60 focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(1,180,186,0.35)]">
            <span className="flex size-9 items-center justify-center rounded-full bg-teal-tint text-xs font-bold text-teal-text">
              {initials(user.firstName, user.lastName)}
            </span>
            <span className="hidden text-left leading-tight sm:block">
              <span className="block text-sm font-semibold text-navy">
                {user.firstName} {user.lastName}
              </span>
              <span className="block text-xs text-navy-secondary">{ADMIN_USER_ROLE_LABELS[user.role]}</span>
            </span>
            <ChevronDown className="size-4 text-navy-secondary" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 rounded-[15px]">
            <DropdownMenuLabel className="font-normal">
              <span className="block text-sm font-semibold text-navy">
                {user.firstName} {user.lastName}
              </span>
              <span className="block text-xs text-navy-secondary">{user.mobileNumber}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void navigate('/settings')}>
              <Settings />
              Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => void logout()}>
              <LogOut />
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </header>
  );
}
