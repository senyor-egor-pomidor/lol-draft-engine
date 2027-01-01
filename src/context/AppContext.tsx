import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  CHAMPIONS,
  DEFAULT_DDRAGON_VER,
  DdragonCatalog,
  DdragonChampInfo,
  RoleId,
  fetchLiveDdragonCatalog,
} from "../data/champions";
import {
  LcuSnapshot,
  MirrorNavStatus,
  THEMES,
  TabId,
  ThemeId,
  ThemeTokens,
} from "../types/app";
import {
  APP_VERSION_FALLBACK,
  UPDATE_CHECK_INTERVAL_MS,
  UpdateChannel,
  UpdaterCheckResult,
  UpdaterConfigInfo,
  UpdaterDownloadResult,
  UpdaterProgressEvent,
  UpdaterUiState,
  buildDemoUpdaterState,
  loadUpdateChannel,
  mapCheckResultToUiState,
  saveUpdateChannel,
} from "../features/updater/updaterModel";

const POOL_KEY = "lol_draft_v3_pool";
const THEME_KEY = "lol_draft_theme";

function loadPool(): Set<string> {
  try {
    const r = localStorage.getItem(POOL_KEY);
    if (r) {
      const a = JSON.parse(r);
      if (Array.isArray(a)) return new Set(a);
    }
  } catch { /* */ }
  return new Set();
}

function loadTheme(): ThemeId {
  try {
    const param = new URLSearchParams(window.location.search).get("theme") as ThemeId | null;
    if (param && param in THEMES) return param;
    const t = localStorage.getItem(THEME_KEY) as ThemeId | null;
    if (t && t in THEMES) return t;
  } catch { /* */ }
  return "obsidian";
}

function loadInitialTab(): TabId {
  try {
    const raw = new URLSearchParams(window.location.search).get("tab")?.toUpperCase();
    if (raw === "DRAFT" || raw === "LIVE" || raw === "CLASH" || raw === "TRAIN" || raw === "POOL" || raw === "MIRROR") {
      return raw;
    }
  } catch { /* */ }
  return "DRAFT";
}

