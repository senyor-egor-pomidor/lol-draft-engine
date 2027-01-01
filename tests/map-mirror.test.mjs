import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { watch: null, middlewareMode: true, hmr: false, ws: false },
});
after(() => server.close());

const geometry = await server.ssrLoadModule("/src/features/mapMirror/geometry.ts");
const profiles = await server.ssrLoadModule("/src/features/mapMirror/profiles.ts");
const adapterMod = await server.ssrLoadModule("/src/features/mapMirror/adapter.ts");

const native = await server.ssrLoadModule("/src/features/mapMirror/native.ts");
const client = await server.ssrLoadModule("/src/mapMirror.ts");
const quadDisplays = adapterMod.MOCK_DISPLAY_SCENARIOS.quad;

test("virtual desktop bounds and projection handle negative coordinates, portrait and mixed DPI", () => {
  const bounds = geometry.computeVirtualDesktopBounds(quadDisplays);
  assert.equal(bounds.x, -1080);
  assert.equal(bounds.y, -1440);
  assert.equal(bounds.width, 2560 + 1920 - -1080);
  assert.equal(bounds.height, 1920 - -1440);

  const proj = geometry.projectDisplaysToCanvas(quadDisplays, 520, 320, 24);
  assert.equal(proj.items.length, 4);
  for (const item of proj.items) {
    assert.ok(item.rect.x >= 20 && item.rect.x + item.rect.width <= 500);
    assert.ok(item.rect.y >= 20 && item.rect.y + item.rect.height <= 300);
  }
  const top34 = proj.items.find((i) => i.display.id === "disp-top-34");
  const center27 = proj.items.find((i) => i.display.id === "disp-center-27");
  assert.ok(top34.rect.y < center27.rect.y, "34\" upper monitor projects above 27\" center monitor");
  assert.ok(top34.rect.width > center27.rect.width, "34\" ultrawide projects wider than 27\" monitor");

  const above = geometry.findDisplayDirectlyAbove(center27.display, quadDisplays);
  assert.equal(above?.id, "disp-top-34");
  assert.equal(geometry.findDisplayDirectlyAbove(top34.display, quadDisplays), null);
});

test("display assignment validation detects conflict, unavailable, disconnected, single and empty states", () => {
  const ok = geometry.validateDisplayAssignment("disp-top-34", "disp-center-27", quadDisplays);
  assert.equal(ok.valid, true);
  assert.equal(ok.hasConflict, false);

  const conflict = geometry.validateDisplayAssignment("disp-top-34", "disp-top-34", quadDisplays);
  assert.equal(conflict.valid, false);
  assert.equal(conflict.hasConflict, true);
  assert.equal(conflict.error?.code, "DISPLAY_CONFLICT");

  const issueDisplays = adapterMod.MOCK_DISPLAY_SCENARIOS["quad-issue"];
  const unavail = geometry.validateDisplayAssignment("disp-left-side", "disp-center-27", issueDisplays);
  assert.equal(unavail.valid, false);
  assert.equal(unavail.error?.code, "SOURCE_UNAVAILABLE");

  const disconn = geometry.validateDisplayAssignment("disp-top-34", "disp-right-side", issueDisplays);
  assert.equal(disconn.valid, false);
  assert.equal(disconn.error?.code, "DISPLAY_DISCONNECTED");

  const single = geometry.validateDisplayAssignment("disp-center-27", "disp-center-27", adapterMod.MOCK_DISPLAY_SCENARIOS.single);
  assert.equal(single.valid, false);
  assert.equal(single.hasSingleMonitor, true);
  assert.ok(single.warnings.length > 0);

  const empty = geometry.validateDisplayAssignment(null, null, []);
  assert.equal(empty.valid, false);
  assert.equal(empty.error?.code, "DISPLAY_DISCONNECTED");
});

test("capture calibration clamps bounds, nudges with 1px/16px steps, and preserves aspect ratio on corner resize", () => {
  const src = quadDisplays[0]; // 3440x1440
  const start = { x: 3000, y: 1000, width: 320, height: 320 };

  const nudged1 = geometry.nudgeCaptureRegion(start, 1, -1, src);
  assert.deepEqual(nudged1, { x: 3001, y: 999, width: 320, height: 320 });

  const nudgedShift = geometry.nudgeCaptureRegion(start, 16 * 40, 16 * 40, src);
  assert.equal(nudgedShift.x + nudgedShift.width, 3440);
  assert.equal(nudgedShift.y + nudgedShift.height, 1440);

  const resizedLocked = geometry.resizeCaptureRegionFromCorner(start, "se", 60, 10, src, true);
  assert.equal(resizedLocked.width, resizedLocked.height, "1:1 ratio stays locked on SE resize");

  const resizedNW = geometry.resizeCaptureRegionFromCorner(start, "nw", -40, -10, src, true);
  assert.equal(resizedNW.x + resizedNW.width, start.x + start.width, "SE anchor stays pinned on NW resize");
  assert.equal(resizedNW.width, resizedNW.height, "1:1 ratio stays locked on NW resize");

  const resizedFree = geometry.resizeCaptureRegionFromCorner(start, "se", 80, 20, src, false);
  assert.equal(resizedFree.width, 400);
  assert.equal(resizedFree.height, 340);
});

