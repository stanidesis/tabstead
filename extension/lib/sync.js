// Sync with the TabStead server.
//
// Each round is: pull what changed on the server, merge it into local state
// (and into open windows), then push what changed here. The server keeps the
// newest version of each record; tab lists that changed on both sides are
// merged here before pushing, so neither side's tabs are lost.

import * as store from "./store.js";
import * as ws from "./workspaces.js";
import { mergeLayouts, mergeTabs, normalizeTabs, pruneGroups, sameGroups, sameStructure } from "./model.js";

export class SyncError extends Error {}

async function call(path, body, token) {
  const cfg = await store.getCfg();
  if (!cfg.serverUrl) throw new SyncError("No server configured.");
  let res;
  try {
    res = await fetch(cfg.serverUrl + path, {
      method: "POST",
      headers: { "content-type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}) },
      body: JSON.stringify(body),
    });
  } catch {
    throw new SyncError("Can't reach the server.");
  }
  let json = null;
  try {
    json = await res.json();
  } catch {
    // not JSON
  }
  if (res.status === 401 && token) {
    await store.setCfg({ token: null });
    throw new SyncError("Signed out by the server. Please sign in again.");
  }
  if (!res.ok) throw new SyncError(json?.error || `Server error (${res.status}).`);
  return json;
}

export async function login({ serverUrl, username, password, deviceName }) {
  const url = serverUrl.trim().replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(url)) throw new SyncError("The server address has to start with https:// (or http://).");
  const before = await store.getCfg();
  await store.ensureDevice();
  await store.setCfg({ serverUrl: url, deviceName: deviceName?.trim() || before.deviceName || "Browser" });
  let token;
  try {
    ({ token } = await call("/api/login", { username, password, deviceName }));
  } catch (err) {
    await store.setCfg({ serverUrl: before.serverUrl, deviceName: before.deviceName });
    throw err;
  }
  // A different server or account starts from scratch: send everything.
  const fresh = before.serverUrl !== url || before.username !== username;
  if (fresh) {
    await store.locked(async () => {
      for (const rec of await store.getRecs()) await store.saveRec({ ...rec, dirty: true, base: [] }, { touch: false });
    });
  }
  await store.setCfg({ token, username, lastError: null, ...(fresh ? { since: 0 } : {}) });
}

export async function logout() {
  const cfg = await store.getCfg();
  if (cfg.token) await call("/api/logout", {}, cfg.token).catch(() => {});
  await store.setCfg({ token: null });
}

function take(remote) {
  return {
    id: remote.id,
    kind: remote.kind,
    data: remote.data,
    updatedAt: remote.updatedAt,
    deleted: !!remote.deleted,
    dirty: false,
    base: remote.kind === "workspace" && !remote.deleted ? remote.data?.tabs || [] : undefined,
  };
}

