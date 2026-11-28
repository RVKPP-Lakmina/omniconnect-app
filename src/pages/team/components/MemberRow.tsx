import { Trash2 } from 'lucide-react';
import { InitialsAvatar } from '@/components/common';
import { Badge, Button, Select } from '@/components/ui';
import { ROLE_LABEL, ROLES } from '@/constants/labels';
import type { Member, Role } from '@/types';

interface MemberRowProps {
  member: Member;
  isCurrentUser: boolean;
  /** Admins can re-role or remove everyone except themselves. */
  canEdit: boolean;
  onChangeRole: (role: Role) => void;
  onRemove: () => void;
}

export function MemberRow({
  member,
  isCurrentUser,
  canEdit,
  onChangeRole,
  onRemove,
}: MemberRowProps) {
  const name = member.display_name || member.email;

  return (
    <div className="flex items-center gap-3 p-4">
      <InitialsAvatar name={name} tone="brand" />

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">
          {name}
          {isCurrentUser && <Badge className="ml-2">You</Badge>}
        </p>
        <p className="truncate text-xs text-muted">{member.email}</p>
      </div>

      {canEdit ? (
        <>
          <Select
            aria-label={`Role for ${member.email}`}
            value={member.role}
            onChange={(e) => onChangeRole(e.target.value as Role)}
          >
            {ROLES.map((value) => (
              <option key={value} value={value}>
                {ROLE_LABEL[value]}
              </option>
            ))}
          </Select>

          <Button
            size="icon"
            variant="ghost"
            aria-label={`Remove ${member.email}`}
            className="text-bad"
            onClick={onRemove}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </>
      ) : (
        <Badge tone="brand">{ROLE_LABEL[member.role]}</Badge>
      )}
    </div>
  );
}
