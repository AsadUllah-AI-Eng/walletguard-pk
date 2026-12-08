/** The id FormField gives the error (when there is one) or the hint, for aria-describedby. */
export function describedBy(id: string, error: string | undefined): string {
  return error ? `${id}-error` : `${id}-hint`;
}
