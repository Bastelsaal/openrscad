// Matching for the right dock's filter field. One query narrows both the
// customizer parameters and the Objects list, so the rules live here once.
import type { Param } from "./customizer";
import type { ObjectRow } from "./objectTree";

/** Case- and accent-insensitive form ("Höhe" and "hohe" compare equal). */
function fold(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

/** True when every whitespace-separated word of `query` occurs somewhere in
 *  `texts`. Words match independently, so "wall lid" finds `lid_wall`. An empty
 *  query matches everything. */
export function matchesQuery(
  query: string,
  texts: (string | null | undefined)[],
): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = fold(texts.filter(Boolean).join("\n"));
  return words.every((w) => haystack.includes(w));
}

/** Parameters matching by variable name, description or group. The name counts
 *  even when a description replaces it as the visible label, because the name
 *  is what the script uses. */
export function filterParams(params: Param[], query: string): Param[] {
  return params.filter((p) =>
    matchesQuery(query, [p.name, p.description, p.group]),
  );
}

/** Objects rows matching by their source label. */
export function filterObjects(rows: ObjectRow[], query: string): ObjectRow[] {
  return rows.filter((r) => matchesQuery(query, [r.label]));
}
