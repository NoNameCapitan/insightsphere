/**
 * How many records of a long list are printed: whole pages, and always far
 * enough to include the record someone opened from a link or came back to.
 */
export function printedCount(asked: number, selectedIndex: number, pageSize: number): number {
  return Math.max(asked, Math.ceil((selectedIndex + 1) / pageSize) * pageSize);
}