test("output Top Center preset centers minimap cleanly along the top edge beneath the upper monitor", () => {
  const outDisplay = quadDisplays[1]; // Lenovo 27" 2560x1440
  const capture = { x: 3085, y: 1085, width: 338, height: 338 };
  const baseOut = profiles.createBuiltInProfiles()[0].output;

  const topCenter = geometry.computeOutputPreset("top-center", outDisplay, capture, {
    ...baseOut,
    scale: 1.6,
    topMarginPx: 0,
  });
  assert.equal(topCenter.preset, "top-center");
  assert.equal(topCenter.y, 0);
  assert.equal(topCenter.width, topCenter.height);
  assert.equal(topCenter.x, Math.round((2560 - topCenter.width) / 2));

  const fs = geometry.computeOutputPreset("fullscreen", outDisplay, capture, topCenter);
  assert.equal(fs.fullscreen, true);
  assert.equal(fs.width, 2560);
  assert.equal(fs.height, 1440);
});

test("profile CRUD supports built-ins, user create/rename/save/duplicate/delete and recovers from bad storage", () => {
  const mem = new Map();
  const storage = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => mem.set(k, v),
  };

  let list = profiles.loadProfiles(storage);
  assert.equal(list.length, 3);
  assert.deepEqual(
    list.map((p) => p.name),
    ["League of Legends", "Dota 2", "Custom"],
  );

  // Built-in cannot be deleted or renamed directly
  assert.throws(() => profiles.deleteUserProfile(list, "builtin-lol"), /нельзя удалить/);
  assert.throws(() => profiles.renameUserProfile(list, "builtin-lol", "Renamed"), /нельзя переименовать/);

  // Create, rename, duplicate, save, delete
  const createdRes = profiles.createUserProfile(list, "Clash 34→27", list[0], () => "user-1");
  list = createdRes.profiles;
  assert.equal(list.length, 4);

  list = profiles.renameUserProfile(list, "user-1", "Clash Main");
  assert.equal(list.find((p) => p.id === "user-1").name, "Clash Main");

  const dupRes = profiles.duplicateUserProfile(list, "builtin-lol", () => "user-2");
  list = dupRes.profiles;
  assert.equal(dupRes.created.builtIn, false);
  assert.match(dupRes.created.name, /копия/);

  list = profiles.saveProfileChanges(list, "user-1", {
    sourceDisplayId: "disp-top-34",
    outputDisplayId: "disp-center-27",
    captureRegion: { x: 100, y: 200, width: 300, height: 300 },
    aspectLocked: true,
    output: list[0].output,
  });
  assert.equal(list.find((p) => p.id === "user-1").captureRegion.x, 100);

  profiles.persistProfiles(list, storage);
  const reloaded = profiles.loadProfiles(storage);
  assert.equal(reloaded.length, 5);

  list = profiles.deleteUserProfile(list, "user-2");
  assert.equal(list.length, 4);

  // Corrupt storage recovers gracefully to 3 built-in profiles
  storage.setItem(profiles.PROFILES_STORAGE_KEY, "{broken-json");
  assert.equal(profiles.loadProfiles(storage).length, 3);
});

test("MockMapMirrorAdapter runs honest session lifecycle without fabricating FPS telemetry", async () => {
  const adapter = adapterMod.createMapMirrorAdapter("quad");
  assert.equal(adapter.mode, "mock");

  const displays = await adapter.listDisplays();
  assert.equal(displays.length, 4);

  // Conflict rejected cleanly
  const bad = await adapter.startSession({
    profileId: "builtin-lol",
    profileName: "League of Legends",
    sourceDisplayId: "disp-top-34",
    outputDisplayId: "disp-top-34",
    captureRegion: { x: 3000, y: 1000, width: 320, height: 320 },
    output: profiles.createBuiltInProfiles()[0].output,
  });
  assert.equal(bad.status, "error");
  assert.equal(bad.error?.code, "DISPLAY_CONFLICT");

  // Valid start -> pause -> resume -> stop
  const started = await adapter.startSession({
    profileId: "builtin-lol",
    profileName: "League of Legends",
    sourceDisplayId: "disp-top-34",
    outputDisplayId: "disp-center-27",
    captureRegion: { x: 3000, y: 1000, width: 320, height: 320 },
    output: profiles.createBuiltInProfiles()[0].output,
  });
  assert.equal(started.status, "running");
  assert.equal(started.telemetry.actualFps, null, "mock adapter must never fabricate actual FPS");
  assert.equal(started.telemetry.actualFpsSource, "unavailable");

  const paused = await adapter.pauseSession();
  assert.equal(paused.status, "paused");

  const resumed = await adapter.resumeSession();
  assert.equal(resumed.status, "running");

  const stopped = await adapter.stopSession();
  assert.equal(stopped.status, "idle");

  // Error scenario rejects cleanly
  await assert.rejects(() => adapter.setMockScenario("error"), /Desktop Duplication/);
});


