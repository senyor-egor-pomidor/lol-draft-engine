import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createServer } from "vite";

const server = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false },
});
after(() => server.close());
const { computeDraftAnalytics, computeClashBanPlan } = await server.ssrLoadModule("/src/engine/draftEngine.ts");
const { CHAMPIONS } = await server.ssrLoadModule("/src/data/champions.ts");

const midChampions = CHAMPIONS.filter((champion) => champion.roles.includes("MID"));
const draft = {
  myRole: "MID",
  phase: "BLIND",
  allies: Array(5).fill(null),
  enemies: Array(5).fill(null),
  bannedIds: new Set(),
  userPool: new Set(),
  catalog: null,
};

test("an exhausted roster yields no recommendations", () => {
  const result = computeDraftAnalytics({ ...draft, bannedIds: new Set(midChampions.map(({ id }) => id)) });
  assert.equal(result.card1, undefined);
  assert.equal(result.card2, undefined);
  assert.deepEqual(result.allPoolRanked, []);
  assert.deepEqual(result.allTeamRanked, []);
});

test("a single legal choice appears once", () => {
  const [picked, available, ...banned] = midChampions;
  const result = computeDraftAnalytics({
    ...draft,
    enemies: [null, null, picked.id, null, null],
    bannedIds: new Set(banned.map(({ id }) => id)),
  });
  assert.deepEqual(result.allPoolRanked.map(({ champ }) => champ.id), [available.id]);
  assert.equal(result.card1.champ.id, available.id);
  assert.equal(result.card2, undefined);
});

test("local scores do not claim win rates", () => {
  for (const phase of ["BLIND", "COUNTER"]) {
    const result = computeDraftAnalytics({ ...draft, phase, enemies: [null, null, "Ahri", null, null] });
    for (const card of [...result.allPoolRanked, ...result.allTeamRanked]) {
      assert.match(card.metric, /^Эвристика/);
      assert.doesNotMatch(card.metric, /%|WR/);
    }
  }
});

test("recognized Clash portraits without verified figures do not produce ban recommendations", () => {
  const player = { rank: "GOLD", role: "MID", champs: [
    { id: "Ahri", masteryK: 0, wrPct: 0, games: 0, inRanked: true },
    { id: "Sylas", masteryK: 0, wrPct: 0, inMastery: true },
  ] };
  assert.deepEqual(computeClashBanPlan([player]), { wave1: [], wave2: [] });
  player.champs[1].masteryK = 220;
  const result = computeClashBanPlan([player]);
  assert.deepEqual(result.wave1.map(({ champId }) => champId), ["Sylas"]);
  assert.doesNotMatch(result.wave1[0].reason, /0 игр/);
});
