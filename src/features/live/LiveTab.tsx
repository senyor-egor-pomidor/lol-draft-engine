import { useEffect, useMemo, useState } from "react";
import { Crown, Download, Radio, UserCheck, X } from "lucide-react";
import {
  PhaseId,
  ROLES,
  RoleId,
  resolveChampProfile,
} from "../../data/champions";
import {
  computeDraftAnalytics,
  inferEnemyAssignments,
} from "../../engine/draftEngine";
import { observeClientTurn } from "../../engine/draftSession";
import { useAppContext } from "../../context/AppContext";
import { POS_TO_ROLE } from "../../types/app";
import { AnalyticsView } from "../../components/AnalyticsView";
import { Champ, DraftColumns, RoleBar } from "../../components/ChampIcons";

export function LiveTab() {
  const {
    isDemo,
    th,
    ver,
    lcu,
    isLive,
    catalog,
    pool,
    setTab,
    importMastery,
    opggMatchups,
    opggGames,
    opggMatchupKey,
    fetchOpggForEnemy,
  } = useAppContext();

  const [liveRole, setLiveRole] = useState<RoleId>("MID");
  const [roleManual, setRoleManual] = useState(false);
  const [livePhase, setLivePhase] = useState<PhaseId>(isDemo ? "COUNTER" : "BLIND");
  const [liveAllies, setLiveAllies] = useState<(string | null)[]>(() =>
    isDemo ? ["Ornn", "LeeSin", null, "Jinx", "Thresh"] : [null, null, null, null, null]
  );
  const [liveEnemies, setLiveEnemies] = useState<(string | null)[]>(() =>
    isDemo ? ["Darius", "Viego", "Ahri", "Caitlyn", "Lulu"] : [null, null, null, null, null]
  );
  const [liveExtraEnemies, setLiveExtraEnemies] = useState<string[]>([]);
  const [enemyRoleOverrides, setEnemyRoleOverrides] = useState<Record<string, RoleId>>({});
  const [enemyEditSlot, setEnemyEditSlot] = useState<number | null>(null);
  const [liveBans, setLiveBans] = useState<Set<string>>(() =>
    isDemo ? new Set(["Zed", "Yasuo", "Aatrox", "Leona", "Khazix", "Syndra", "Yone", "Viktor", "Kaisa", "Blitzcrank"]) : new Set()
  );
  const [lockedId, setLockedId] = useState<string | null>(null);
  const [showAlt, setShowAlt] = useState(false);

  // Sync LCU ChampSelect state
  useEffect(() => {
    if (lcu.gameflow_phase !== "ChampSelect") {
      if (lcu.gameflow_phase !== "InProgress") {
        setRoleManual(false);
        setLockedId(null);
        setShowAlt(false);
        setEnemyRoleOverrides({});
        setEnemyEditSlot(null);
      }
      return;
    }
    if (!lcu.champ_select || !catalog) return;
    const cs = lcu.champ_select;
    const na: (string | null)[] = [null, null, null, null, null];
    let dr: RoleId = liveRole;
    let lid: string | null = null;

    cs.my_team.forEach((s, i) => {
      const role = POS_TO_ROLE[s.assigned_position.toLowerCase()];
      const idx = role ? ROLES.find((r) => r.id === role)!.idx : i % 5;
      const ck = s.champion_id > 0 ? s.champion_id : s.champion_pick_intent;
      if (ck > 0 && catalog.byKey[ck]) na[idx] = catalog.byKey[ck].id;
      if (s.cell_id === cs.local_player_cell_id) {
        dr = role || ROLES[i % 5].id;
        if (s.champion_id > 0 && catalog.byKey[s.champion_id]) lid = catalog.byKey[s.champion_id].id;
      }
    });

    const enemyInputs = cs.their_team.map((s) => ({
      championId:
        s.champion_id > 0 && catalog.byKey[s.champion_id] ? catalog.byKey[s.champion_id].id : null,
      assignedPosition: s.assigned_position,
    }));
    const inferred = inferEnemyAssignments(enemyInputs, catalog, enemyRoleOverrides);

    const nb = new Set<string>();
    [...cs.my_bans, ...cs.their_bans].forEach((k) => {
      if (catalog.byKey[k]) nb.add(catalog.byKey[k].id);
    });

    const eff = roleManual ? liveRole : dr;
    const ri = ROLES.find((r) => r.id === eff)!.idx;
    const ph: PhaseId = observeClientTurn(lcu).kind === "ban" ? "BAN" : inferred.slots[ri] ? "COUNTER" : "BLIND";

    if (!roleManual) setLiveRole(dr);
    setLockedId(lid);
    setLivePhase(ph);
    setLiveAllies(na);
    setLiveEnemies(inferred.slots);
    setLiveExtraEnemies(inferred.unplaced);
    setLiveBans(nb);
  }, [lcu, catalog, roleManual, liveRole, enemyRoleOverrides]);

  const curLaneEnemyId = liveEnemies[ROLES.find((r) => r.id === liveRole)!.idx];
  useEffect(() => {
    if (isLive) fetchOpggForEnemy(curLaneEnemyId, liveRole);
  }, [isLive, curLaneEnemyId, liveRole, fetchOpggForEnemy]);

  const analytics = useMemo(
    () =>
      computeDraftAnalytics({
        myRole: liveRole,
        phase: livePhase,
        allies: liveAllies,
        enemies: liveEnemies,
        extraEnemies: liveExtraEnemies,
        liveMatchups: opggMatchupKey === `${curLaneEnemyId}:${liveRole}` ? opggMatchups : undefined,
        liveMatchupGames: opggMatchupKey === `${curLaneEnemyId}:${liveRole}` ? opggGames : undefined,
        bannedIds: liveBans,
        userPool: pool,
        catalog,
      }),
    [liveRole, curLaneEnemyId, livePhase, liveAllies, liveEnemies, liveExtraEnemies, opggMatchups, opggGames, opggMatchupKey, liveBans, pool, catalog]
  );

  const locked = useMemo(
    () => (lockedId ? resolveChampProfile(lockedId, catalog, pool) : null),
    [lockedId, catalog, pool]
  );
  const showLocked = Boolean(locked && !showAlt);

  return (
    <div className="flex-1 overflow-y-auto overlay-scroll p-4 space-y-4">
      {!isLive ? (
        <div className="space-y-4">
          <div className={`${th.cardBg} rounded-2xl p-6 text-center space-y-3 border ${th.border}`}>
            <div className={`w-16 h-16 mx-auto rounded-2xl border flex items-center justify-center ${th.accentSoft}`}>
              <Radio className="w-8 h-8" />
            </div>
            <h2 className={`text-[19px] font-extrabold ${th.text}`}>
              {lcu.connected ? "Клиент LoL подключён" : "Запустите клиент LoL"}
            </h2>
            <p className={`text-[14px] ${th.muted} leading-relaxed max-w-sm mx-auto`}>
              {lcu.connected
                ? "Как только начнётся выбор чемпионов, здесь появятся живые контрпики, баны и билд под твою линию."
                : "Оверлей автоматически найдёт запущенный клиент игры и подключится."}
            </p>
            {lcu.connected && (
              <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-[14px] font-bold ${th.okBadge}`}>
                <UserCheck className="w-4 h-4" /> {lcu.summoner_name}
              </div>
            )}
          </div>

          <div className={`${th.cardBg} rounded-2xl p-4 border ${th.border}`}>
            <div className="flex items-center justify-between mb-3">
              <span className={`text-[16px] font-extrabold ${th.text} flex items-center gap-2`}>
                <Crown className={`w-5 h-5 ${th.accentText}`} /> Твой пул ({pool.size})
              </span>
              <button
                type="button"
                onClick={() => setTab("POOL")}
                className={`text-[14px] font-bold ${th.accentText} hover:underline cursor-pointer`}
              >
                Настроить →
              </button>
            </div>
            {pool.size === 0 ? (
              <div className="text-center py-4 space-y-3">
                <p className={`text-[14px] ${th.muted}`}>
                  Выбери своих чемпионов, чтобы рекомендации строились в первую очередь из твоего пула.
                </p>
                <div className="flex justify-center gap-2.5">
                  {lcu.top_mastery_ids.length > 0 && (
                    <button
                      type="button"
                      onClick={importMastery}
                      className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-[14px] font-extrabold cursor-pointer ${th.accent}`}
                    >
                      <Download className="w-4 h-4" /> Импорт из LoL
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setTab("POOL")}
                    className={`px-4 py-2.5 rounded-xl ${th.insetBg} border ${th.borderStrong} text-[14px] font-bold cursor-pointer`}
                  >
                    Выбрать вручную
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {[...pool].map((id) => (
                  <div
                    key={id}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl ${th.insetBg} border ${th.border}`}
                  >
                    <Champ id={id} ver={ver} size={26} round={7} />
                    <span className={`text-[13px] font-bold ${th.text}`}>{catalog?.byId[id]?.name || id}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <RoleBar
            value={liveRole}
            onChange={(r) => {
              setRoleManual(true);
              setLiveRole(r);
            }}
          />

          <div className="space-y-3 relative">
            <DraftColumns
              allies={liveAllies}
              enemies={liveEnemies}
              highlightIdx={ROLES.find((r) => r.id === liveRole)!.idx}
              clickableEnemies
              onEnemyClick={(idx) => {
                if (liveEnemies[idx]) setEnemyEditSlot(enemyEditSlot === idx ? null : idx);
              }}
              allyLabel="Твоя команда"
              enemyLabel="Враги (клик — сменить роль)"
            />

            {enemyEditSlot !== null && liveEnemies[enemyEditSlot] && (
              <div
                className={`${th.cardBg} border-2 ${th.borderStrong} rounded-2xl p-3 shadow-lg flex items-center justify-between gap-2`}
              >
                <span className={`text-[13px] font-bold ${th.text}`}>
                  На какую линию идёт {liveEnemies[enemyEditSlot]}?
                </span>
                <div className="flex gap-1">
                  {ROLES.map((r) => (
                    <button
                      type="button"
                      key={r.id}
                      onClick={() => {
                        const cid = liveEnemies[enemyEditSlot]!;
                        setEnemyRoleOverrides((prev) => ({ ...prev, [cid]: r.id }));
                        setEnemyEditSlot(null);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-[12px] font-extrabold cursor-pointer ${th.accent}`}
                    >
                      {r.short}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setEnemyEditSlot(null)}
                    className={`p-1.5 rounded-lg ${th.insetBg} ${th.muted} cursor-pointer`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          <AnalyticsView
            analytics={analytics}
            curRole={liveRole}
            curPhase={livePhase}
            locked={locked}
            showLocked={showLocked}
            showAlt={showAlt}
            setShowAlt={setShowAlt}
          />
        </div>
      )}
    </div>
  );
}
