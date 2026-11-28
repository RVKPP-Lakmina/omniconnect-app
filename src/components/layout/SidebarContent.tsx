import { SidebarNav } from './SidebarNav';
import { UserPanel } from './UserPanel';
import { WorkspaceSwitcher } from './WorkspaceSwitcher';

/** The sidebar body, shared by the desktop sidebar and the mobile drawer. */
export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <>
      <WorkspaceSwitcher />
      <SidebarNav onNavigate={onNavigate} />
      <UserPanel />
    </>
  );
}