const source = {id:"opaque-a",x:-440,y:-1440,width:3440,height:1440,primary:false,rotation:0,hz:144,dpi:96};
const target = {...source,id:"opaque-b",x:0,y:0,width:2560,hz:200,primary:true};
const req = { profileName:"test",profileId:"builtin-lol",gameTag:"lol",
  sourceDisplayId:source.id,outputDisplayId:target.id,
  captureRegion:{x:3085,y:1085,width:338,height:338},
  output:{...profiles.createBuiltInProfiles()[0].output,targetFps:0} };

test("native coordinates use local pixels exactly once at 100–175% DPI", () => {
  for(const dpi of [96,120,144,168]) {
    const m={...source,dpi};
    assert.equal(native.displayInfo(m,0).scaleFactor,dpi/96);
    const p=native.toNative(req,m);
    assert.deepEqual(client.pixelCrop(p.crop,m,false),req.captureRegion);
    assert.equal(p.width*p.scale,541);
    assert.equal(p.placement,"topCenter");
    assert.equal(p.fps,0);
    assert.equal(p.game,"league");
    assert.equal(native.toNative({...req,output:{...req.output,topMarginPx:25,y:25}},m).placement,"custom");
  }
  assert.throws(()=>native.toNative({...req,outputDisplayId:source.id},source));
});

test("native defaults never bind mock IDs and corrupt editor does not silently reset",()=>{
  assert.ok(native.parseEditor(null).profiles.every(p=>!p.sourceDisplayId&&!p.outputDisplayId));
  assert.throws(()=>native.parseEditor({profiles:[{}],active:"a"}));
});

test("native Start is serialized, Stop wins and old events cannot restore playback",async()=>{
  let handler;
  let state={revision:0,phase:"idle",profile:null,error:null,stats:null};
  const calls=[];
  const a=new native.NativeMapMirrorAdapter({
    monitors:async()=>[source,target], status:async()=>state,
    subscribe:async fn=>{handler=fn;return ()=>{}},
    start:async p=>{calls.push("start");state={...state,revision:1,phase:"starting",profile:p}},
    stop:async()=>{calls.push("stop");state={...state,revision:3,phase:"idle",profile:null}}
  });
  const off=a.subscribe(()=>{});
  await a.listDisplays();
  await Promise.all([a.startSession(req),a.startSession(req),a.stopSession()]);
  assert.deepEqual(calls,["start","stop"]);
  handler({...state,revision:2,phase:"running"});
  assert.equal((await a.getSession()).status,"idle");
  assert.equal((await a.getSession()).telemetry.actualFps,null);
  off();
});

test("native telemetry propagates real stats without fabricating unavailable latency", async () => {
  let handler;
  const baseState = { revision: 0, phase: "idle", profile: null, error: null, stats: null };
  const a = new native.NativeMapMirrorAdapter({
    monitors: async () => [source, target],
    status: async () => baseState,
    subscribe: async (fn) => { handler = fn; return () => {}; },
    start: async () => {},
    stop: async () => {},
  });
  const off = a.subscribe(() => {});
  await a.listDisplays();
  handler({
    revision: 4,
    phase: "running",
    profile: native.toNative(req, source),
    error: null,
    stats: {
      fps: 60.01,
      dropped: 12,
      processingMs: 0.198,
      latencyMs: null,
      workingSetBytes: 64613580,
      cpuPercent: 0.56,
    },
  });
  const snap = await a.getSession();
  assert.equal(snap.status, "running");
  assert.equal(snap.telemetry.actualFpsSource, "native");
  assert.equal(snap.telemetry.actualFps, 60.01);
  assert.equal(snap.telemetry.latencyMs, null);
  assert.equal(snap.telemetry.processingMs, 0.198);
  assert.equal(snap.telemetry.cpuPercent, 0.56);
  off();
});
