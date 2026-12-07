import { useEffect, useState } from "react";
import { Compass } from "lucide-react";
import { ROLES, RoleId, SPELLS, resolveChampProfile } from "../../data/champions";
import {
  TrainStage,
  computeDraftAnalytics,
  generateTrainingScenario,
} from "../../engine/draftEngine";
import { useAppContext } from "../../context/AppContext";
import { getRuneTreeStyle } from "../../types/app";
import { Champ, DraftColumns, Item, RoleBar, Spell } from "../../components/ChampIcons";

export function TrainingTab() {
  const { isDemo, th, ver, catalog, pool, allChamps } = useAppContext();

  const [trainRole, setTrainRole] = useState<RoleId>("MID");
  const [trainStage, setTrainStage] = useState<TrainStage>(isDemo ? "LAST" : "RANDOM");
  const [trainScenario, setTrainScenario] = useState<{
    actualStage: Exclude<TrainStage, "RANDOM">;
    allies: (string | null)[];
    enemies: (string | null)[];
    desc: string;
  } | null>(() =>
    isDemo
      ? {
          actualStage: "LAST",
          allies: ["Ornn", "Viego", null, "Jinx", "Thresh"],
          enemies: ["Darius", "LeeSin", "Ahri", "Caitlyn", "Lulu"],
          desc: "Ласт пик (R5): все враги видны, закрой линию и усиль команду!",
        }
      : null
  );
  const [trainUserPick, setTrainUserPick] = useState<string | null>(isDemo ? "Sylas" : null);
  const [trainSearch, setTrainSearch] = useState("");

  useEffect(() => {
    if (!trainScenario) {
      setTrainScenario(generateTrainingScenario(trainRole, trainStage, catalog));
    }
  }, [trainScenario, trainRole, trainStage, catalog]);

  const scenario = trainScenario || {
    actualStage: "MID" as const,
    allies: [null, null, null, null, null],
    enemies: [null, null, null, null, null],
    desc: "Нажми «Зарандомить пик», чтобы начать.",
  };

  const myIdx = ROLES.find((r) => r.id === trainRole)!.idx;
  const trainEnemy = scenario.enemies[myIdx];
  const trainAnalytics = computeDraftAnalytics({
    myRole: trainRole,
    phase: trainEnemy ? "COUNTER" : "BLIND",
    allies: scenario.allies,
    enemies: scenario.enemies,
    bannedIds: new Set(),
    userPool: pool,
    catalog,
  });

  const stages: { id: TrainStage; label: string }[] = [
    { id: "RANDOM", label: "Случайно" },
    { id: "FIRST", label: "Ферст пик" },
    { id: "EARLY", label: "Ранняя" },
    { id: "MID", label: "Мид-драфт" },
    { id: "LAST", label: "Ласт пик" },
  ];

  const q = trainSearch.trim().toLowerCase();
  const pickCandidates = allChamps
    .filter((c) => !scenario.allies.includes(c.id) && !scenario.enemies.includes(c.id))
    .sort((a, b) => (pool.has(b.id) ? 1 : 0) - (pool.has(a.id) ? 1 : 0))
    .filter((c) => !q || c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q));

  const userRankIdx = trainUserPick
    ? trainAnalytics.allPoolRanked.findIndex((x) => x.champ.id === trainUserPick)
    : -1;
  const userEntry = userRankIdx >= 0 ? trainAnalytics.allPoolRanked[userRankIdx] : null;
  const userGrade =
    userRankIdx === 0 || userRankIdx === 1
      ? "S — Топовый выбор!"
      : userRankIdx >= 2 && userRankIdx <= 4
      ? "A — Хороший пик"
      : userRankIdx >= 5
      ? "B — Средний вариант"
      : "Не из твоего пула / офф-мета";

  const userPlan = trainUserPick
    ? trainAnalytics.getPlanForChampion(resolveChampProfile(trainUserPick, catalog, pool))
    : null;

  return (
    <div className="flex-1 overflow-y-auto overlay-scroll p-4 space-y-4">
      <div className={`${th.cardBg} rounded-2xl p-4 border ${th.border} space-y-3.5`}>
        <div className="flex items-center justify-between gap-2">
          <span className={`text-[16px] font-extrabold ${th.text} flex items-center gap-2`}>
            <Compass className={`w-5 h-5 ${th.accentText}`} /> Тренировка драфта
          </span>
          <button
            type="button"
            onClick={() => {
              setTrainScenario(generateTrainingScenario(trainRole, trainStage, catalog));
              setTrainUserPick(null);
            }}
            className={`px-3.5 py-2 rounded-xl text-[13px] font-extrabold cursor-pointer ${th.accent}`}
          >
            🎲 Зарандомить пик
          </button>
        </div>

        <RoleBar
          value={trainRole}
          onChange={(r) => {
            setTrainRole(r);
            setTrainScenario(generateTrainingScenario(r, trainStage, catalog));
            setTrainUserPick(null);
          }}
        />

        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {stages.map((st) => (
            <button
              type="button"
              key={st.id}
              onClick={() => {
                setTrainStage(st.id);
                setTrainScenario(generateTrainingScenario(trainRole, st.id, catalog));
                setTrainUserPick(null);
              }}
              className={`px-3 py-1.5 rounded-xl text-[12px] font-bold whitespace-nowrap border cursor-pointer ${
                trainStage === st.id
                  ? `${th.accent} border-transparent`
                  : `${th.insetBg} ${th.muted} ${th.border}`
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        <div className={`p-3 rounded-xl ${th.insetBg} border ${th.border} text-[13px] font-semibold ${th.text}`}>
          {scenario.desc}
        </div>

        <DraftColumns
          allies={scenario.allies.map((a, idx) => (idx === myIdx ? trainUserPick : a))}
          enemies={scenario.enemies}
          highlightIdx={myIdx}
          allyLabel="Твоя команда"
          enemyLabel="Пики врагов"
        />
      </div>

      {!trainUserPick ? (
        <div className={`${th.cardBg} rounded-2xl p-4 border ${th.border} space-y-3`}>
          <div className="flex items-center justify-between">
            <span className={`text-[14px] font-extrabold ${th.text}`}>Кем закроешь этот драфт?</span>
            <span className={`text-[12px] ${th.muted}`}>Сначала твой пул</span>
          </div>
          <input
            value={trainSearch}
            onChange={(e) => setTrainSearch(e.target.value)}
            placeholder="Поиск чемпиона..."
            className={`w-full ${th.insetBg} border ${th.borderStrong} rounded-xl px-3.5 py-2 text-[14px] ${th.text} focus:outline-none`}
          />
          <div className="grid grid-cols-5 gap-2 max-h-60 overflow-y-auto overlay-scroll pr-1">
            {pickCandidates.map((c) => (
              <button
                type="button"
                key={c.id}
                onClick={() => setTrainUserPick(c.id)}
                className={`flex flex-col items-center p-2 rounded-xl border ${
                  pool.has(c.id) ? th.borderStrong : th.border
                } ${th.insetBg} hover:opacity-85 cursor-pointer`}
              >
                <Champ id={c.id} ver={ver} size={44} round={10} />
                <span className={`text-[11px] font-bold ${th.text} mt-1 truncate w-full text-center`}>
                  {c.name}
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className={`${th.cardBg} rounded-2xl p-4 border-2 ${th.borderStrong} space-y-3`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Champ id={trainUserPick} ver={ver} size={52} round={12} />
                <div>
                  <div className={`text-[12px] font-extrabold uppercase ${th.accentText}`}>
                    Оценка по модели: {userGrade}
                  </div>
                  <div className={`text-[17px] font-extrabold ${th.text}`}>
                    {catalog?.byId[trainUserPick]?.name || trainUserPick}
                  </div>
                  {userEntry && (
                    <div className={`text-[13px] font-mono font-bold ${th.muted}`}>
                      {userEntry.metric} • #{userRankIdx + 1} из {trainAnalytics.allPoolRanked.length} в пуле
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTrainUserPick(null)}
                className={`px-3 py-2 rounded-xl text-[12px] font-extrabold border ${th.borderStrong} ${th.insetBg} ${th.text} cursor-pointer`}
              >
                Другой пик
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {trainAnalytics.card1 && <div className={`p-3 rounded-xl ${th.insetBg} border ${th.border}`}>
                <div className={`text-[11px] font-extrabold uppercase ${th.accentText} mb-1`}>
                  {trainEnemy ? "Лучший контрпик" : "Лучший Blind-пик"}
                </div>
                <div className="flex items-center gap-2">
                  <Champ id={trainAnalytics.card1.champ.id} ver={ver} size={36} round={8} />
                  <div className="min-w-0">
                    <div className={`text-[14px] font-extrabold ${th.text} truncate`}>
                      {trainAnalytics.card1.champ.name}
                    </div>
                    <div className={`text-[12px] font-mono font-bold ${th.accentText}`}>
                      {trainAnalytics.card1.metric}
                    </div>
                  </div>
                </div>
              </div>}
              {trainAnalytics.card2 && <div className={`p-3 rounded-xl ${th.insetBg} border ${th.border}`}>
                <div className={`text-[11px] font-extrabold uppercase ${th.allyColor} mb-1`}>
                  Лучше в драфт тимы
                </div>
                <div className="flex items-center gap-2">
                  <Champ id={trainAnalytics.card2.champ.id} ver={ver} size={36} round={8} />
                  <div className="min-w-0">
                    <div className={`text-[14px] font-extrabold ${th.text} truncate`}>
                      {trainAnalytics.card2.champ.name}
                    </div>
                    <div className={`text-[12px] font-mono font-bold ${th.allyColor}`}>
                      {trainAnalytics.card2.metric}
                    </div>
                  </div>
                </div>
              </div>}
            </div>
            {!trainAnalytics.card1 && <p role="status">Для этой роли нет доступных рекомендаций.</p>}
          </div>

          {userPlan && (
            <div className={`${th.cardBg} rounded-2xl p-4 border ${th.border} space-y-2.5`}>
              <div className={`text-[13px] font-extrabold uppercase ${th.goldText}`}>
                Руны и закуп под твой пик
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className={`p-2.5 rounded-xl border ${getRuneTreeStyle(userPlan.runes.primaryTree, th.isDark)}`}>
                  <div className="text-[12px] font-extrabold mb-1">★ {userPlan.runes.keystone}</div>
                  {userPlan.runes.primary.map((r, i) => (
                    <div key={i} className={`text-[12px] ${th.text}`}>• {r}</div>
                  ))}
                </div>
                <div className={`p-2.5 rounded-xl border ${getRuneTreeStyle(userPlan.runes.secondaryTree, th.isDark)}`}>
                  <div className="text-[12px] font-extrabold mb-1">{userPlan.runes.secondaryTree}</div>
                  {userPlan.runes.secondary.map((r, i) => (
                    <div key={i} className={`text-[12px] ${th.text}`}>• {r}</div>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <Spell k={userPlan.spells.s1} ver={ver} size={36} />
                <Spell k={userPlan.spells.s2} ver={ver} size={36} />
                <span className="mx-1 opacity-30">|</span>
                {userPlan.items.map((it) => (
                  <Item key={`${it.slot}-${it.id}`} id={it.id} ver={ver} size={36} />
                ))}
              </div>
              <div className={`text-[12px] ${th.muted}`}>
                {SPELLS[userPlan.spells.s1]?.name} + {SPELLS[userPlan.spells.s2]?.name}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
