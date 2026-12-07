import { randomBytes, timingSafeEqual } from "node:crypto";

const token = () => randomBytes(32).toString("base64url");
const matches = (provided, expected) => typeof provided === "string" && typeof expected === "string"
  && provided.length === expected.length && timingSafeEqual(Buffer.from(provided, "ascii"), Buffer.from(expected, "ascii"));
const validName = (value) => typeof value === "string" && /^[\p{L}\p{M}\p{N} .'’\-]{1,48}$/u.test(value);

export function createSessions(origin, now = Date.now) {
  const admin = token();
  let grant = null;
  let viewer = null;
  let revoked = null;
  let snapshot = null;
  let publishedAt = 0;
  const valid = (item) => item !== null && item.expires > now();
  return {
    admin,
    authorizeAdmin: (key) => matches(key, admin),
    issue() {
      if (valid(viewer)) revoked = viewer;
      viewer = null;
      grant = { key: token(), expires: now() + 120_000 };
      return { link: origin + "/#join=" + grant.key, expires: grant.expires };
    },
    redeem(key) {
      if (!valid(grant) || !matches(key, grant.key)) return null;
      grant = null;
      viewer = { key: token(), expires: now() + 30 * 60_000, lastSeen: now() };
      return { token: viewer.key, expires: viewer.expires };
    },
    revoke() { if (valid(viewer)) revoked = viewer; grant = null; viewer = null; },
    deniedReason(key) {
      if (viewer && matches(key, viewer.key) && !valid(viewer)) return "expired";
      if (valid(revoked) && matches(key, revoked.key)) return "revoked";
      return "invalid";
    },
    status: () => ({ pending: valid(grant), connected: valid(viewer) && now() - viewer.lastSeen < 9000 }),
    update(data) {
      if (!data || !Number.isSafeInteger(data.revision) || data.revision < data.step ||
          typeof data.draftId !== "string" || !/^[a-f0-9-]{36}$/.test(data.draftId) ||
          !Number.isInteger(data.step) || data.step < 0 || data.step > 20 ||
          !["blue", "red", null].includes(data.side) || !["ban", "pick", null].includes(data.kind) ||
          !["Первая волна банов", "Первая волна пиков", "Вторая волна банов", "Финальные пики", "Драфт завершён"].includes(data.phase) ||
          ![data.blue, data.red, data.blueBans, data.redBans].every((team) => Array.isArray(team) && team.length <= 5 && team.every(validName))) return false;
      const recorded = [...data.blue, ...data.red, ...data.blueBans, ...data.redBans];
      if (new Set(recorded).size !== recorded.length || recorded.length > data.step) return false;
      if (snapshot?.draftId === data.draftId && data.revision < snapshot.revision) return false;
      const { draftId, revision, step, side, kind, phase, blue, red, blueBans, redBans } = data;
      const next = { draftId, revision, step, side, kind, phase, blue: [...blue], red: [...red], blueBans: [...blueBans], redBans: [...redBans] };
      if (snapshot?.draftId === draftId && snapshot.revision === revision && JSON.stringify(snapshot) !== JSON.stringify(next)) return false;
      publishedAt = now();
      snapshot = next;
      return true;
    },
    read(key) {
      if (!valid(viewer) || !matches(key, viewer.key)) return undefined;
      viewer.lastSeen = now();
      return now() - publishedAt < 12_000 ? snapshot : null;
    },
  };
}
