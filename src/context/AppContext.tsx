import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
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
  UpdateInfo,
} from "../types/app";

const POOL_KEY = "lol_draft_v3_pool";
const THEME_KEY = "lol_draft_theme";
const REPO_KEY = "lol_draft_github_repo";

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
  githubRepo: string;
  setGithubRepo: (r: string) => void;
  updateInfo: UpdateInfo | null;
  checkUpdate: () => void;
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
    () => new URLSearchParams(window.location.search).get("demo") === "1",
    []
  );

  const [catalog, setCatalog] = useState<DdragonCatalog | null>(null);
  const ver = catalog?.version || DEFAULT_DDRAGON_VER;

  const [themeId, setThemeId] = useState<ThemeId>(loadTheme);
  const th = THEMES[themeId];
  const [tab, setTab] = useState<TabId>(loadInitialTab);
  const [mirrorSessionStatus, setMirrorSessionStatus] = useState<MirrorNavStatus>("idle");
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

  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [githubRepo, setGithubRepoState] = useState(() => localStorage.getItem(REPO_KEY) || "");
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);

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

  const setGithubRepo = useCallback((r: string) => {
    setGithubRepoState(r);
    localStorage.setItem(REPO_KEY, r);
  }, []);

  useEffect(() => {
    fetchLiveDdragonCatalog().then((c) => {
      if (c) setCatalog(c);
    });
  }, []);

  useEffect(() => {
    if (!githubRepo.includes("/")) return;
    invoke<UpdateInfo>("check_github_update", { repo: githubRepo })
      .then((res) => {
        if (res?.has_update) setUpdateInfo(res);
      })
      .catch(() => {});
  }, [githubRepo]);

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

  const checkUpdate = useCallback(() => {
    invoke<UpdateInfo>("check_github_update", { repo: githubRepo })
      .then((res) => setUpdateInfo(res))
      .catch(() => {});
  }, [githubRepo]);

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
    githubRepo,
    setGithubRepo,
    updateInfo,
    checkUpdate,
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
