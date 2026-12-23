/* What a visitor has done during this visit. It survives a reload and moving between pages,
   and is gone the next time they come, so the roll starts as negatives again. */
export const visit = {
  get(key) {
    try { return JSON.parse(sessionStorage.getItem(`great-shooter-${key}`)); } catch { return null; }
  },
  set(key, value) {
    try { sessionStorage.setItem(`great-shooter-${key}`, JSON.stringify(value)); } catch {}
  },
};

/** The page that shows this one in a frame: the cinema opens over the page it was entered from (js/way-in.js). */
export const host = window.parent === window ? null : window.parent.tgsCinema ?? null;

/** Calls back when the browser brings this page back just as it was left, for example with Back. Other pages may have
    changed what `visit` holds since then. */
export function onReturn(callback) {
  window.addEventListener('pageshow', (event) => { if (event.persisted) callback(); });
}
