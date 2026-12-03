// Accessibility signals for the page analyzer (our fork), kept apart so the
// analyzer stays within the file-length limit.

// Our fork: inputs that need a label (hidden and button-like ones don't).
export const UNLABELED_EXEMPT_INPUT_TYPES = new Set([
  "hidden",
  "submit",
  "button",
  "reset",
  "image",
]);

/** An element whose accessible name we're collecting (a link or a button). */
export interface OpenNamed {
  tag: "a" | "button";
  named: boolean;
  text: string[];
  /** A button can also be named by a <label for> that points at its id. */
  id?: string;
}

export function hasOwnName(attribs: Record<string, string>) {
  return Boolean(
    attribs["aria-label"]?.trim() ||
    attribs["aria-labelledby"]?.trim() ||
    attribs["title"]?.trim(),
  );
}
