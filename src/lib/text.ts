/** Up to two uppercase initials for avatars; "?" when the name is empty. */
export function initials(name: string): string {
  const letters = name
    .split(/\s+/)
    .map((word) => word[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('');

  return letters.toUpperCase() || '?';
}
