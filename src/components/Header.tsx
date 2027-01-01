import { useState } from "react";
import {
  ChevronDown,
  Compass,
  Crown,
  Download,
  Minus,
  Palette,
  PictureInPicture2,
  Pin,
  Radio,
  Smartphone,
  Swords,
  Trophy,
  X,
} from "lucide-react";
import { useAppContext } from "../context/AppContext";
import { GAMEFLOW_RU, THEMES, TabId, ThemeTokens } from "../types/app";

export function Header() {
  const {
    ver,
    th,
    themeId,
    selectTheme,
    tab,
    setTab,
    mirrorSessionStatus,
    lcu,
    lcuError,
    isLive,
    isDemo,
    opggLiveActive,
    pool,
    pinned,
    togglePin,
    minimize,
    close,
    openRemoteModal,
    setUpdateModalOpen,
    updaterState,
    hasAvailableUpdate,
  } = useAppContext();

  const [themePickerOpen, setThemePickerOpen] = useState(false);

  return (
    <>
      {/* Titlebar */}
      <div
        data-tauri-drag-region
        className={`h-12 px-3.5 ${th.topBarBg} text-white flex items-center justify-between gap-2 shrink-0`}
      >
        <div
          data-tauri-drag-region
          className="flex items-center gap-2 pointer-events-none min-w-0 flex-1 overflow-hidden"
        >
          <img
            src="/logo.png"
            alt="Logo"
            className="w-7 h-7 rounded-lg object-cover shadow shrink-0"
          />
          <span className="text-[14px] font-extrabold tracking-wide uppercase whitespace-nowrap truncate">
            Draft Engine
          </span>
          <span className="hidden min-[520px]:inline-block px-2 py-0.5 text-[11px] font-mono font-bold rounded-md bg-white/10 text-white/80 shrink-0">
            {ver}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {tab !== "DRAFT" && tab !== "MIRROR" && <button
            type="button"
            onClick={openRemoteModal}
            title="Управление с телефона по Wi-Fi"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[12px] font-bold text-white cursor-pointer transition"
          >
            <Smartphone className="w-4 h-4" />
            Телефон
          </button>}

          <div className="relative">
            <button
              type="button"
              onClick={() => setThemePickerOpen((v) => !v)}
              title="Выбрать тему"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[12px] font-bold text-white cursor-pointer transition"
            >
              <Palette className="w-4 h-4" />
              {th.label}
              <ChevronDown className="w-3.5 h-3.5 opacity-75" />
            </button>
            {themePickerOpen && (
              <div
                className={`absolute right-0 top-10 z-50 w-44 ${th.cardBg} border-2 ${th.borderStrong} rounded-xl shadow-2xl p-1.5 space-y-1`}
              >
                {(Object.values(THEMES) as ThemeTokens[]).map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    onClick={() => {
                      selectTheme(item.id);
                      setThemePickerOpen(false);
                    }}
                    className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between text-[13px] font-bold cursor-pointer transition ${
                      themeId === item.id ? th.accent : `${th.text} hover:opacity-80`
                    }`}
                  >
                    <span>{item.label}</span>
                    <span className="flex items-center gap-1">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/20"
                        style={{ backgroundColor: item.swatch[0] }}
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/20"
                        style={{ backgroundColor: item.swatch[1] }}
                      />
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setUpdateModalOpen(true)}
            title={
              updaterState.status === "update_available" || updaterState.status === "ready_to_install"
                ? `Доступно обновление ${updaterState.availableVersion}`
                : "Обновления"
            }
            aria-label="Обновления"
            className={`p-2 rounded-lg transition cursor-pointer relative ${
              hasAvailableUpdate
                ? "text-emerald-300 bg-emerald-500/15 hover:bg-emerald-500/25"
                : "text-white/60 hover:text-white hover:bg-white/10"
            }`}
          >
            <Download className="w-4 h-4" />
            {hasAvailableUpdate && (
              <span
                className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-400 ring-1 ring-neutral-950"
                aria-hidden="true"
              />
            )}
          </button>

          <button
            type="button"
            onClick={togglePin}
            title="Поверх всех окон"
            className={`p-2 rounded-lg transition cursor-pointer ${
              pinned ? "bg-[#D92B3A] text-white" : "text-white/60 hover:text-white hover:bg-white/10"
            }`}
          >
            <Pin className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={minimize}
            className="p-2 rounded-lg text-white/60 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={close}
            className="p-2 rounded-lg text-white/60 hover:text-rose-400 hover:bg-rose-500/20 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Status + Tabs */}
      <div className={`px-3 sm:px-4 pt-2.5 pb-2.5 ${th.headerBg} border-b ${th.border} shrink-0 space-y-2.5`}>
        {tab !== "DRAFT" && tab !== "MIRROR" && <div className="flex items-center gap-2.5">
          <span
            className={`w-3 h-3 rounded-full shrink-0 ${
              lcu.connected
                ? isLive
                  ? "bg-[#D92B3A] animate-pulse"
                  : "bg-emerald-500"
                : "bg-stone-400"
            }`}
          />
          <span className={`text-[14px] font-bold ${th.text} truncate flex-1`}>
            {lcu.connected
              ? `${lcu.summoner_name || "Игрок"} • ${
                  GAMEFLOW_RU[lcu.gameflow_phase] || lcu.gameflow_phase
                }`
              : "Ожидание клиента League of Legends..."}
          </span>

          {/* Service Status Pills */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span
              title={
                isDemo ? "Учебный сценарий с примером состояния клиента"
                  : lcuError
                  ? "LCU: ошибка опроса клиента"
                  : lcu.connected
                  ? "LCU: клиент LoL подключён"
                  : "LCU: поиск клиента LoL"
              }
              className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border flex items-center gap-1 ${th.insetBg} ${th.border}`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  lcuError ? "bg-rose-500" : lcu.connected ? "bg-emerald-500" : "bg-amber-400"
                }`}
              />
              {isDemo ? "Демо LCU" : "LCU"}
            </span>
            <span
              title={
                isDemo ? "Рекомендации рассчитаны по локальным правилам"
                  : opggLiveActive
                  ? "OP.GG: получен ответ поставщика"
                  : "OP.GG: локальный фоллбэк (офлайн или нет матчапа)"
              }
              className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border flex items-center gap-1 ${th.insetBg} ${th.border}`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  opggLiveActive ? "bg-emerald-500" : "bg-amber-400/70"
                }`}
              />
              {isDemo ? "Эвристика" : "OP.GG"}
            </span>
          </div>
          {(updaterState.status === "update_available" || updaterState.status === "ready_to_install") && (
            <button
              type="button"
              onClick={() => setUpdateModalOpen(true)}
              className="px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer shrink-0"
            >
              Обновление {updaterState.availableVersion}
            </button>
          )}
          {lcu.champ_select?.is_my_turn && (
            <span className={`px-2.5 py-1 rounded-lg text-[12px] font-extrabold animate-pulse ${th.accent}`}>
              {lcu.champ_select.my_action_type === "ban" ? "ТВОЙ БАН!" : "ТВОЙ ПИК!"}
            </span>
          )}
        </div>}

        <div className={`flex sm:grid sm:grid-cols-6 gap-1 ${th.insetBg} p-1.5 rounded-2xl border ${th.border}`}>
          {(
            [
              { id: "DRAFT" as TabId, label: "Драфт", icon: Swords },
              { id: "LIVE" as TabId, label: "Live", icon: Radio },
              { id: "CLASH" as TabId, label: "Клеш", icon: Trophy },
              { id: "TRAIN" as TabId, label: "Тренировка", icon: Compass },
              { id: "POOL" as TabId, label: `Пул (${pool.size})`, icon: Crown },
              { id: "MIRROR" as TabId, label: "Карта", icon: PictureInPicture2 },
            ] as const
          ).map((t) => {
            const active = tab === t.id;
            const mirrorDot =
              t.id === "MIRROR" && mirrorSessionStatus === "running"
                ? "var(--d-success)"
                : t.id === "MIRROR" && mirrorSessionStatus === "paused"
                  ? "var(--d-warning)"
                  : t.id === "MIRROR" && mirrorSessionStatus === "error"
                    ? "var(--d-error)"
                    : null;
            return (
              <button
                type="button"
                key={t.id}
                onClick={() => setTab(t.id)}
                aria-current={active ? "page" : undefined}
                title={t.id === "MIRROR" ? "Map Mirror — зеркало мини-карты" : undefined}
                className={`flex-auto sm:flex-initial py-2.5 px-1.5 sm:px-2 rounded-xl text-[11px] sm:text-[13px] font-extrabold flex items-center justify-center gap-1 whitespace-nowrap transition cursor-pointer ${
                  active ? `${th.accent} shadow-sm` : `${th.muted} hover:opacity-85`
                }`}
              >
                <t.icon className="hidden md:block w-4 h-4 shrink-0" />
                <span>{t.label}</span>
                {mirrorDot && (
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${active ? "ring-1 ring-[var(--d-onAccent)]/80" : ""}`}
                    style={{ backgroundColor: mirrorDot }}
                    aria-label={`Статус Map Mirror: ${mirrorSessionStatus}`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
