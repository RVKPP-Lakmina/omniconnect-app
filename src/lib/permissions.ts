import type { Role } from '@/types';

/**
 * Capability checks that mirror the database (RLS + RPC) and Edge Function rules, so the UI never
 * offers an action the server would refuse. The server remains the real enforcement point.
 */
export const permissions = {
  manageChannels: (role: Role | null) => role === 'admin',
  manageTeam: (role: Role | null) => role === 'admin',
  assign: (role: Role | null) => role === 'admin' || role === 'marketing',
  reply: (role: Role | null) => role === 'admin' || role === 'marketing' || role === 'agent',
  sync: (role: Role | null) => role === 'admin' || role === 'marketing',
  viewActivity: (role: Role | null) => role === 'admin',
  resolveUncertainSend: (role: Role | null) => role === 'admin',
};
