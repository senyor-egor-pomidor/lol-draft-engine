import { test } from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { createSessions } from "../companion/sessions.mjs";
import { handlers } from "../companion/server.mjs";

const origin = "https://127.0.0.1:17443";
const adminOrigin = "http://127.0.0.1:17301";
const grantKey = (grant) => new URLSearchParams(new URL(grant.link).hash.slice(1)).get("join");
const snapshot = {
  draftId: "12345678-4321-4123-a123-123456789abc", revision: 8, step: 8,
  side: "red", kind: "pick", phase: "Первая волна пиков", blue: ["Ясуо"], red: ["Ари"], blueBans: ["Зед"], redBans: ["Дариус"],
};

test("pairing is opt-in, single-use, expiring and revocable", () => {
  let clock = 0;
  const sessions = createSessions(origin, () => clock);
  assert.equal(sessions.redeem("fake"), null);
  clock += 120_001;
  const expired = grantKey(sessions.issue());
  clock += 120_000;
  assert.equal(sessions.redeem(expired), null);
  const grant = grantKey(sessions.issue());
  const viewer = sessions.redeem(grant);
  assert.equal(sessions.redeem(grant), null);
  assert.equal(sessions.read(grant), undefined);
  assert.equal(sessions.read(viewer.token), null);
  assert.equal(sessions.status().connected, true);
  clock += 10_000;
  assert.equal(sessions.status().connected, false);
  assert.equal(sessions.read(viewer.token), null);
  clock = viewer.expires;
  assert.equal(sessions.read(viewer.token), undefined);
  const next = sessions.redeem(grantKey(sessions.issue()));
  sessions.revoke();
  assert.equal(sessions.read(next.token), undefined);
});

test("snapshot rejects malformed data, strips private fields, and expires when Desktop stops publishing", () => {
  let now = 100;
  const sessions = createSessions(origin, () => now);
  const viewer = sessions.redeem(grantKey(sessions.issue()));
  assert.equal(sessions.update({ ...snapshot, blue: ["Ари"] }), false);
  assert.equal(sessions.update({ ...snapshot, privateField: "not for mobile" }), true);
  assert.equal(sessions.update({ ...snapshot, revision: 7 }), false);
  assert.equal(sessions.update({ ...snapshot, red: ["Люкс"] }), false);
  assert.equal(sessions.update(snapshot), true);
  assert.deepEqual(sessions.read(viewer.token), snapshot);
  now += 12_000;
  assert.equal(sessions.read(viewer.token), null);
});

test("HTTP handlers isolate admin and viewer permissions", async () => {
  const sessions = createSessions(origin);
  const routes = handlers(sessions, origin);
  const admin = routes.desktop;
  const mobile = routes.mobile;
  const request = async (handler, path, { method = "GET", token, from, host, data } = {}) => {
    const req = Readable.from(data ? [JSON.stringify(data)] : []);
    req.method = method;
    req.url = path;
    req.headers = { host: host ?? new URL(handler === mobile ? origin : adminOrigin).host,
      ...(token && { authorization: "Bearer " + token }), ...(from && { origin: from }),
      ...(data && { "content-type": "application/json" }) };
    const response = { headers: {},
      setHeader(name, value) { this.headers[name.toLowerCase()] = value; },
      writeHead(status, headers) { this.status = status; Object.assign(this.headers, headers); this.headersSent = true; },
      end(raw) { this.raw = raw; },
    };
    await handler(req, response);
    return response;
  };
  const control = (path, data = {}, overrides = {}) => request(admin, "/desktop/" + path,
    { method: "POST", token: sessions.admin, from: adminOrigin, data, ...overrides });
  assert.equal((await control("issue", {}, { token: null })).status, 401);
  assert.equal((await control("issue", {}, { from: "https://other.invalid" })).status, 403);
  assert.equal((await request(mobile, "/api/state")).status, 401);
  assert.equal((await request(mobile, "/api/state", { host: "other.invalid" })).status, 403);
  const grant = grantKey(JSON.parse((await control("issue")).raw));
  const redeem = () => request(mobile, "/api/redeem", { method:"POST", token: grant, from: origin });
  const viewer = JSON.parse((await redeem()).raw);
  assert.equal((await redeem()).status, 401);
  assert.equal((await control("snapshot", { ...snapshot, privateField: "omit" })).status, 200);
  const read = () => request(mobile, "/api/state", { token: viewer.token });
  assert.deepEqual(JSON.parse((await read()).raw), snapshot);
  assert.equal((await read()).headers["cache-control"], "no-store");
  assert.equal((await request(mobile, "/api/pick", { method: "POST", token: viewer.token, from: origin })).status, 404);
  assert.equal((await control("revoke", {}, { token: viewer.token })).status, 401);
  assert.equal((await control("revoke")).status, 200);
  assert.equal((await read()).status, 401);
});

test("viewer can distinguish expiration and explicit revocation without receiving the draft", () => {
  let now = 0;
  const sessions = createSessions(origin, () => now);
  const expired = sessions.redeem(grantKey(sessions.issue()));
  now = expired.expires;
  assert.equal(sessions.deniedReason(expired.token), "expired");
  assert.equal(sessions.read(expired.token), undefined);
  const revoked = sessions.redeem(grantKey(sessions.issue()));
  sessions.revoke();
  assert.equal(sessions.deniedReason(revoked.token), "revoked");
  assert.equal(sessions.read(revoked.token), undefined);
  assert.equal(sessions.deniedReason("unknown"), "invalid");
});
