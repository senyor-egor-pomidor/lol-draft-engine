import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  ChevronDown,
  Crosshair,
  Layers,
  Shield,
  Sparkles,
  Swords,
  Zap,
} from "lucide-react";
import {
  ChampProfile,
  ITEMS,
  PhaseId,
  ROLES,
  RoleId,
  SPELLS,
  resolveChampProfile,
} from "../data/champions";
import {
  DraftAnalytics,
  getFightPlanForChampion,
} from "../engine/draftEngine";
import { useAppContext } from "../context/AppContext";
import { getRuneTreeStyle } from "../types/app";
import { Champ, Item, Spell } from "./ChampIcons";

interface AnalyticsViewProps {
  analytics: DraftAnalytics;
  curRole: RoleId;
  curPhase: PhaseId;
  locked: ChampProfile | null;
  showLocked: boolean;
  showAlt: boolean;
  setShowAlt: (v: boolean) => void;
}

export function AnalyticsView({
  analytics,
  curRole,
  curPhase,
  locked,
  showLocked,
  showAlt,
  setShowAlt,
}: AnalyticsViewProps) {
  const { isDemo, th, themeId, ver, lcu, catalog, pool } = useAppContext();

  const [selCard, setSelCard] = useState<1 | 2>(1);
  const [expandedSection, setExpandedSection] = useState<"lane" | "team" | null>(null);
  const [customBuildChampId, setCustomBuildChampId] = useState<string | null>(null);
  const [showFightPlan, setShowFightPlan] = useState(isDemo);

  const curRoleLabel = ROLES.find((r) => r.id === curRole)!.label;
  const activeRec = selCard === 1 ? analytics.card1 : analytics.card2 ?? analytics.card1;

  const customChamp = useMemo(
    () => (customBuildChampId ? resolveChampProfile(customBuildChampId, catalog, pool) : null),
    [customBuildChampId, catalog, pool]
  );

  const plan = useMemo(
    () =>
      analytics.getPlanForChampion(
        showLocked ? locked : customChamp || activeRec?.champ || null
      ),
    [analytics, activeRec, showLocked, locked, customChamp]
  );

  return (
    <div className="space-y-4">
      {/* Live Enemy Lane Status Banner */}
      <div
        className={`rounded-2xl p-3.5 border flex items-center gap-3.5 ${
          analytics.laneEnemy ? th.enemySoft : th.cardBg + " " + th.border
        }`}
      >
        {analytics.laneEnemy ? (
          <>
            <Champ
              id={analytics.laneEnemy.id}
              ver={ver}
              size={48}
              round={12}
              border="border-2 border-current/40"
            />
            <div className="flex-1 min-w-0">
              <div className="text-[12px] font-extrabold uppercase tracking-wider opacity-85">
                Вражеский {curRoleLabel} пикнут
              </div>
              <div className={`text-[16px] font-extrabold ${th.text} truncate`}>
                Против тебя: {analytics.laneEnemy.name}
              </div>
              <div className={`text-[13px] ${th.muted}`}>
                Режим контрпика — подбираем лучший ответ на линию
              </div>
            </div>
          </>
        ) : (
          <>
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${th.insetBg} border ${th.border}`}
            >
              <Crosshair className={`w-6 h-6 ${th.accentText}`} />
            </div>
            <div className="flex-1 min-w-0">
              <div className={`text-[12px] font-extrabold uppercase tracking-wider ${th.accentText}`}>
                Вражеский {curRoleLabel} ещё не пикнул
              </div>
              <div className={`text-[15px] font-bold ${th.text}`}>
                {curPhase === "BAN"
                  ? "Фаза банов — закрой опасных контров"
                  : "Blind Pick — безопасный пик под состав врага"}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Team Balance */}
      <div className={`${th.cardBg} rounded-2xl p-4 border ${th.border}`}>
        <div className="flex items-center justify-between mb-2.5">
          <span className={`text-[15px] font-extrabold ${th.text} flex items-center gap-2`}>
            <Swords className={`w-5 h-5 ${th.accentText}`} /> Оценка баланса команды
          </span>
          <div className="flex items-center gap-3 font-mono text-[14px] font-extrabold">
            <span className={analytics.missingAD ? th.enemyColor : "text-amber-600"}>
              AD {analytics.adPct}%
            </span>
            <span className={th.muted}>│</span>
            <span className={analytics.missingAP ? th.enemyColor : th.allyColor}>
              AP {analytics.apPct}%
            </span>
          </div>
        </div>
        <div className={`h-3 w-full rounded-full ${th.insetBg} overflow-hidden flex border ${th.border} mb-3.5`}>
          <div
            className="h-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all duration-300"
            style={{ width: `${analytics.adPct}%` }}
          />
          <div
            className={`h-full transition-all duration-300 ${
              themeId === "japan"
                ? "bg-gradient-to-r from-[#2B5082] to-[#1E3A5F]"
                : "bg-gradient-to-r from-emerald-400 to-teal-500"
            }`}
            style={{ width: `${analytics.apPct}%` }}
          />
        </div>
        {(analytics.missingAP || analytics.missingAD) && (
          <div
            className={`mb-3 px-3.5 py-2.5 rounded-xl border text-[13px] font-bold flex items-center gap-2 ${th.warnBadge}`}
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {analytics.missingAP
              ? "Критически мало AP урона! Враги соберут броню."
              : "Критически мало AD урона!"}
          </div>
        )}
        <div className="grid grid-cols-3 gap-2">
          {[
            { ok: analytics.allyCount === 0 || analytics.hasFrontline, label: "Фронтлайн", icon: Shield },
            { ok: analytics.allyCount === 0 || analytics.hasCC, label: "Контроль", icon: Zap },
            { ok: analytics.allyCount === 0 || analytics.hasRanged, label: "Рендж", icon: Crosshair },
          ].map(({ ok, label, icon: Ico }) => (
            <div
              key={label}
              className={`px-3 py-2.5 rounded-xl border text-[13px] font-bold flex items-center justify-center gap-1.5 ${
                ok ? th.okBadge : th.warnBadge
              }`}
            >
              {ok ? <Ico className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />} {label}
            </div>
          ))}
        </div>
      </div>

      {/* Recommendations */}
      {showLocked && locked ? (
        <div
          className={`${th.cardBg} border-2 ${
            themeId === "japan" ? "border-[#D92B3A]" : "border-[#D4A853]"
          } rounded-2xl p-4 flex items-center gap-4`}
        >
          <Champ id={locked.id} ver={ver} size={64} round={16} border="border-2 border-current/30" />
          <div className="flex-1 min-w-0">
            <div className={`text-[12px] font-extrabold uppercase tracking-wider ${th.accentText} mb-0.5`}>
              {lcu.gameflow_phase === "InProgress" ? "В игре" : "Пик зафиксирован"} • {curRoleLabel}
            </div>
            <div className={`text-[20px] font-extrabold ${th.text} truncate`}>{locked.name}</div>
            <div className={`text-[13px] ${th.muted}`}>
              {analytics.laneEnemy ? `Против ${analytics.laneEnemy.name}` : "Билд адаптирован под врагов"}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowAlt(true)}
            className={`px-4 py-2.5 rounded-xl border ${th.borderStrong} ${th.insetBg} text-[13px] font-extrabold ${th.text} cursor-pointer hover:opacity-85`}
          >
            Пики
          </button>
        </div>
      ) : curPhase === "BAN" ? (
        <div className="space-y-2.5">
          <div
            className={`text-[14px] font-extrabold uppercase tracking-wider ${th.enemyColor} flex items-center gap-2`}
          >
            <Ban className="w-5 h-5" /> Кого забанить на {curRoleLabel}
          </div>
          {analytics.smartBans.map((b, i) => (
            <div key={b.id} className={`${th.cardBg} border ${th.border} rounded-2xl p-3.5 flex items-center gap-4`}>
              <div className="relative">
                <Champ id={b.id} ver={ver} size={56} round={14} border="border border-current/25" />
                <span className="absolute -top-2 -left-2 w-6 h-6 rounded-full bg-[#D92B3A] text-white text-[12px] font-extrabold flex items-center justify-center shadow">
                  {i + 1}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[17px] font-extrabold ${th.text}`}>{b.name}</span>
                  <span className={`text-[12px] font-bold px-2.5 py-0.5 rounded-lg ${th.insetBg} ${th.muted}`}>
                    {b.roleClass}
                  </span>
                </div>
                <p className={`text-[14px] ${th.enemyColor} font-semibold mt-0.5`}>{b.reason}</p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {showAlt && locked && (
            <div className={`flex items-center justify-between px-4 py-2.5 rounded-xl border ${th.accentSoft}`}>
              <span className="text-[14px] font-bold">Ты выбрал {locked.name}</span>
              <button
                type="button"
                onClick={() => setShowAlt(false)}
                className={`text-[13px] font-extrabold ${th.accent} px-3.5 py-1.5 rounded-xl cursor-pointer`}
              >
                ← К билду
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            {/* Card 1 */}
            {analytics.card1 && <div
              onClick={() => {
                setSelCard(1);
                setCustomBuildChampId(null);
              }}
              className={`text-left ${th.cardBg} rounded-2xl p-4 border-2 transition cursor-pointer flex flex-col gap-3 ${
                selCard === 1 && !customBuildChampId
                  ? themeId === "japan"
                    ? "border-[#D92B3A] shadow-md"
                    : "border-[#D4A853] shadow-md"
                  : `${th.border}`
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-[12px] font-extrabold uppercase tracking-wider ${th.accentText}`}>
                  {curPhase === "BLIND" ? "Лучший Blind" : "Контрпик"}
                </span>
                {analytics.card1.inPool && (
                  <span className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold border ${th.accentSoft}`}>
                    Твой пул
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3.5">
                <Champ id={analytics.card1.champ.id} ver={ver} size={60} round={14} border="border border-current/25" />
                <div className="min-w-0">
                  <div className={`text-[18px] font-extrabold ${th.text} truncate`}>
                    {analytics.card1.champ.name}
                  </div>
                  <div className={`text-[14px] font-mono font-extrabold ${th.accentText}`}>
                    {analytics.card1.metric}
                  </div>
                </div>
              </div>
              <div className="space-y-1.5 flex-1">
                {analytics.card1.reasons.map((r, i) => (
                  <div
                    key={i}
                    className={`text-[13px] font-medium ${th.text} ${th.insetBg} rounded-xl px-3 py-1.5 border ${th.border}`}
                  >
                    • {r}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setExpandedSection(expandedSection === "lane" ? null : "lane");
                }}
                className={`w-full py-2 px-3 rounded-xl text-[12px] font-extrabold border flex items-center justify-center gap-1.5 cursor-pointer ${
                  expandedSection === "lane"
                    ? th.accent + " border-transparent"
                    : `${th.insetBg} ${th.text} ${th.borderStrong}`
                }`}
              >
                {expandedSection === "lane"
                  ? "Свернуть список"
                  : `Раскрыть пул (${analytics.allPoolRanked.length})`}
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    expandedSection === "lane" ? "rotate-180" : ""
                  }`}
                />
              </button>
            </div>}

            {/* Card 2 */}
            {analytics.card2 && <div
              onClick={() => {
                setSelCard(2);
                setCustomBuildChampId(null);
              }}
              className={`text-left ${th.cardBg} rounded-2xl p-4 border-2 transition cursor-pointer flex flex-col gap-3 ${
                selCard === 2 && !customBuildChampId
                  ? themeId === "japan"
                    ? "border-[#1E3A5F] shadow-md"
                    : "border-[#34D399] shadow-md"
                  : `${th.border}`
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-[12px] font-extrabold uppercase tracking-wider ${th.allyColor}`}>
                  В драфт тимы
                </span>
                <span className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold border ${th.allySoft}`}>
                  {analytics.card2.inPool ? "Твой пул" : "Синергия"}
                </span>
              </div>
              <div className="flex items-center gap-3.5">
                <Champ id={analytics.card2.champ.id} ver={ver} size={60} round={14} border="border border-current/25" />
                <div className="min-w-0">
                  <div className={`text-[18px] font-extrabold ${th.text} truncate`}>
                    {analytics.card2.champ.name}
                  </div>
                  <div className={`text-[14px] font-mono font-extrabold ${th.allyColor}`}>
                    {analytics.card2.metric}
                  </div>
                </div>
              </div>
              <div className="space-y-1.5 flex-1">
                {analytics.card2.reasons.map((r, i) => (
                  <div
                    key={i}
                    className={`text-[13px] font-medium ${th.text} ${th.insetBg} rounded-xl px-3 py-1.5 border ${th.border}`}
                  >
                    • {r}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setExpandedSection(expandedSection === "team" ? null : "team");
                }}
                className={`w-full py-2 px-3 rounded-xl text-[12px] font-extrabold border flex items-center justify-center gap-1.5 cursor-pointer ${
                  expandedSection === "team"
                    ? th.accent + " border-transparent"
                    : `${th.insetBg} ${th.text} ${th.borderStrong}`
                }`}
              >
                {expandedSection === "team"
                  ? "Свернуть список"
                  : `Раскрыть пул (${analytics.allTeamRanked.length})`}
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    expandedSection === "team" ? "rotate-180" : ""
                  }`}
                />
              </button>
            </div>}
          </div>
          {!analytics.card1 && <p role="status">Для этой роли нет доступных рекомендаций.</p>}

          {/* Expanded Pool Column */}
          {expandedSection && (
            <div className={`${th.cardBg} rounded-2xl p-4 border ${th.borderStrong} space-y-2.5`}>
              <div className="flex items-center justify-between">
                <span
                  className={`text-[13px] font-extrabold uppercase tracking-wider ${
                    expandedSection === "lane" ? th.accentText : th.allyColor
                  }`}
                >
                  {expandedSection === "lane"
                    ? `Топ пула: Контрпик (${curRoleLabel})`
                    : `Топ пула: В драфт тимы (${curRoleLabel})`}
                </span>
                <span className={`text-[12px] font-semibold ${th.muted}`}>Нажми — показать руны ниже</span>
              </div>
              <div className="space-y-1.5 max-h-72 overflow-y-auto overlay-scroll pr-1">
                {(expandedSection === "lane" ? analytics.allPoolRanked : analytics.allTeamRanked).map(
                  (item, idx) => {
                    const isSelected = plan?.champ.id === item.champ.id;
                    return (
                      <button
                        type="button"
                        key={item.champ.id}
                        onClick={() => setCustomBuildChampId(item.champ.id)}
                        className={`w-full p-2.5 rounded-xl border flex items-center gap-3 text-left cursor-pointer transition ${
                          isSelected
                            ? `${th.accentSoft} border-current`
                            : `${th.insetBg} ${th.border} hover:opacity-90`
                        }`}
                      >
                        <span className={`w-6 text-center font-mono text-[13px] font-extrabold ${th.muted}`}>
                          {idx + 1}
                        </span>
                        <Champ id={item.champ.id} ver={ver} size={38} round={10} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className={`text-[14px] font-extrabold ${th.text} truncate`}>
                              {item.champ.name}
                            </span>
                            {item.inPool && (
                              <span className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold border ${th.accentSoft}`}>
                                Пул
                              </span>
                            )}
                          </div>
                          <div className={`text-[12px] ${th.muted} truncate`}>{item.reasons.join(" • ")}</div>
                        </div>
                        <span
                          className={`text-[13px] font-mono font-extrabold ${
                            expandedSection === "lane" ? th.accentText : th.allyColor
                          } shrink-0`}
                        >
                          {item.metric}
                        </span>
                      </button>
                    );
                  }
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Build Plan (AFTER the pool list) */}
      {plan && (() => {
        const fp = getFightPlanForChampion(plan.champ);
        return (
          <div className={`${th.cardBg} rounded-2xl p-4 border ${th.border} space-y-4`}>
            <div className={`flex items-center justify-between pb-3 border-b ${th.border}`}>
              <div className="flex items-center gap-3">
                <Champ id={plan.champ.id} ver={ver} size={36} round={10} />
                <span className={`text-[16px] font-extrabold ${th.text}`}>
                  {plan.champ.name}
                  {analytics.laneEnemy ? ` vs ${analytics.laneEnemy.name}` : ""}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowFightPlan((v) => !v)}
                className={`px-3 py-1.5 rounded-lg text-[12px] font-extrabold border cursor-pointer ${
                  showFightPlan
                    ? th.accent + " border-transparent"
                    : `${th.insetBg} ${th.text} ${th.borderStrong}`
                }`}
              >
                {showFightPlan ? "Скрыть план" : "План в файтах"}
              </button>
            </div>

            {showFightPlan && (
              <div className={`${th.insetBg} rounded-xl p-3.5 border ${th.borderStrong} space-y-2.5`}>
                <div className={`text-[12px] font-extrabold uppercase tracking-wider ${th.accentText}`}>
                  Позиция в файте: {fp.positionRole}
                </div>
                <p className={`text-[13px] ${th.text}`}>{fp.positionDesc}</p>
                <div className="space-y-1">
                  {fp.objectivePlan.map((step, i) => (
                    <div key={i} className={`text-[12px] ${th.muted}`}>
                      <span className={`font-extrabold ${th.accentText} mr-1`}>{i + 1}.</span>
                      {step}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Runes */}
            <div>
              <div
                className={`text-[13px] font-extrabold uppercase tracking-wider ${th.goldText} flex items-center gap-1.5 mb-2.5`}
              >
                <Sparkles className="w-4 h-4" /> Руны
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className={`p-3.5 rounded-xl border ${getRuneTreeStyle(plan.runes.primaryTree, th.isDark)}`}>
                  <div className="text-[14px] font-extrabold mb-1.5">★ {plan.runes.keystone}</div>
                  {plan.runes.primary.map((r, i) => (
                    <div key={i} className={`text-[13px] font-medium ${th.text} py-0.5`}>
                      • {r}
                    </div>
                  ))}
                </div>
                <div className={`p-3.5 rounded-xl border ${getRuneTreeStyle(plan.runes.secondaryTree, th.isDark)}`}>
                  <div className="text-[14px] font-extrabold mb-1.5">{plan.runes.secondaryTree}</div>
                  {plan.runes.secondary.map((r, i) => (
                    <div key={i} className={`text-[13px] font-medium ${th.text} py-0.5`}>
                      • {r}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Spells */}
            <div className={`${th.insetBg} rounded-xl p-3.5 flex items-center gap-3.5 border ${th.border}`}>
              <div className="flex gap-2">
                <Spell k={plan.spells.s1} ver={ver} size={44} />
                <Spell k={plan.spells.s2} ver={ver} size={44} />
              </div>
              <div>
                <div className={`text-[15px] font-extrabold ${th.text}`}>
                  {SPELLS[plan.spells.s1]?.name} + {SPELLS[plan.spells.s2]?.name}
                </div>
                <div className={`text-[13px] font-medium ${th.allyColor}`}>{plan.spells.note}</div>
              </div>
            </div>

            {/* Items */}
            <div>
              <div
                className={`text-[13px] font-extrabold uppercase tracking-wider ${th.muted} flex items-center gap-1.5 mb-2.5`}
              >
                <Layers className={`w-4 h-4 ${th.accentText}`} /> Ключевой закуп
              </div>
              <div className="flex items-stretch gap-2">
                {plan.items.map((it, idx) => (
                  <React.Fragment key={`${it.slot}-${it.id}`}>
                    <div
                      className={`flex-1 ${th.insetBg} rounded-xl p-3 flex flex-col items-center text-center border ${th.border}`}
                    >
                      <span className={`text-[11px] uppercase font-extrabold ${th.muted} mb-2`}>
                        {it.slot}
                      </span>
                      <Item id={it.id} ver={ver} size={48} />
                      <span className={`text-[13px] ${th.text} font-bold mt-2 leading-tight`}>
                        {ITEMS[it.id]?.name || it.id}
                      </span>
                      {it.badge && (
                        <span
                          className={`mt-2 px-2 py-0.5 rounded-lg text-[11px] font-extrabold border ${
                            it.badge.tone === "red"
                              ? th.enemySoft
                              : it.badge.tone === "gold"
                              ? th.goldSoft
                              : th.allySoft
                          }`}
                        >
                          {it.badge.text}
                        </span>
                      )}
                    </div>
                    {idx < 2 && (
                      <div className={`flex items-center ${th.muted}`}>
                        <ArrowRight className="w-4 h-4" />
                      </div>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
