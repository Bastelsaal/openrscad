// Turns a script's `$export_filename` into a safe file name. The value is
// untrusted: a shared link carries someone else's script, and on desktop the
// name ends up in a path. So it is reduced to a plain base name here, once, for
// every export (browser download, native save dialog, "Open in").

/** The base name when the script doesn't choose one. */
export const DEFAULT_EXPORT_NAME = "openrscad";

/** Extensions the app writes. A script may include one ("box.stl"); the format
 *  is picked in the UI, so it is replaced rather than doubled. */
const EXPORT_EXT = /\.(stl|off|obj|3mf|amf|dxf|svg|png|zip)$/i;

/** Invisible characters: C0/C1 controls plus the zero-width and bidi marks that
 *  can make a name display as something else ("gnp.exe" tricks). */
const INVISIBLE =
  /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g; // eslint-disable-line no-control-regex

/** Device names Windows refuses as a file name, whatever the extension. */
const WINDOWS_RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i;

/** File systems cap a name at 255 bytes; leave room for the extension and a
 *  browser's " (1)" suffix. */
const MAX_BYTES = 200;

function truncateUtf8(s: string, maxBytes: number): string {
  const encoder = new TextEncoder();
  let bytes = 0;
  let out = "";
  for (const ch of s) {
    bytes += encoder.encode(ch).length;
    if (bytes > maxBytes) break;
    out += ch;
  }
  return out;
}

/** The file name for an export: the script's `$export_filename` made safe, or
 *  `fallback` when it is unset or nothing usable is left, plus `.ext`. */
export function exportFileName(
  raw: string,
  ext: string,
  fallback = DEFAULT_EXPORT_NAME,
): string {
  const cleaned = raw
    .normalize("NFC")
    .replace(INVISIBLE, "")
    .replace(/[/\\:*?"<>|]/g, "_") // separators, and what Windows forbids
    .trim()
    .replace(EXPORT_EXT, "")
    .replace(/^[.\s]+/, ""); // no hidden files, no ".."
  let base = truncateUtf8(cleaned, MAX_BYTES).replace(/[.\s]+$/, "");
  if (WINDOWS_RESERVED.test(base)) base = `_${base}`;
  return `${base || fallback}.${ext}`;
}