// Under the lock. Returns nothing; updates records and open windows.
async function applyRemote(changes) {
  if (!changes?.length) return;
  await ws.snapshotAll(); // don't lose a tab change made a moment ago
  for (const remote of changes) {
    const local = await store.getRec(remote.id);
    let next;
    if (!local || !local.dirty) {
      next = take(remote);
    } else if (remote.kind === "workspace" && !remote.deleted && !local.deleted) {
      const tabs = normalizeTabs(mergeTabs(local.base || [], local.data.tabs || [], remote.data.tabs || []));
      const [older, newer] = remote.updatedAt > local.updatedAt ? [local, remote] : [remote, local];
      const groups = pruneGroups({ ...older.data.groups, ...newer.data.groups }, tabs);
      // Saved links and the archived flag each carry their own time stamp, so
      // one side's tab changes don't undo the other side's edit to those.
      const later = (key) => ((local.data[key] || 0) > (remote.data[key] || 0) ? local : remote);
      const linksFrom = later("linksAt");
      const archiveFrom = later("archivedAt");
      const asRemote =
        linksFrom === remote &&
        archiveFrom === remote &&
        sameStructure(tabs, remote.data.tabs) &&
        sameGroups(groups, pruneGroups(remote.data.groups, remote.data.tabs));
      if (asRemote && newer === remote) {
        next = take(remote);
      } else {
        next = {
          ...local,
          data: {
            ...local.data,
            name: newer.data.name,
            icon: newer.data.icon,
            tabs,
            groups,
            links: linksFrom.data.links,
            linksAt: linksFrom.data.linksAt,
            archived: archiveFrom.data.archived,
            archivedAt: archiveFrom.data.archivedAt,
            archivedFrom: archiveFrom.data.archivedFrom,
          },
          updatedAt: Math.max(local.updatedAt, remote.updatedAt) + 1,
          dirty: true,
          base: remote.data.tabs || [],
        };
      }
    } else if (remote.kind === "layout" && !remote.deleted && !local.deleted) {
      const localNewer = local.updatedAt > remote.updatedAt;
      const data = localNewer ? mergeLayouts(local.data, remote.data) : mergeLayouts(remote.data, local.data);
      next = { ...local, data, updatedAt: Math.max(local.updatedAt, remote.updatedAt) + 1, dirty: true };
    } else {
      next = remote.updatedAt > local.updatedAt ? take(remote) : local;
    }
    if (next === local) continue;
    await store.saveRec(next, { touch: false });

    if (next.kind === "workspace") {
      const windowId = await ws.windowOf(next.id);
      if (windowId === null) continue;
      if (next.deleted || next.data.archived) await ws.unbind(windowId);
      else await ws.reconcileWindow(windowId, next.data);
    }
  }
  ws.hooks.bindingsChanged(); // names may have changed
}

async function round(changes) {
  const cfg = await store.getCfg();
  const unsaved = new Set((await store.getWorkspaces()).filter((w) => w.data.unsaved).map((w) => w.id));
  const open = Object.values(await ws.getBindings()).filter((id) => !unsaved.has(id));
  return call(
    "/api/sync",
    { deviceId: cfg.deviceId, deviceName: cfg.deviceName, since: cfg.since || 0, changes, open },
    cfg.token
  );
}

const wire = (r) => ({ id: r.id, kind: r.kind, data: r.data, updatedAt: r.updatedAt, deleted: !!r.deleted });

async function syncOnce() {
  let pull = await round([]);
  if (pull.resync) {
    // The server knows less than we thought (new or restored database).
    await store.locked(async () => {
      for (const rec of await store.getRecs()) await store.saveRec({ ...rec, dirty: true }, { touch: false });
    });
    await store.setCfg({ since: 0 });
    pull = await round([]);
  }
  await store.locked(() => applyRemote(pull.changes));
  await store.setCfg({ since: pull.rev });

  const dirty = await store.locked(async () => (await store.getRecs()).filter((r) => r.dirty && r.updatedAt && !r.data?.unsaved));
  let devices = pull.devices;
  if (dirty.length) {
    const push = await round(dirty.map(wire));
    const accepted = new Set(push.accepted);
    await store.locked(async () => {
      for (const sent of dirty) {
        if (!accepted.has(sent.id)) continue;
        const now = await store.getRec(sent.id);
        if (!now || now.updatedAt !== sent.updatedAt) continue; // changed again meanwhile
        const base = sent.kind === "workspace" && !sent.deleted ? sent.data.tabs || [] : undefined;
        await store.saveRec({ ...now, dirty: false, base }, { touch: false });
      }
      await applyRemote(push.changes);
    });
    await store.setCfg({ since: push.rev });
    devices = push.devices;
  }
  await chrome.storage.session.set({ devices: devices || [] });
  // A browser that hasn't been updated may still send names like "🏠 House".
  await store.locked(() => ws.adoptNameIcons());
}

let running = null;
let again = false;

// Safe to call as often as you like; overlapping calls collapse into one more round.
export async function syncNow() {
  const cfg = await store.getCfg();
  if (!cfg.token || !cfg.serverUrl) return;
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        await syncOnce();
      } while (again);
      await store.setCfg({ lastSyncAt: Date.now(), lastError: null });
    } catch (err) {
      console.warn("Sync failed:", err);
      await store.setCfg({ lastError: err instanceof SyncError ? err.message : String(err) });
    } finally {
      running = null;
    }
  })();
  return running;
}
