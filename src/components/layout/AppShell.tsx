import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { Logo } from '@/components/common';
import { MobileDrawer } from './MobileDrawer';
import { SidebarContent } from './SidebarContent';

/** Authenticated layout: sidebar on desktop, top bar + drawer on mobile, page content on the right. */
export function AppShell() {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="flex h-full">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-brand focus:px-3 focus:py-2 focus:text-brand-ink"
      >
        Skip to content
      </a>

      <aside className="hidden w-60 shrink-0 flex-col border-r border-line bg-surface p-4 md:flex">
        <div className="mb-6">
          <Logo />
        </div>
        <SidebarContent />
      </aside>

      <div className="fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-surface px-4 md:hidden">
        <Logo />
        <button
          onClick={() => setDrawerOpen(true)}
          aria-label="Open menu"
          className="rounded-md p-2 hover:bg-surface-2"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      <MobileDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />

      <main id="main" className="min-w-0 flex-1 overflow-y-auto pt-14 md:pt-0" tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}
