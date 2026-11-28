import { X } from 'lucide-react';
import { Logo } from '@/components/common';
import { SidebarContent } from './SidebarContent';

interface MobileDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function MobileDrawer({ open, onClose }: MobileDrawerProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
      <button
        className="absolute inset-0 bg-slate-950/50"
        onClick={onClose}
        aria-label="Close menu"
      />
      <div className="absolute inset-y-0 left-0 flex w-72 flex-col bg-surface p-4">
        <div className="mb-6 flex items-center justify-between">
          <Logo />
          <button
            onClick={onClose}
            aria-label="Close menu"
            className="rounded-md p-1.5 hover:bg-surface-2"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <SidebarContent onNavigate={onClose} />
      </div>
    </div>
  );
}
