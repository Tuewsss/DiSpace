/** True when a key press is meant for a form field, not for the screen. */
export function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLSelectElement ||
    target instanceof HTMLTextAreaElement
  );
}

/** True while a modal dialog or a context menu is open: screen shortcuts wait for it to close. */
export function overlayOpen(): boolean {
  return document.querySelector('[aria-modal="true"], [role="menu"]') !== null;
}

/** Ctrl on Windows (Cmd would be the Mac equivalent). */
export function ctrl(e: KeyboardEvent): boolean {
  return e.ctrlKey || e.metaKey;
}

/** F5 or Ctrl+R: in a browser they reload the page, which here would throw the result away. */
export function isReload(e: KeyboardEvent): boolean {
  return e.key === "F5" || (ctrl(e) && e.key.toLowerCase() === "r");
}

/** Browser shortcuts of the webview that make no sense in the app: print, find, view source... */
export function isBrowserShortcut(e: KeyboardEvent): boolean {
  return isReload(e) || (ctrl(e) && !e.altKey && ["p", "f", "g", "u", "j"].includes(e.key.toLowerCase()));
}
