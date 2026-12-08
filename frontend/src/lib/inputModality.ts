/**
 * Records whether the user last used the keyboard or a pointer, as `data-input` on <html>.
 *
 * Browsers decide :focus-visible with their own heuristics, and some (e.g. after a click that
 * re-renders the clicked control, or programmatic focus following a click) still show the ring
 * for mouse users. index.css hides focus rings unless `data-input="keyboard"`, so rings appear
 * only during keyboard navigation.
 */
const NAVIGATION_KEYS = new Set([
  "Tab", "Enter", " ", "Escape", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown",
]);

export type InputModality = "keyboard" | "pointer";

function setModality(modality: InputModality): void {
  const root = document.documentElement;
  if (root.dataset.input !== modality) root.dataset.input = modality;
}

/** Installs the listeners once; returns a function that removes them (used by tests). */
export function trackInputModality(): () => void {
  const onKeyDown = (event: KeyboardEvent): void => {
    // Typing text or pressing shortcuts is not navigation; only keys that move or activate focus count.
    if (event.metaKey || event.altKey || event.ctrlKey) return;
    if (NAVIGATION_KEYS.has(event.key)) setModality("keyboard");
  };
  const onPointerDown = (): void => setModality("pointer");
  document.addEventListener("keydown", onKeyDown, true);
  document.addEventListener("pointerdown", onPointerDown, true);
  return () => {
    document.removeEventListener("keydown", onKeyDown, true);
    document.removeEventListener("pointerdown", onPointerDown, true);
  };
}
