// A fresh document gets a fresh ID, even when the browser clones sessionStorage
// into a duplicated tab. Only a reload should resume the same writer.
function documentId(key) {
  const id = globalThis.crypto?.randomUUID?.() || Date.now() + "-" + Math.random().toString(36).slice(2);
  try {
    const previous = sessionStorage.getItem(key);
    if (previous && performance.getEntriesByType("navigation")[0]?.type === "reload") return previous;
    sessionStorage.setItem(key, id);
  } catch { /* A new tab can still explicitly take over a saved paper. */ }
  return id;
}

export function createStore(key, tabId = documentId(key + ".tab")) {
  let raw = null, value = {}, persistent = true;
  const preferencesKey = key + ".preferences";

  function pull() {
    if (!persistent) return false;
    try {
      const next = localStorage.getItem(key);
      if (next === raw) return false;
      const parsed = next === null ? {} : JSON.parse(next);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("bad_store");
      value = parsed;
      raw = next;
      return true;
    } catch {
      // Do not overwrite unreadable data or replace unsaved edits with an old snapshot.
      persistent = false;
      return false;
    }
  }
  pull();
  try {
    localStorage.setItem(key + ".probe", "1");
    localStorage.removeItem(key + ".probe");
  } catch { persistent = false; }

  return {
    key, tabId, pull,
    get ok() { return persistent; },
    get value() { return value; },
    get preferences() {
      try { return JSON.parse(localStorage.getItem(preferencesKey)) || value; }
      catch { return value; }
    },
    setPreferences(preferences) {
      try { localStorage.setItem(preferencesKey, JSON.stringify(preferences)); }
      catch { /* UI preferences can be session-only. */ }
    },
    // Keep the read, conflict check and write in one synchronous critical section.
    run(change) {
      const locks = globalThis.navigator?.locks;
      return persistent && locks ? locks.request(key, change) : change();
    },
    write(data, { requireStorage = false } = {}) {
      const revision = Number.isSafeInteger(value.revision) ? value.revision + 1 : 1;
      const next = JSON.stringify({ ...data, revision, tabId, updatedAt: Date.now() });
      if (persistent) {
        try {
          // Also check the exact snapshot for legacy records and browsers without Web Locks.
          if (localStorage.getItem(key) !== raw) return "conflict";
          localStorage.setItem(key, next);
        } catch {
          if (requireStorage) return "failed";
          persistent = false;
        }
      } else if (requireStorage) return "failed";
      raw = next;
      // Never alias live answers/flags/history: the next edit must not change the baseline.
      value = JSON.parse(next);
      return persistent ? "saved" : "memory";
    }
  };
}

function hasAnswer(r) {
  return r.done || r.a?.some(v => v != null);
}

export function mergeProgress(current, incoming) {
  const p = { ...current.p };
  for (const [id, added] of Object.entries(incoming.p)) {
    const local = p[id];
    if (!local) { p[id] = added; continue; }
    // Rendering the list creates blank records. They must not hide imported work.
    // An export date is not an edit timestamp for each individual answer.
    const answer = hasAnswer(local) ? local : added;
    p[id] = {
      ...answer, flag: local.flag || added.flag, note: local.note || added.note,
      n: Math.max(local.n, added.n)
    };
  }
  const history = current.history.slice();
  if (!incoming.history.length) return { p, history };
  const key = h => JSON.stringify([h.at, h.c, h.t, h.secs, h.scope]);
  const index = new Map(history.map((h, i) => [key(h), i]));
  for (const h of incoming.history) {
    const id = key(h);
    if (!index.has(id)) {
      index.set(id, history.length);
      history.push(h);
    } else if (!history[index.get(id)].detail && h.detail) {
      history[index.get(id)] = h;
    }
  }
  return { p, history: history.sort((a, b) => a.at.localeCompare(b.at)) };
}