interface AppContextValue {
  isDemo: boolean;
  catalog: DdragonCatalog | null;
  ver: string;
  allChamps: DdragonChampInfo[];
  themeId: ThemeId;
  th: ThemeTokens;
  selectTheme: (next: ThemeId) => void;
  tab: TabId;
  setTab: (t: TabId) => void;
  mirrorSessionStatus: MirrorNavStatus;
  setMirrorSessionStatus: (s: MirrorNavStatus) => void;
  hasActiveDraft: boolean;
  setHasActiveDraft: (v: boolean) => void;
  lcu: LcuSnapshot;
  lcuError: boolean;
  isLive: boolean;
  pool: Set<string>;
  togglePool: (id: string) => void;
  importMastery: () => void;
  clearPool: () => void;
  pinned: boolean;
  togglePin: () => void;
  minimize: () => void;
  close: () => void;
  remoteModalOpen: boolean;
  setRemoteModalOpen: (v: boolean) => void;
  openRemoteModal: () => void;
  updateModalOpen: boolean;
  setUpdateModalOpen: (v: boolean) => void;
  updateChannel: UpdateChannel;
  setUpdateChannel: (ch: UpdateChannel) => void;
  updaterState: UpdaterUiState;
  hasAvailableUpdate: boolean;
  checkForUpdates: (opts?: { silent?: boolean; channel?: UpdateChannel }) => Promise<void>;
  downloadUpdate: () => Promise<void>;
  cancelUpdateDownload: () => Promise<void>;
  installAndRestartUpdate: () => Promise<void>;
  opggMatchups: Record<string, number>;
  opggGames: Record<string, number>;
  opggLiveActive: boolean;
  opggMatchupKey: string | null;
  fetchOpggForEnemy: (enemyId: string | null, role: RoleId) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const DEMO_POOL = new Set([
  "Ahri", "Orianna", "Sylas", "Syndra", "Viktor", "Yasuo", "Yone", "Zed",
  "Jinx", "Caitlyn", "Kaisa", "Ornn", "Darius", "Thresh", "Lulu", "LeeSin",
]);

const DEMO_LCU: LcuSnapshot = {
  connected: true,
  summoner_name: "senyor#EUNE",
  gameflow_phase: "ChampSelect",
  top_mastery_ids: [517, 103, 61, 134, 157, 222, 412, 51],
  champ_select: {
    timer_phase: "BAN_PICK",
    is_ban_phase: false,
    is_my_turn: true,
    my_action_type: "pick",
    time_left_ms: 24000,
    local_player_cell_id: 2,
    my_team: [
      { cell_id: 0, champion_id: 516, champion_pick_intent: 0, assigned_position: "top" },
      { cell_id: 1, champion_id: 64, champion_pick_intent: 0, assigned_position: "jungle" },
      { cell_id: 2, champion_id: 0, champion_pick_intent: 517, assigned_position: "middle" },
      { cell_id: 3, champion_id: 222, champion_pick_intent: 0, assigned_position: "bottom" },
      { cell_id: 4, champion_id: 412, champion_pick_intent: 0, assigned_position: "utility" },
    ],
    their_team: [
      { cell_id: 5, champion_id: 122, champion_pick_intent: 0, assigned_position: "" },
      { cell_id: 6, champion_id: 234, champion_pick_intent: 0, assigned_position: "" },
      { cell_id: 7, champion_id: 103, champion_pick_intent: 0, assigned_position: "" },
      { cell_id: 8, champion_id: 51, champion_pick_intent: 0, assigned_position: "" },
      { cell_id: 9, champion_id: 117, champion_pick_intent: 0, assigned_position: "" },
    ],
    my_bans: [238, 157, 266, 89, 121],
    their_bans: [134, 777, 112, 145, 53],
  },
};

export function AppProvider({ children }: { children: React.ReactNode }) {
  const isDemo = useMemo(
    () => !isTauri() && new URLSearchParams(window.location.search).get("demo") === "1",
    []
  );
  const demoUpdaterParam = useMemo(
    () => (isDemo ? new URLSearchParams(window.location.search).get("updater") : null),
    [isDemo]
  );

  const [catalog, setCatalog] = useState<DdragonCatalog | null>(null);
  const ver = catalog?.version || DEFAULT_DDRAGON_VER;

  const [themeId, setThemeId] = useState<ThemeId>(loadTheme);
  const th = THEMES[themeId];
  const [tab, setTab] = useState<TabId>(loadInitialTab);
  const [mirrorSessionStatus, setMirrorSessionStatus] = useState<MirrorNavStatus>("idle");
  const [hasActiveDraft, setHasActiveDraft] = useState(false);
  const [pinned, setPinned] = useState(false);

  const [lcu, setLcu] = useState<LcuSnapshot>(() =>
    isDemo
      ? DEMO_LCU
      : {
          connected: false,
          summoner_name: null,
          gameflow_phase: "Disconnected",
          top_mastery_ids: [],
          champ_select: null,
        }
  );
  const [lcuError, setLcuError] = useState(false);

  const [pool, setPool] = useState<Set<string>>(() => (isDemo ? DEMO_POOL : loadPool()));
  const [seeded, setSeeded] = useState(false);
  const [remoteModalOpen, setRemoteModalOpen] = useState(false);

  // Native Updater state (zero user repo input, Stable default / Beta opt-in)
  const [updateModalOpen, setUpdateModalOpen] = useState(() => Boolean(demoUpdaterParam));
  const [updateChannel, setUpdateChannelState] = useState<UpdateChannel>(() =>
    loadUpdateChannel(typeof localStorage !== "undefined" ? localStorage : undefined)
  );
  const [appVersion, setAppVersion] = useState(APP_VERSION_FALLBACK);
  const [updaterState, setUpdaterState] = useState<UpdaterUiState>(() =>
    demoUpdaterParam
      ? buildDemoUpdaterState(demoUpdaterParam, "stable")
      : {
          status: "idle",
          channel: loadUpdateChannel(typeof localStorage !== "undefined" ? localStorage : undefined),
          currentVersion: APP_VERSION_FALLBACK,
          checkedAt: null,
        }
  );
  const updaterCheckInFlightRef = useRef(false);

  const [opggMatchups, setOpggMatchups] = useState<Record<string, number>>({});
  const [opggGames, setOpggGames] = useState<Record<string, number>>({});
  const [opggLiveActive, setOpggLiveActive] = useState(false);
  const [opggMatchupKey, setOpggMatchupKey] = useState<string | null>(null);
  const opggRequestRef = useRef(0);
  const opggCacheRef = useRef<
    Record<string, { counters: Record<string, number>; games: Record<string, number> }>
  >({});

  const selectTheme = useCallback((next: ThemeId) => {
    setThemeId(next);
    localStorage.setItem(THEME_KEY, next);
  }, []);

  useEffect(() => {
    fetchLiveDdragonCatalog().then((c) => {
      if (c) setCatalog(c);
    });
  }, []);

  // Load installed app version from Rust once on startup (non-blocking)
  useEffect(() => {
    if (!isTauri()) return;
    invoke<UpdaterConfigInfo>("updater_get_config")
      .then((cfg) => {
        if (cfg?.current_version) {
          setAppVersion(cfg.current_version);
          setUpdaterState((prev) =>
            prev.status === "idle" ? { ...prev, currentVersion: cfg.current_version } : prev
          );
        }
      })
      .catch(() => {});
  }, []);

  const checkForUpdates = useCallback(
    async (opts?: { silent?: boolean; channel?: UpdateChannel }) => {
      const targetChannel = opts?.channel ?? updateChannel;
      if (updaterCheckInFlightRef.current) return;

      if (!isTauri()) {
        if (isDemo) {
          setUpdaterState(buildDemoUpdaterState(demoUpdaterParam || "up_to_date", targetChannel));
        } else {
          setUpdaterState({
            status: "no_releases",
            channel: targetChannel,
            currentVersion: appVersion,
            message: "Автоматические обновления доступны в установленном Desktop-приложении Windows.",
            checkedAt: String(Math.floor(Date.now() / 1000)),
          });
        }
        return;
      }

      updaterCheckInFlightRef.current = true;
      if (!opts?.silent) {
        setUpdaterState((prev) => ({
          status: "checking",
          channel: targetChannel,
          currentVersion: prev.currentVersion || appVersion,
          checkedAt: "checkedAt" in prev ? prev.checkedAt : null,
        }));
      }

      try {
        const res = await invoke<UpdaterCheckResult>("updater_check", {
          channel: targetChannel,
        });
        const nextState = mapCheckResultToUiState(res);
        setUpdaterState((prev) => {
          // During silent background checks, don't overwrite an active download or ready-to-install state
          if (opts?.silent && (prev.status === "downloading" || prev.status === "ready_to_install" || prev.status === "installing")) {
            return prev;
          }
          // During silent background checks offline, preserve quiet idle/up_to_date without bothering the user
          if (opts?.silent && nextState.status === "error" && prev.status === "idle") {
            return nextState;
          }
          return nextState;
        });
      } catch (err) {
        if (!opts?.silent) {
          setUpdaterState({
            status: "error",
            channel: targetChannel,
            currentVersion: appVersion,
            message: "Не удалось выполнить проверку обновлений. Попробуйте позже.",
            technicalDetails: err instanceof Error ? err.message : String(err),
            checkedAt: String(Math.floor(Date.now() / 1000)),
          });
        }
      } finally {
        updaterCheckInFlightRef.current = false;
      }
    },
    [updateChannel, isDemo, demoUpdaterParam, appVersion]
  );

  const setUpdateChannel = useCallback(
    (next: UpdateChannel) => {
      setUpdateChannelState(next);
      saveUpdateChannel(next, typeof localStorage !== "undefined" ? localStorage : undefined);
      void checkForUpdates({ silent: false, channel: next });
    },
    [checkForUpdates]
  );

  // Automatic non-blocking background check on startup + every 6 hours
  useEffect(() => {
    if (!isTauri()) return;
    const startupTimer = window.setTimeout(() => {
      void checkForUpdates({ silent: true });
    }, 1800);
    const periodicTimer = window.setInterval(() => {
      void checkForUpdates({ silent: true });
    }, UPDATE_CHECK_INTERVAL_MS);
    return () => {
      window.clearTimeout(startupTimer);
      window.clearInterval(periodicTimer);
    };
  }, [checkForUpdates]);

  // Trigger a fresh check when user manually opens modal and no check has run yet
  useEffect(() => {
    if (updateModalOpen && updaterState.status === "idle") {
      void checkForUpdates({ silent: false });
    }
  }, [updateModalOpen, updaterState.status, checkForUpdates]);

  // Subscribe to native download progress events from Rust
  useEffect(() => {
    if (!isTauri()) return;
    let alive = true;
    let off: (() => void) | undefined;
    listen<UpdaterProgressEvent>("updater-progress", (evt) => {
      if (!alive) return;
      const p = evt.payload;
      if (p.phase === "downloading") {
        setUpdaterState((prev) => {
          if (prev.status !== "downloading" && prev.status !== "update_available") return prev;
          return {
            status: "downloading",
            channel: prev.channel,
            currentVersion: prev.currentVersion,
            availableVersion: prev.availableVersion,
            downloadedBytes: p.downloaded_bytes,
            totalBytes: p.total_bytes ?? prev.sizeBytes,
            percent: p.percent,
            pubDate: prev.pubDate,
            notes: prev.notes,
            sizeBytes: p.total_bytes ?? prev.sizeBytes,
            canInstall: prev.canInstall,
            signingConfigured: prev.signingConfigured,
            checkedAt: prev.checkedAt,
          };
        });
      }
    }).then((unlisten) => {
      if (!alive) unlisten();
      else off = unlisten;
    });
    return () => {
      alive = false;
      off?.();
    };
  }, []);

  const downloadUpdate = useCallback(async () => {
    if (updaterState.status !== "update_available") return;
    const snap = updaterState;
    setUpdaterState({
      status: "downloading",
      channel: snap.channel,
      currentVersion: snap.currentVersion,
      availableVersion: snap.availableVersion,
      downloadedBytes: 0,
      totalBytes: snap.sizeBytes,
      percent: 0,
      pubDate: snap.pubDate,
      notes: snap.notes,
      sizeBytes: snap.sizeBytes,
      canInstall: snap.canInstall,
      signingConfigured: snap.signingConfigured,
      checkedAt: snap.checkedAt,
    });

    if (!isTauri()) {
      setUpdaterState({
        status: "error",
        channel: snap.channel,
        currentVersion: snap.currentVersion,
        message: "Загрузка подписанного обновления доступна только в Desktop-приложении Windows.",
        technicalDetails: null,
        checkedAt: String(Math.floor(Date.now() / 1000)),
      });
      return;
    }

    try {
      const res = await invoke<UpdaterDownloadResult>("updater_download");
      if (res.cancelled) {
        setUpdaterState(snap);
      } else if (res.ok) {
        setUpdaterState({
          status: "ready_to_install",
          channel: snap.channel,
          currentVersion: snap.currentVersion,
          availableVersion: res.version || snap.availableVersion,
          downloadedBytes: res.downloaded_bytes,
          notes: snap.notes,
          checkedAt: snap.checkedAt,
        });
      } else {
        setUpdaterState({
          status: "error",
          channel: snap.channel,
          currentVersion: snap.currentVersion,
          message: res.message,
          technicalDetails: res.technical_details,
          checkedAt: String(Math.floor(Date.now() / 1000)),
        });
      }
    } catch (err) {
      setUpdaterState({
        status: "error",
        channel: snap.channel,
        currentVersion: snap.currentVersion,
        message: "Загрузка обновления прервалась.",
        technicalDetails: err instanceof Error ? err.message : String(err),
        checkedAt: String(Math.floor(Date.now() / 1000)),
      });
    }
  }, [updaterState]);

  const cancelUpdateDownload = useCallback(async () => {
    if (!isTauri()) return;
    try {
      await invoke<boolean>("updater_cancel_download");
    } catch { /* */ }
  }, []);

  const installAndRestartUpdate = useCallback(async () => {
    if (updaterState.status !== "ready_to_install") return;
    const snap = updaterState;
    setUpdaterState({
      status: "installing",
      channel: snap.channel,
      currentVersion: snap.currentVersion,
      availableVersion: snap.availableVersion,
    });
    if (!isTauri()) return;
    try {
      await invoke<void>("updater_install_and_restart");
    } catch (err) {
      setUpdaterState({
        status: "error",
        channel: snap.channel,
        currentVersion: snap.currentVersion,
        message: "Не удалось установить обновление. Попробуйте повторить.",
        technicalDetails: err instanceof Error ? err.message : String(err),
        checkedAt: String(Math.floor(Date.now() / 1000)),
      });
    }
  }, [updaterState]);

  const hasAvailableUpdate =
    updaterState.status === "update_available" ||
    updaterState.status === "ready_to_install" ||
    updaterState.status === "downloading";

  useEffect(() => {
    if (isDemo) return;
    let on = true;
    const p = async () => {
      try {
        const s = await invoke<LcuSnapshot>("get_lcu_state");
        if (on) {
          setLcu(s);
          setLcuError(false);
        }
      } catch {
        if (on) setLcuError(true);
      }
    };
    p();
    const t = setInterval(p, 1100);
    return () => {
      on = false;
      clearInterval(t);
    };
  }, [isDemo]);

  useEffect(() => {
    if (!seeded && pool.size === 0 && lcu.top_mastery_ids.length > 0 && catalog) {
      const ids = lcu.top_mastery_ids
        .slice(0, 10)
        .map((k) => catalog.byKey[k]?.id)
        .filter(Boolean) as string[];
      if (ids.length) {
        const n = new Set(ids);
        setPool(n);
        localStorage.setItem(POOL_KEY, JSON.stringify([...n]));
        setSeeded(true);
      }
    }
  }, [seeded, pool.size, lcu.top_mastery_ids, catalog]);

  const togglePool = useCallback((id: string) => {
    setPool((p) => {
      const n = new Set(p);
      n.has(id) ? n.delete(id) : n.add(id);
      localStorage.setItem(POOL_KEY, JSON.stringify([...n]));
      return n;
    });
  }, []);

  const importMastery = useCallback(() => {
    if (!catalog || !lcu.top_mastery_ids.length) return;
    setPool((prev) => {
      const n = new Set(prev);
      lcu.top_mastery_ids.slice(0, 12).forEach((k) => {
        const c = catalog.byKey[k];
        if (c) n.add(c.id);
      });
      localStorage.setItem(POOL_KEY, JSON.stringify([...n]));
      return n;
    });
  }, [catalog, lcu.top_mastery_ids]);

  const clearPool = useCallback(() => {
    setPool(new Set());
    localStorage.setItem(POOL_KEY, "[]");
  }, []);

  const togglePin = useCallback(async () => {
    setPinned((p) => {
      const n = !p;
      getCurrentWindow().setAlwaysOnTop(n).catch(() => {});
      return n;
    });
  }, []);

  const minimize = useCallback(async () => {
    try {
      await getCurrentWindow().minimize();
    } catch { /* */ }
  }, []);

  const close = useCallback(async () => {
    try {
      await getCurrentWindow().close();
    } catch { /* */ }
  }, []);

  const openRemoteModal = useCallback(() => setRemoteModalOpen(true), []);

  const fetchOpggForEnemy = useCallback(
    (enemyId: string | null, role: RoleId) => {
      const request = ++opggRequestRef.current;
      if (isDemo || !enemyId) {
        setOpggMatchupKey(null);
        setOpggMatchups({});
        setOpggGames({});
        setOpggLiveActive(false);
        return;
      }
      const cacheKey = `${enemyId}:${role}`;
      if (opggCacheRef.current[cacheKey]) {
        const cached = opggCacheRef.current[cacheKey];
        setOpggMatchupKey(cacheKey);
        setOpggMatchups(cached.counters);
        setOpggGames(cached.games);
        setOpggLiveActive(Object.keys(cached.counters).length > 0);
        return;
      }
      setOpggMatchupKey(null);
      setOpggLiveActive(false);
      invoke<{
        ok: boolean;
        source: string;
        counters: Record<string, number>;
        counter_games: Record<string, number>;
      }>("get_opgg_matchups", { champion: enemyId, position: role })
        .then((res) => {
          if (request !== opggRequestRef.current) return;
          if (res?.ok && res.counters && Object.keys(res.counters).length > 0) {
            opggCacheRef.current[cacheKey] = {
              counters: res.counters,
              games: res.counter_games || {},
            };
            setOpggMatchupKey(cacheKey);
            setOpggMatchups(res.counters);
            setOpggGames(res.counter_games || {});
            setOpggLiveActive(true);
          } else {
            setOpggMatchups({});
            setOpggGames({});
            setOpggLiveActive(false);
          }
        })
        .catch(() => {
          if (request !== opggRequestRef.current) return;
          setOpggMatchups({});
          setOpggGames({});
          setOpggLiveActive(false);
        });
    },
    [isDemo]
  );

  const isLive =
    isDemo ||
    (lcu.connected &&
      (lcu.gameflow_phase === "ChampSelect" ||
        (lcu.gameflow_phase === "InProgress" &&
          Boolean(
            lcu.champ_select?.my_team.some(
              (s) => s.cell_id === lcu.champ_select?.local_player_cell_id && s.champion_id > 0
            )
          ))));

  const allChamps = useMemo(
    () =>
      catalog?.list ||
      CHAMPIONS.map((c) => ({ id: c.id, name: c.name, key: 0, tags: [c.roleClass] })),
    [catalog]
  );

  const value: AppContextValue = {
    isDemo,
    catalog,
    ver,
    allChamps,
    themeId,
    th,
    selectTheme,
    tab,
    setTab,
    mirrorSessionStatus,
    setMirrorSessionStatus,
    hasActiveDraft,
    setHasActiveDraft,
    lcu,
    lcuError,
    isLive,
    pool,
    togglePool,
    importMastery,
    clearPool,
    pinned,
    togglePin,
    minimize,
    close,
    remoteModalOpen,
    setRemoteModalOpen,
    openRemoteModal,
    updateModalOpen,
    setUpdateModalOpen,
    updateChannel,
    setUpdateChannel,
    updaterState,
    hasAvailableUpdate,
    checkForUpdates,
    downloadUpdate,
    cancelUpdateDownload,
    installAndRestartUpdate,
    opggMatchups,
    opggGames,
    opggLiveActive,
    opggMatchupKey,
    fetchOpggForEnemy,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppContext must be used inside AppProvider");
  return ctx;
}
