/** Sort orders shared by the lists that can be sorted by name or recency */
export type NameSort = 'recent' | 'name-asc' | 'name-desc';

export const NAME_SORT_OPTIONS: { value: NameSort; label: string }[] = [
  { value: 'recent', label: 'Recently changed' },
  { value: 'name-asc', label: 'Name A → Z' },
  { value: 'name-desc', label: 'Name Z → A' },
];

export function nameSortLabel(sort: NameSort): string {
  return NAME_SORT_OPTIONS.find((o) => o.value === sort)?.label ?? sort;
}
