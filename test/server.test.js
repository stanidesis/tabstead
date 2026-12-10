import test from "node:test";
import assert from "node:assert/strict";
import { startServer } from "./helpers.js";

const ws = (id, updatedAt, tabs = [], extra = {}) => ({
  id,
  kind: "workspace",
  updatedAt,
  data: { name: id, tabs: tabs.map((url) => ({ url, title: url })) },
  ...extra,
});

test("server", async (t) => {
  const server = await startServer();
  t.after(() => server.stop());
  const { post, get } = server;

  await t.test("health needs no sign-in", async () => {
    assert.deepEqual(await get("/api/health"), { status: 200, body: { ok: true } });
  });

  await t.test("rejects requests without a valid token", async () => {
    assert.equal((await post("/api/sync", { since: 0 })).status, 401);
    assert.equal((await post("/api/sync", { since: 0 }, "not-a-token")).status, 401);
  });

  await t.test("rejects a wrong password", async () => {
    const res = await post("/api/login", { username: "tester", password: "nope-nope" });
    assert.equal(res.status, 401);
  });

  const login = async (deviceName) => (await post("/api/login", { username: "tester", password: server.password, deviceName })).body.token;
  const a = await login("A");
  const b = await login("B");
  assert.ok(a && b && a !== b);

  await t.test("a pushed record reaches the other device, not the sender", async () => {
    const push = await post("/api/sync", { deviceId: "a", deviceName: "A", since: 0, changes: [ws("w1", 1000, ["https://a.test"])], open: ["w1"] }, a);
    assert.deepEqual(push.body.accepted, ["w1"]);
    assert.deepEqual(push.body.changes, []);
    assert.equal(push.body.rev, 1);

    const pull = await post("/api/sync", { deviceId: "b", deviceName: "B", since: 0, changes: [] }, b);
    assert.equal(pull.body.changes.length, 1);
    assert.equal(pull.body.changes[0].data.tabs[0].url, "https://a.test");
    assert.equal(pull.body.rev, 1);
    assert.deepEqual(pull.body.devices.map((d) => [d.name, d.open]), [["A", ["w1"]]]);

    const again = await post("/api/sync", { deviceId: "b", since: 1, changes: [] }, b);
    assert.deepEqual(again.body.changes, []);
  });

  await t.test("the newest version wins; an older push is refused and corrected", async () => {
    const newer = await post("/api/sync", { deviceId: "b", since: 1, changes: [ws("w1", 3000, ["https://b.test"])] }, b);
    assert.deepEqual(newer.body.accepted, ["w1"]);

    const stale = await post("/api/sync", { deviceId: "a", since: 1, changes: [ws("w1", 2000, ["https://stale.test"])] }, a);
    assert.deepEqual(stale.body.accepted, []);
    assert.equal(stale.body.changes[0].data.tabs[0].url, "https://b.test");
    assert.equal(stale.body.changes[0].updatedAt, 3000);
  });

  await t.test("deletions travel as tombstones and are left out of exports", async () => {
    await post("/api/sync", { deviceId: "a", since: 2, changes: [ws("w2", 4000), ws("w1", 5000, [], { deleted: true })] }, a);
    const pull = await post("/api/sync", { deviceId: "b", since: 2, changes: [] }, b);
    assert.deepEqual(pull.body.changes.map((c) => [c.id, c.deleted]).sort(), [["w1", true], ["w2", false]]);
    const exported = await get("/api/export", a);
    assert.deepEqual(exported.body.records.map((r) => r.id), ["w2"]);
  });

  await t.test("a client ahead of the server is told to resend everything", async () => {
    const res = await post("/api/sync", { deviceId: "a", since: 999, changes: [] }, a);
    assert.equal(res.body.resync, true);
  });

  await t.test("malformed changes are refused", async () => {
    const res = await post("/api/sync", { since: 0, changes: [{ id: "x", kind: "nonsense", updatedAt: 1 }] }, a);
    assert.equal(res.status, 400);
  });

  await t.test("signing out invalidates the token", async () => {
    assert.equal((await post("/api/logout", {}, b)).status, 200);
    assert.equal((await post("/api/sync", { since: 0 }, b)).status, 401);
  });

  await t.test("repeated wrong passwords get throttled", async () => {
    let last;
    for (let i = 0; i < 6; i++) last = await post("/api/login", { username: "tester", password: "wrong-wrong" });
    assert.equal(last.status, 429);
  });
});

test("the account follows the environment across restarts", async () => {
  const first = await startServer();
  const login = (server, password) => server.post("/api/login", { username: "tester", password });
  const token = (await login(first, first.password)).body.token;
  await first.post("/api/sync", { since: 0, changes: [ws("w1", 1000, ["https://a.test"])] }, token);
  await first.stop({ keep: true });

  // Same password: nothing changes, the old token still works.
  const second = await startServer({ dir: first.dir });
  assert.equal((await second.post("/api/sync", { since: 0, changes: [] }, token)).body.changes.length, 1);
  await second.stop({ keep: true });

  // New password: it replaces the old one and signs existing browsers out. Data stays.
  const third = await startServer({ dir: first.dir, password: "a brand new password" });
  try {
    assert.equal((await login(third, first.password)).status, 401);
    assert.equal((await third.post("/api/sync", { since: 0, changes: [] }, token)).status, 401);
    const fresh = (await login(third, "a brand new password")).body.token;
    assert.equal((await third.post("/api/sync", { since: 0, changes: [] }, fresh)).body.changes.length, 1);
  } finally {
    await third.stop();
  }
});
