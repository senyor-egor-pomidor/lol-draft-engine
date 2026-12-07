import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false },
});
after(() => server.close());
const { changeDraft, currentTurn, EMPTY_DRAFT, TURNS, teamPicks, observeClientTurn } = await server.ssrLoadModule("/src/engine/draftSession.ts");
const pool = new Set(Array.from({ length: 22 }, (_, i) => "C" + i));
const apply = (state, change) => changeDraft(state, change, pool, state.revision);
const record = (state, champion) => apply(state, { type: "record", champion });

test("Clash turn order and all phase transitions follow the tournament sequence", () => {
  const groups = ["BRBRBR", "BRRBBR", "RBRB", "RBBR"];
  let state = EMPTY_DRAFT;
  for (const [phase, sides] of groups.entries()) {
    for (const side of sides) {
      const turn = currentTurn(state);
      assert.equal(turn.side, side === "B" ? "blue" : "red");
      assert.equal(turn.phase, ["ban1", "pick1", "ban2", "pick2"][phase]);
      state = record(state, "C" + state.revision);
    }
  }
  assert.equal(currentTurn(state), undefined);
  assert.deepEqual(teamPicks(state, "blue"), ["C6", "C9", "C10", "C17", "C18"]);
  assert.deepEqual(teamPicks(state, "red"), ["C7", "C8", "C11", "C16", "C19"]);
  assert.throws(() => record(state, "C21"), /недоступен/);
  assert.equal(currentTurn(apply(state, { type: "undo" })), TURNS[19]);
});

test("unknown, duplicate and stale commands cannot change draft", () => {
  const state = record(EMPTY_DRAFT, "C0");
  assert.throws(() => record(state, "C0"), /уже/);
  assert.throws(() => record(state, "unknown"), /каталога/);
  assert.throws(() => changeDraft(state, { type: "undo" }, pool, 0), /изменилось/);
  assert.throws(() => apply(state, { type: "correct", index: -1, champion: "C1" }), /недоступен/);
  assert.deepEqual(state.actions, ["C0"]);
});

test("pass, correct, undo and reset preserve order and advance revision", () => {
  let state = record(EMPTY_DRAFT, null);
  state = record(state, "C1");
  assert.throws(() => apply(state, { type: "correct", index: 0, champion: "C1" }), /уже/);
  state = apply(state, { type: "correct", index: 0, champion: "C2" });
  assert.deepEqual(state.actions, ["C2", "C1"]);
  state = apply(state, { type: "undo" });
  assert.deepEqual(state.actions, ["C2"]);
  while (state.actions.length < 6) state = record(state, null);
  assert.throws(() => record(state, null), /каталога/);
  const reset = apply(state, { type: "reset" });
  assert.equal(reset.revision, state.revision + 1);
  assert.deepEqual(reset.actions, []);
});

test("malformed history is rejected and reset recovers", () => {
  const bad = { revision: 1, actions: Array(21).fill(null) };
  assert.throws(() => record(bad, "C0"), /Некорректное/);
  assert.deepEqual(apply(bad, { type: "reset" }), { revision: 2, actions: [] });
});

test("client observation never invents turn order or grants manual actions", () => {
  assert.equal(observeClientTurn({ connected: false }).status, "unavailable");
  assert.equal(observeClientTurn({ connected: true, gameflow_phase: "Lobby" }).kind, null);
  const observed = observeClientTurn({
    connected: true, gameflow_phase: "ChampSelect", champ_select: { is_ban_phase: true, is_my_turn: true },
  });
  assert.deepEqual(observed, { source: "client", status: "selection", kind: "ban", localTurn: true });
});

test("saved manual draft restores offline and rejects a conflicting revision", async () => {
  const { parseSavedDraft, startDraft, saveDraft } = await server.ssrLoadModule("/src/features/draft/draftStorage.ts");
  const id = "0886f829-4e56-49b0-b084-6f83bddae955";
  let raw = null;
  const storage = { getItem: () => raw, setItem: (_key, value) => { raw = value; } };
  const draft = startDraft(storage, id);
  const next = saveDraft(storage, draft, record(draft, "C8"));
  assert.deepEqual(startDraft(storage, "new-window"), next);
  assert.throws(() => saveDraft(storage, draft, record(draft, "C9")), /другом окне/);
  assert.equal(parseSavedDraft(JSON.stringify({version:1,draftId:id, revision:2, actions:["C8","C8"]})), null);
  assert.equal(parseSavedDraft(JSON.stringify({version:1,draftId:id, revision:7, actions:[null,null,null,null,null,null,null]})), null);
  assert.equal(parseSavedDraft("{broken"), null);
});
