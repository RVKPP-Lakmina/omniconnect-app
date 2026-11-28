/** Central TanStack Query keys so invalidation never drifts from the queries that use them. */
export const queryKeys = {
  memberships: (userId?: string) => ['memberships', userId] as const,
  accounts: (workspaceId: string | null) => ['accounts', workspaceId] as const,
  members: (workspaceId: string | null) => ['members', workspaceId] as const,
  conversations: (workspaceId: string | null) => ['conversations', workspaceId] as const,
  messages: (conversationId: string) => ['messages', conversationId] as const,
  messagesRoot: ['messages'] as const,
  webhookEvents: (workspaceId: string | null) => ['webhook_events', workspaceId] as const,
  assetSelection: (selectionId: string | null) => ['selection', selectionId] as const,
};
