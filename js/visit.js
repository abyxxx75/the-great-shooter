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
