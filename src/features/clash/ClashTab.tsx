import React, { useEffect, useMemo, useRef, useState } from "react";
import { Ban, ExternalLink, ImagePlus, Plus, RotateCcw, Search, Users, X } from "lucide-react";
import { ROLES, RoleId, resolveChampProfile } from "../../data/champions";
import {
  ClashScoutPlayer,
  RankTier,
  computeClashBanPlan,
  computeDraftAnalytics,
} from "../../engine/draftEngine";
import { ensureChampionSignatures, matchPatchFromCanvas } from "../../engine/portraitMatcher";
import { useAppContext } from "../../context/AppContext";
import { AnalyticsView } from "../../components/AnalyticsView";
import { Champ, DraftColumns, RoleBar } from "../../components/ChampIcons";

export function ClashTab() {
  const { isDemo, th, ver, catalog, pool, allChamps, opggMatchups, opggGames, opggMatchupKey, fetchOpggForEnemy } =
    useAppContext();

  const [clashPage, setClashPage] = useState<"SCOUT" | "DRAFT">("SCOUT");
  const [clashRole, setClashRole] = useState<RoleId>("MID");
  const [clashEnemies, setClashEnemies] = useState<(string | null)[]>(() =>
    isDemo ? ["Darius", "Khazix", "Ahri", "Kaisa", null] : [null, null, null, null, null]
  );
  const [clashAllies, setClashAllies] = useState<(string | null)[]>(() =>
    isDemo ? ["Ornn", "JarvanIV", null, "Jinx", "Lulu"] : [null, null, null, null, null]
  );
  const [clashBans, setClashBans] = useState<string[]>(() =>
    isDemo ? ["Sylas", "Viego", "Thresh", "Caitlyn", "Aatrox", "LeeSin"] : []
  );
  const [clashPicker, setClashPicker] = useState<
    { side: "ally" | "enemy" | "ban" | "scout"; idx: number; champIdx?: number } | null
  >(null);
  const [clashSearch, setClashSearch] = useState("");
  const [clashScoutImage, setClashScoutImage] = useState<string | null>(null);
  const [clashMasteryImage, setClashMasteryImage] = useState<string | null>(null);
  const [clashDraftImage, setClashDraftImage] = useState<string | null>(null);
  const [clashScanMsg, setClashScanMsg] = useState<string | null>(null);
  const [clashMatchPopup, setClashMatchPopup] = useState<{ matches: string[]; colIdx: number } | null>(null);
  const [clashScoutPlayers, setClashScoutPlayers] = useState<ClashScoutPlayer[]>(() =>
    isDemo
      ? [
          {
            role: "TOP",
            name: "krotan#EUNE",
            rank: "DIAMOND",
            champs: [
              { id: "Fiora", masteryK: 295, wrPct: 59, games: 24, kda: 4.1, inRanked: true, inMastery: true },
              { id: "Mordekaiser", masteryK: 640, wrPct: 0, games: 0, inRanked: false, inMastery: true },
            ],
          },
          {
            role: "JGL",
            name: "Tafek#EUNE",
            rank: "MASTER",
            champs: [
              { id: "Viego", masteryK: 472, wrPct: 62, games: 31, kda: 4.8, inRanked: true, inMastery: true },
              { id: "Khazix", masteryK: 185, wrPct: 56, games: 14, kda: 4.2, inRanked: true, inMastery: false },
            ],
          },
          {
            role: "MID",
            name: "Nori#EUNE",
            rank: "DIAMOND",
            champs: [
              { id: "Ahri", masteryK: 310, wrPct: 57, games: 22, kda: 4.5, inRanked: true, inMastery: true },
              { id: "Sylas", masteryK: 140, wrPct: 54, games: 12, kda: 3.4, inRanked: true, inMastery: false },
            ],
          },
          {
            role: "BOT",
            name: "Timbered#EUNE",
            rank: "EMERALD",
            champs: [
              { id: "Kaisa", masteryK: 291, wrPct: 58, games: 48, kda: 3.9, inRanked: true, inMastery: true },
            ],
          },
          {
            role: "SUP",
            name: "hanahake#EUNE",
            rank: "PLAT",
            champs: [
              { id: "Lux", masteryK: 194, wrPct: 55, games: 19, kda: 4.4, inRanked: true, inMastery: true },
            ],
          },
        ]
      : ROLES.map((r) => ({ role: r.id, rank: "GOLD" as RankTier, champs: [] }))
  );
  const [lobbyText, setLobbyText] = useState("");
  const [showLobbyInput, setShowLobbyInput] = useState(false);
  const [showAlt, setShowAlt] = useState(false);

  const parseLobbyNames = (raw: string): string[] => {
    const names: string[] = [];
    for (const line of raw.split(/\r?\n/)) {
      const cleaned = line
        .replace(/\s+(joined the lobby|joined the room|присоединился.*|вошёл.*|entered.*)$/i, "")
        .trim();
      if (cleaned && !names.includes(cleaned)) names.push(cleaned);
      if (names.length >= 5) break;
    }
    return names;
  };

  const applyLobbyNames = () => {
    const names = parseLobbyNames(lobbyText);
    if (names.length === 0) return;
    setClashScoutPlayers((prev) =>
      prev.map((pl, idx) => ({ ...pl, name: names[idx] || pl.name }))
    );
    setShowLobbyInput(false);
  };

  const parsedPlayerNames = clashScoutPlayers.map((p) => p.name).filter(Boolean) as string[];
  const multisearchUrl =
    parsedPlayerNames.length > 0
      ? `https://www.op.gg/multisearch/euw?summoners=${encodeURIComponent(parsedPlayerNames.join(","))}`
      : null;

  const clashFileRef = useRef<HTMLInputElement | null>(null);
  const clashMasteryFileRef = useRef<HTMLInputElement | null>(null);
  const pickerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) setClashPicker(null);
    };
    if (clashPicker) document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [clashPicker]);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            const reader = new FileReader();
            reader.onload = () => {
              const dataUrl = reader.result as string;
              if (clashPage === "SCOUT") {
                if (!clashScoutImage) setClashScoutImage(dataUrl);
                else setClashMasteryImage(dataUrl);
              } else {
                setClashDraftImage(dataUrl);
              }
            };
            reader.readAsDataURL(file);
            break;
          }
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [clashPage, clashScoutImage]);

  const curLaneEnemyId = clashEnemies[ROLES.find((r) => r.id === clashRole)!.idx];
  useEffect(() => {
    if (clashPage === "DRAFT") fetchOpggForEnemy(curLaneEnemyId, clashRole);
  }, [clashPage, curLaneEnemyId, clashRole, fetchOpggForEnemy]);

  const clashPickerList = useMemo(() => {
    const q = clashSearch.trim().toLowerCase();
    const unavailable = clashPicker?.side === "scout" ? new Set() : new Set([...clashAllies, ...clashEnemies, ...clashBans]);
    return allChamps.filter((c) => !unavailable.has(c.id) && (c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q)));
  }, [allChamps, clashSearch, clashPicker, clashAllies, clashEnemies, clashBans]);

  const pickClash = (id: string | null) => {
    if (!clashPicker) return;
    const { side, idx, champIdx } = clashPicker;
    if (id && side !== "scout" && (clashAllies.includes(id) || clashEnemies.includes(id) || clashBans.includes(id))) return;
    if (side === "ally") {
      setClashAllies((p) => {
        const n = [...p];
        n[idx] = id;
        return n;
      });
    } else if (side === "enemy") {
      setClashEnemies((p) => {
        const n = [...p];
        n[idx] = id;
        return n;
      });
    } else if (side === "ban") {
      setClashBans((p) => {
        const n = [...p];
        if (id) {
          if (idx < n.length) n[idx] = id;
          else if (!n.includes(id)) n.push(id);
        } else if (idx < n.length) {
          n.splice(idx, 1);
        }
        return n;
      });
    } else if (side === "scout") {
      setClashScoutPlayers((prev) =>
        prev.map((pl, pIdx) => {
          if (pIdx !== idx) return pl;
          const nextChamps = [...pl.champs];
          if (id) {
            const cSlot = champIdx ?? nextChamps.length;
            if (cSlot < nextChamps.length) {
              nextChamps[cSlot] = nextChamps[cSlot].id === id ? nextChamps[cSlot] : { id, masteryK: 0, wrPct: 0 };
            } else {
              nextChamps.push({ id, masteryK: 0, wrPct: 0 });
            }
          } else if (champIdx !== undefined && champIdx < nextChamps.length) {
            nextChamps.splice(champIdx, 1);
          }
          return { ...pl, champs: nextChamps };
        })
      );
    }
    setClashPicker(null);
    setClashSearch("");
  };

  const handleScreenshotClick = async (
    e: React.MouseEvent<HTMLImageElement>,
    imageUrl: string
  ) => {
    if (!catalog) return;
    const imgEl = e.currentTarget;
    const rect = imgEl.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;
    const colIdx = Math.min(4, Math.max(0, Math.floor(relX * 5)));

    setClashScanMsg("Распознаю иконку...");
    await ensureChampionSignatures(catalog.list, ver);

    const img = new Image();
    img.onload = () => {
      const off = document.createElement("canvas");
      off.width = img.naturalWidth;
      off.height = img.naturalHeight;
      const ctx = off.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      const box = Math.max(24, Math.round(img.naturalWidth * 0.04));
      const sx = Math.max(0, Math.round(relX * img.naturalWidth - box / 2));
      const sy = Math.max(0, Math.round(relY * img.naturalHeight - box / 2));
      const matches = matchPatchFromCanvas(ctx, sx, sy, box, box);
      setClashScanMsg(null);
      if (matches.length > 0) setClashMatchPopup({ matches, colIdx });
    };
    img.src = imageUrl;
  };

  const detectRankFromCanvas = (
    ctx: CanvasRenderingContext2D,
    colCenterX: number,
    w: number,
    h: number
  ): RankTier => {
    const sx = Math.max(0, Math.round(colCenterX * w - w * 0.035));
    const sy = Math.max(0, Math.round(0.24 * h));
    const sw = Math.max(12, Math.round(w * 0.07));
    const sh = Math.max(12, Math.round(0.13 * h));
    const data = ctx.getImageData(sx, sy, sw, sh).data;

    let emeraldVotes = 0;
    let platVotes = 0;
    let goldVotes = 0;
    let diamondVotes = 0;
    let masterVotes = 0;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      if (max < 65 || max - min < 22) continue;

      if (g > r * 1.28 && g > b * 1.12) emeraldVotes++;
      else if (b > r * 1.25 && g > r * 1.1 && b >= g * 0.9) platVotes++;
      else if (r > b * 1.32 && g > b * 1.12 && r >= g) goldVotes++;
      else if (r > g * 1.2 && b > g * 1.15) masterVotes++;
      else if (b > g * 1.12 && r > 80) diamondVotes++;
    }

    const best = Math.max(emeraldVotes, platVotes, goldVotes, diamondVotes, masterVotes);
    if (best < 15) return "SILVER";
    if (best === masterVotes) return "MASTER";
    if (best === diamondVotes) return "DIAMOND";
    if (best === emeraldVotes) return "EMERALD";
    if (best === platVotes) return "PLAT";
    return "GOLD";
  };

  const handleAutoScanClash = async (mode: "ranked" | "mastery") => {
    const srcImg = mode === "ranked" ? clashScoutImage : clashMasteryImage;
    if (!srcImg || !catalog) return;
    setClashScanMsg("Распознаю ранги и чемпионов...");
    await ensureChampionSignatures(catalog.list, ver);
    const img = new Image();
    img.onload = () => {
      const off = document.createElement("canvas");
      off.width = img.naturalWidth;
      off.height = img.naturalHeight;
      const ctx = off.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);

      const colChampX = [0.072, 0.272, 0.472, 0.672, 0.872];
      const colCrestX = [0.10, 0.30, 0.50, 0.70, 0.90];
      const rowYs = mode === "ranked" ? [0.49, 0.59, 0.69] : [0.45, 0.57, 0.69];
      const box = Math.max(26, Math.round(img.naturalWidth * 0.044));

      setClashScoutPlayers((prev) =>
        prev.map((pl, cIdx) => {
          const detectedRank =
            mode === "ranked"
              ? detectRankFromCanvas(ctx, colCrestX[cIdx], img.naturalWidth, img.naturalHeight)
              : pl.rank;

          const existing = [...pl.champs];
          rowYs.forEach((ry) => {
            const sx = Math.max(0, Math.round(colChampX[cIdx] * img.naturalWidth - box / 2));
            const sy = Math.max(0, Math.round(ry * img.naturalHeight - box / 2));
            const m = matchPatchFromCanvas(ctx, sx, sy, box, box)[0];
            if (!m) return;

            const foundIdx = existing.findIndex((c) => c.id === m);
            if (foundIdx >= 0) {
              if (mode === "mastery") {
                existing[foundIdx] = {
                  ...existing[foundIdx],
                  inMastery: true,
                };
              } else {
                existing[foundIdx] = {
                  ...existing[foundIdx],
                  inRanked: true,
                };
              }
            } else if (existing.length < 6) {
              if (mode === "mastery") {
                existing.push({
                  id: m,
                  masteryK: 0,
                  wrPct: 0,
                  games: 0,
                  inRanked: false,
                  inMastery: true,
                });
              } else {
                existing.push({
                  id: m,
                  masteryK: 0,
                  wrPct: 0,
                  games: 0,
                  inRanked: true,
                  inMastery: false,
                });
              }
            }
          });
          return { ...pl, rank: detectedRank, champs: existing };
        })
      );
      setClashScanMsg("Проверь распознанные ранги и портреты. Мастерство можно указать вручную. WR, KDA и число игр из изображения не извлекаются.");
      setTimeout(() => setClashScanMsg(null), 4000);
    };
    img.src = srcImg;
  };

  const banPlan = useMemo(
    () =>
      computeClashBanPlan(
        clashScoutPlayers,
        new Set([
          ...clashBans,
          ...(clashAllies.filter(Boolean) as string[]),
          ...(clashEnemies.filter(Boolean) as string[]),
        ])
      ),
    [clashScoutPlayers, clashBans, clashAllies, clashEnemies]
  );

  const clashAnalytics = useMemo(
    () =>
      computeDraftAnalytics({
        myRole: clashRole,
        phase: curLaneEnemyId ? "COUNTER" : "BLIND",
        allies: clashAllies,
        enemies: clashEnemies,
        liveMatchups: opggMatchupKey === `${curLaneEnemyId}:${clashRole}` ? opggMatchups : undefined,
        liveMatchupGames: opggMatchupKey === `${curLaneEnemyId}:${clashRole}` ? opggGames : undefined,
        bannedIds: new Set(clashBans),
        userPool: pool,
        catalog,
      }),
    [clashRole, curLaneEnemyId, clashAllies, clashEnemies, opggMatchups, opggGames, opggMatchupKey, clashBans, pool, catalog]
  );

  const myClashPickId = clashAllies[ROLES.find((r) => r.id === clashRole)!.idx];
  const locked = useMemo(
    () => (myClashPickId ? resolveChampProfile(myClashPickId, catalog, pool) : null),
    [myClashPickId, catalog, pool]
  );
  const showLocked = Boolean(locked && !showAlt);

  const activeImg = clashPage === "SCOUT" ? clashScoutImage : clashDraftImage;

  return (
    <div className="flex-1 overflow-y-auto overlay-scroll p-4 space-y-4">
      {/* Page Switcher Header */}
      <div className={`${th.cardBg} rounded-2xl p-3 border ${th.border} flex items-center justify-between gap-2`}>
        <div className="flex gap-1.5 flex-1">
          <button
            type="button"
            onClick={() => setClashPage("SCOUT")}
            className={`flex-1 py-2 px-3 rounded-xl text-[13px] font-extrabold cursor-pointer transition ${
              clashPage === "SCOUT" ? th.accent : `${th.insetBg} ${th.muted}`
            }`}
          >
            1. Скаут и Баны
          </button>
          <button
            type="button"
            onClick={() => setClashPage("DRAFT")}
            className={`flex-1 py-2 px-3 rounded-xl text-[13px] font-extrabold cursor-pointer transition ${
              clashPage === "DRAFT" ? th.accent : `${th.insetBg} ${th.muted}`
            }`}
          >
            2. Драфт и Пики →
          </button>
        </div>
        <button
          type="button"
          title="Сбросить всё"
          onClick={() => {
            setClashAllies([null, null, null, null, null]);
            setClashEnemies([null, null, null, null, null]);
            setClashBans([]);
            setClashScoutPlayers(ROLES.map((r) => ({ role: r.id, rank: "GOLD" as RankTier, champs: [] })));
            setClashScoutImage(null);
            setClashMasteryImage(null);
            setClashDraftImage(null);
            setClashMatchPopup(null);
          }}
          className={`p-2.5 rounded-xl ${th.muted} ${th.insetBg} border ${th.border} cursor-pointer`}
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      {/* Screenshot Paste / Click-to-Scan Box */}
      <div className={`${th.cardBg} rounded-2xl p-4 border ${th.border} space-y-3`}>
        <input
          ref={clashFileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
              const dataUrl = reader.result as string;
              if (clashPage === "SCOUT") setClashScoutImage(dataUrl);
              else setClashDraftImage(dataUrl);
            };
            reader.readAsDataURL(file);
            e.target.value = "";
          }}
        />
        <input
          ref={clashMasteryFileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => setClashMasteryImage(reader.result as string);
            reader.readAsDataURL(file);
            e.target.value = "";
          }}
        />

        {clashPage === "SCOUT" ? (
          <div className="space-y-3">
            {clashScoutImage ? (
              <div className="space-y-2">
                <div className={`relative rounded-xl overflow-hidden border ${th.borderStrong} ${th.insetBg}`}>
                  <img
                    src={clashScoutImage}
                    alt="Скрин Ranked"
                    onClick={(e) => handleScreenshotClick(e, clashScoutImage)}
                    className="w-full max-h-48 object-contain cursor-crosshair"
                    title="Кликни на иконку чемпиона — распознаю!"
                  />
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/70 text-white text-[10px] font-extrabold">
                    RANKED
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setClashScoutImage(null);
                      setClashMatchPopup(null);
                    }}
                    className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/70 text-white hover:bg-black cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[12px] ${th.muted}`}>
                    {clashScanMsg || "Кликни на любую иконку — распознаю!"}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleAutoScanClash("ranked")}
                    className={`px-3 py-1.5 rounded-xl text-[12px] font-extrabold shrink-0 cursor-pointer ${th.accent}`}
                  >
                    ⚡ Авто-скан Ranked
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => clashFileRef.current?.click()}
                className={`w-full py-3 px-4 rounded-xl border border-dashed ${th.borderStrong} ${th.insetBg} flex items-center justify-center gap-2 text-[13px] font-bold ${th.muted} hover:opacity-85 cursor-pointer`}
              >
                <ImagePlus className="w-4 h-4" /> 1. Вставить скрин Ranked (Ранги и портреты, Ctrl+V)
              </button>
            )}

            {clashMasteryImage ? (
              <div className="space-y-2">
                <div className={`relative rounded-xl overflow-hidden border ${th.borderStrong} ${th.insetBg}`}>
                  <img
                    src={clashMasteryImage}
                    alt="Скрин Mastery"
                    onClick={(e) => handleScreenshotClick(e, clashMasteryImage)}
                    className="w-full max-h-48 object-contain cursor-crosshair"
                    title="Кликни на иконку чемпиона — распознаю!"
                  />
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/70 text-white text-[10px] font-extrabold">
                    MASTERY
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setClashMasteryImage(null);
                      setClashMatchPopup(null);
                    }}
                    className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/70 text-white hover:bg-black cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[12px] ${th.muted}`}>Кликни на иконку, чтобы добавить мейна</span>
                  <button
                    type="button"
                    onClick={() => handleAutoScanClash("mastery")}
                    className={`px-3 py-1.5 rounded-xl text-[12px] font-extrabold shrink-0 cursor-pointer ${th.accent}`}
                  >
                    ⚡ Авто-скан Mastery
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => clashMasteryFileRef.current?.click()}
                className={`w-full py-3 px-4 rounded-xl border border-dashed ${th.borderStrong} ${th.insetBg} flex items-center justify-center gap-2 text-[13px] font-bold ${th.muted} hover:opacity-85 cursor-pointer`}
              >
                <ImagePlus className="w-4 h-4" /> 2. Вставить скрин Mastery (Портреты)
              </button>
            )}
          </div>
        ) : activeImg ? (
          <div className="space-y-2">
            <div className={`relative rounded-xl overflow-hidden border ${th.borderStrong} ${th.insetBg}`}>
              <img
                src={activeImg}
                alt="Скриншот драфта"
                onClick={(e) => handleScreenshotClick(e, activeImg)}
                className="w-full max-h-56 object-contain cursor-crosshair"
                title="Кликни на любую иконку чемпиона на скриншоте, чтобы распознать!"
              />
              <button
                type="button"
                onClick={() => {
                  setClashDraftImage(null);
                  setClashMatchPopup(null);
                }}
                className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/70 text-white hover:bg-black cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <span className={`text-[12px] ${th.muted} block`}>
              {clashScanMsg || "Кликни на любую иконку на фотке — распознаю и добавлю врагу!"}
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => clashFileRef.current?.click()}
            className={`w-full py-3.5 px-4 rounded-xl border border-dashed ${th.borderStrong} ${th.insetBg} flex items-center justify-center gap-2 text-[13px] font-bold ${th.muted} hover:opacity-85 cursor-pointer`}
          >
            <ImagePlus className="w-4 h-4" /> Вставить скрин текущего драфта (баны и пики, Ctrl+V)
          </button>
        )}

        {clashMatchPopup && (
          <div className={`p-3 rounded-xl ${th.insetBg} border-2 ${th.borderStrong} space-y-2`}>
            <div className="flex items-center justify-between">
              <span className={`text-[12px] font-extrabold ${th.text}`}>
                Похожие чемпионы (колонка {ROLES[clashMatchPopup.colIdx]?.short}):
              </span>
              <button
                type="button"
                onClick={() => setClashMatchPopup(null)}
                className={`p-1 ${th.muted} cursor-pointer`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex gap-2">
              {clashMatchPopup.matches.map((mid) => (
                <button
                  type="button"
                  key={mid}
                  onClick={() => {
                    if (clashPage === "SCOUT") {
                      setClashScoutPlayers((prev) =>
                        prev.map((pl, idx) =>
                          idx === clashMatchPopup.colIdx
                            ? {
                                ...pl,
                                champs: pl.champs.some((c) => c.id === mid)
                                  ? pl.champs
                                  : [...pl.champs, { id: mid, masteryK: 0, wrPct: 0 }].slice(0, 6),
                              }
                            : pl
                        )
                      );
                    } else {
                      setClashEnemies((prev) => {
                        const n = [...prev];
                        n[clashMatchPopup.colIdx] = mid;
                        return n;
                      });
                    }
                    setClashMatchPopup(null);
                  }}
                  className={`flex-1 p-2 rounded-xl border ${th.borderStrong} ${th.cardBg} flex items-center gap-2 cursor-pointer hover:opacity-85`}
                >
                  <Champ id={mid} ver={ver} size={32} round={8} />
                  <span className={`text-[12px] font-bold ${th.text} truncate`}>
                    {catalog?.byId[mid]?.name || mid}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {clashPage === "SCOUT" ? (
        <>
          <div className={`${th.cardBg} rounded-2xl p-4 border ${th.border} space-y-3`}>
            <div className="flex items-center justify-between gap-2">
              <div className={`text-[14px] font-extrabold ${th.text}`}>Вражеские игроки (ранг и мейны)</div>
              <div className="flex items-center gap-1.5">
                {multisearchUrl && (
                  <a
                    href={multisearchUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border flex items-center gap-1 ${th.allySoft}`}
                  >
                    <ExternalLink className="w-3 h-3" /> OP.GG
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setShowLobbyInput((v) => !v)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border flex items-center gap-1 cursor-pointer ${
                    showLobbyInput ? th.accent + " border-transparent" : `${th.insetBg} ${th.text} ${th.borderStrong}`
                  }`}
                >
                  <Users className="w-3.5 h-3.5" /> Ники из лобби
                </button>
              </div>
            </div>

            {showLobbyInput && (
              <div className={`p-3 rounded-xl ${th.insetBg} border ${th.borderStrong} space-y-2`}>
                <textarea
                  rows={4}
                  value={lobbyText}
                  onChange={(e) => setLobbyText(e.target.value)}
                  placeholder={"Вставь ники из чата лобби или построчно:\nkrotan#EUNE\nTimberedQuasar#EUNE\n..."}
                  className={`w-full ${th.cardBg} border ${th.border} rounded-xl p-2.5 text-[12px] ${th.text} focus:outline-none`}
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={applyLobbyNames}
                    className={`px-3 py-1.5 rounded-lg text-[12px] font-extrabold cursor-pointer ${th.accent}`}
                  >
                    Заполнить игроков
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              {clashScoutPlayers.map((pl, pIdx) => (
                <div key={pl.role} className={`p-3 rounded-xl ${th.insetBg} border ${th.border} space-y-2`}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold shrink-0 ${th.accent}`}>
                        {ROLES[pIdx].label} ({ROLES[pIdx].short})
                      </span>
                      {pl.name && (
                        <span className={`text-[13px] font-bold ${th.text} truncate`}>{pl.name}</span>
                      )}
                    </div>
                    <select
                      value={pl.rank}
                      onChange={(e) => {
                        const rank = e.target.value as RankTier;
                        setClashScoutPlayers((prev) =>
                          prev.map((item, i) => (i === pIdx ? { ...item, rank } : item))
                        );
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[12px] font-bold border ${th.borderStrong} ${th.cardBg} ${th.text} cursor-pointer`}
                    >
                      <option value="SILVER">Серебро</option>
                      <option value="GOLD">Золото</option>
                      <option value="PLAT">Платина</option>
                      <option value="EMERALD">Изумруд</option>
                      <option value="DIAMOND">Алмаз</option>
                      <option value="MASTER">Мастер+</option>
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {pl.champs.map((ch, cIdx) => (
                      <div
                        key={`${ch.id}-${cIdx}`}
                        className={`flex items-center gap-1.5 px-2 py-1 rounded-xl ${th.cardBg} border ${th.borderStrong}`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setClashSearch("");
                            setClashPicker({ side: "scout", idx: pIdx, champIdx: cIdx });
                          }}
                          className="flex items-center gap-1.5 cursor-pointer"
                        >
                          <Champ id={ch.id} ver={ver} size={28} round={7} />
                          <span className={`text-[12px] font-bold ${th.text}`}>
                            {catalog?.byId[ch.id]?.name || ch.id}
                          </span>
                        </button>
                        <input
                          type="number"
                          value={ch.masteryK}
                          onChange={(e) => {
                            const val = Number(e.target.value) || 0;
                            setClashScoutPlayers((prev) =>
                              prev.map((item, i) =>
                                i === pIdx
                                  ? {
                                      ...item,
                                      champs: item.champs.map((c, ci) =>
                                        ci === cIdx ? { ...c, masteryK: val, inMastery: val > 0 } : c
                                      ),
                                    }
                                  : item
                              )
                            );
                          }}
                          className={`w-12 text-center text-[11px] font-mono font-bold rounded px-1 py-0.5 ${th.insetBg} ${th.text} border ${th.border}`}
                          title="Очки мастерства (тыс.)"
                        />
                        <span className={`text-[10px] ${th.muted}`}>k</span>
                        <button
                          type="button"
                          onClick={() => {
                            setClashScoutPlayers((prev) =>
                              prev.map((item, i) =>
                                i === pIdx
                                  ? { ...item, champs: item.champs.filter((_, ci) => ci !== cIdx) }
                                  : item
                              )
                            );
                          }}
                          className={`p-0.5 ${th.muted} cursor-pointer`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                    {pl.champs.length < 6 && (
                      <button
                        type="button"
                        onClick={() => {
                          setClashSearch("");
                          setClashPicker({ side: "scout", idx: pIdx });
                        }}
                        className={`px-2.5 py-1.5 rounded-xl border border-dashed ${th.borderStrong} text-[12px] font-bold ${th.muted} flex items-center gap-1 cursor-pointer hover:opacity-85`}
                      >
                        <Plus className="w-3.5 h-3.5" /> Чемп
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {(banPlan.wave1.length > 0 || banPlan.wave2.length > 0) && (
            <div className={`${th.cardBg} rounded-2xl p-4 border ${th.border} space-y-3.5`}>
              <div className={`text-[14px] font-extrabold uppercase tracking-wider ${th.enemyColor} flex items-center gap-2`}>
                <Ban className="w-5 h-5" /> План банов по стадиям
              </div>

              <div className="space-y-2">
                <div className={`text-[12px] font-extrabold uppercase ${th.accentText}`}>
                  Стадия 1 — Первые 3 бана (главные угрозы)
                </div>
                {banPlan.wave1.map((b, i) => (
                  <div key={b.champId} className={`p-3 rounded-xl ${th.insetBg} border ${th.border} flex items-center gap-3`}>
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[12px] font-extrabold ${th.accent}`}>
                      {i + 1}
                    </span>
                    <Champ id={b.champId} ver={ver} size={40} round={10} />
                    <div className="flex-1 min-w-0">
                      <div className={`text-[15px] font-extrabold ${th.text} flex items-center gap-2 flex-wrap`}>
                        <span>{catalog?.byId[b.champId]?.name || b.champId}</span>
                        <span className={`text-[12px] font-bold ${th.muted}`}>({b.targetRole})</span>
                        {b.isLegacyOtp && (
                          <span
                            title="Высокое мастерство, но 0 игр в текущем сезоне"
                            className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold border ${th.goldSoft}`}
                          >
                            Legacy
                          </span>
                        )}
                      </div>
                      <div className={`text-[12px] font-semibold ${th.enemyColor}`}>{b.reason}</div>
                    </div>
                  </div>
                ))}
              </div>

              {banPlan.wave2.length > 0 && (
                <div className="space-y-2 pt-1">
                  <div className={`text-[12px] font-extrabold uppercase ${th.allyColor}`}>
                    Стадия 2 — Вторые 2 бана (если не пикнули)
                  </div>
                  {banPlan.wave2.map((b, i) => (
                    <div key={b.champId} className={`p-3 rounded-xl ${th.insetBg} border ${th.border} flex items-center gap-3`}>
                      <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[12px] font-extrabold ${th.allySoft} border`}>
                        {i + 4}
                      </span>
                      <Champ id={b.champId} ver={ver} size={38} round={10} />
                      <div className="flex-1 min-w-0">
                        <div className={`text-[14px] font-extrabold ${th.text} flex items-center gap-2 flex-wrap`}>
                          <span>{catalog?.byId[b.champId]?.name || b.champId}</span>
                          <span className={`text-[12px] font-bold ${th.muted}`}>({b.targetRole})</span>
                          {b.isLegacyOtp && (
                            <span
                              title="Высокое мастерство, но 0 игр в текущем сезоне"
                              className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold border ${th.goldSoft}`}
                            >
                              Legacy
                            </span>
                          )}
                        </div>
                        <div className={`text-[12px] ${th.muted}`}>{b.reason}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => setClashPage("DRAFT")}
                className={`w-full py-3 rounded-xl text-[14px] font-extrabold cursor-pointer ${th.accent}`}
              >
                Перейти к драфту (Страница 2) →
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          <div className={`${th.cardBg} rounded-2xl p-4 border ${th.border} space-y-4`}>
            <RoleBar value={clashRole} onChange={setClashRole} />

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className={`text-[12px] font-extrabold uppercase ${th.enemyColor}`}>
                  Забанено в драфте ({clashBans.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setClashSearch("");
                    setClashPicker({ side: "ban", idx: clashBans.length });
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border ${th.borderStrong} ${th.insetBg} ${th.text} cursor-pointer`}
                >
                  + Бан
                </button>
              </div>
              {clashBans.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {clashBans.map((bid, bIdx) => (
                    <button
                      type="button"
                      key={`${bid}-${bIdx}`}
                      onClick={() => setClashBans((p) => p.filter((_, i) => i !== bIdx))}
                      title="Убрать из банов"
                      className={`flex items-center gap-1 px-2 py-1 rounded-lg ${th.insetBg} border ${th.border} cursor-pointer`}
                    >
                      <Champ id={bid} ver={ver} size={24} round={6} />
                      <X className={`w-3 h-3 ${th.enemyColor}`} />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <DraftColumns
              allies={clashAllies}
              enemies={clashEnemies}
              highlightIdx={ROLES.find((r) => r.id === clashRole)!.idx}
              clickableAllies
              clickableEnemies
              onAllyClick={(i) => {
                setClashSearch("");
                setClashPicker({ side: "ally", idx: i });
              }}
              onEnemyClick={(i) => {
                setClashSearch("");
                setClashPicker({ side: "enemy", idx: i });
              }}
              allyLabel="Твоя команда (клик)"
              enemyLabel="Враги (клик)"
            />
          </div>

          {banPlan.wave2.length > 0 && (
            <div className={`${th.cardBg} rounded-2xl p-3.5 border ${th.border} space-y-2`}>
              <div className={`text-[12px] font-extrabold uppercase ${th.enemyColor}`}>
                Что до-банить во 2-й стадии по скауту:
              </div>
              <div className="flex flex-wrap gap-2">
                {banPlan.wave1.concat(banPlan.wave2).slice(0, 3).map((b) => (
                  <div key={b.champId} className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl ${th.insetBg} border ${th.border}`}>
                    <Champ id={b.champId} ver={ver} size={26} round={6} />
                    <span className={`text-[12px] font-bold ${th.text}`}>
                      {catalog?.byId[b.champId]?.name || b.champId}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <AnalyticsView
            analytics={clashAnalytics}
            curRole={clashRole}
            curPhase={curLaneEnemyId ? "COUNTER" : "BLIND"}
            locked={locked}
            showLocked={showLocked}
            showAlt={showAlt}
            setShowAlt={setShowAlt}
          />
        </>
      )}

      {clashPicker && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
          onClick={() => setClashPicker(null)}
        >
          <div
            ref={pickerRef}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-[500px] ${th.cardBg} border-2 ${th.borderStrong} rounded-2xl shadow-2xl p-4 space-y-3`}
          >
            <div className="flex items-center justify-between">
              <span className={`text-[15px] font-extrabold ${th.text}`}>
                {clashPicker.side === "enemy"
                  ? `Выбор врага • ${ROLES[clashPicker.idx]?.label}`
                  : clashPicker.side === "ally"
                  ? `Выбор союзника • ${ROLES[clashPicker.idx]?.label}`
                  : clashPicker.side === "ban"
                  ? "Добавить в баны"
                  : `Мейн врага • ${ROLES[clashPicker.idx]?.label}`}
              </span>
              <button
                type="button"
                onClick={() => setClashPicker(null)}
                className={`p-1.5 rounded-lg ${th.insetBg} ${th.muted} cursor-pointer`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className={`w-4 h-4 ${th.muted} absolute left-3 top-1/2 -translate-y-1/2`} />
                <input
                  autoFocus
                  value={clashSearch}
                  onChange={(e) => setClashSearch(e.target.value)}
                  placeholder="Поиск чемпиона..."
                  className={`w-full ${th.insetBg} border ${th.borderStrong} rounded-xl pl-9 pr-3 py-2.5 text-[14px] ${th.text} focus:outline-none`}
                />
              </div>
              <button
                type="button"
                onClick={() => pickClash(null)}
                className={`px-3.5 py-2.5 rounded-xl text-[13px] font-extrabold border cursor-pointer ${th.enemySoft}`}
              >
                Очистить
              </button>
            </div>
            <div className="grid grid-cols-5 gap-2 max-h-72 overflow-y-auto overlay-scroll pr-1">
              {clashPickerList.map((c) => (
                <button
                  type="button"
                  key={c.id}
                  onClick={() => pickClash(c.id)}
                  className={`flex flex-col items-center p-2 rounded-xl border ${th.border} ${th.insetBg} hover:opacity-85 cursor-pointer`}
                >
                  <Champ id={c.id} ver={ver} size={46} round={10} />
                  <span className={`text-[11px] font-bold ${th.text} mt-1.5 truncate w-full text-center`}>
                    {c.name}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
