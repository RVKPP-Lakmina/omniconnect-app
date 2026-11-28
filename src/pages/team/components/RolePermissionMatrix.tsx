import { Check, Minus } from 'lucide-react';
import { Card } from '@/components/ui';
import { ROLE_LABEL, ROLES } from '@/constants/labels';
import { PERMISSION_MATRIX } from '@/constants/permissions';

export function RolePermissionMatrix() {
  return (
    <Card className="overflow-x-auto p-5">
      <h2 className="font-semibold">What each role can do</h2>

      <table className="mt-4 w-full min-w-[34rem] text-sm">
        <thead>
          <tr className="text-left text-xs text-muted">
            <th className="pb-2 font-medium">Capability</th>
            {ROLES.map((role) => (
              <th key={role} className="pb-2 text-center font-medium">
                {ROLE_LABEL[role]}
              </th>
            ))}
          </tr>
        </thead>

        <tbody className="divide-y divide-line">
          {PERMISSION_MATRIX.map((row) => (
            <tr key={row.capability}>
              <td className="py-2 pr-3">{row.capability}</td>
              {ROLES.map((role) => (
                <td key={role} className="py-2 text-center">
                  {row.roles[role] ? (
                    <Check className="mx-auto h-4 w-4 text-ok" aria-label="Allowed" />
                  ) : (
                    <Minus className="mx-auto h-4 w-4 text-muted/50" aria-label="Not allowed" />
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
