const TRASHED_DATE_FORMAT = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
});

/** The day a Design was trashed, as the Trash row reads it: `Nov 23`. */
export function formatTrashedDate(deletedAt: number): string {
  return TRASHED_DATE_FORMAT.format(deletedAt);
}
