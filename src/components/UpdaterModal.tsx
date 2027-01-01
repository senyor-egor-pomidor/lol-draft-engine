import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Download,
  Info,
  Package,
  RefreshCw,
  RotateCw,
  ShieldCheck,
  X,
} from "lucide-react";
import { useAppContext } from "../context/AppContext";
import {
  UpdateChannel,
  formatBytesRu,
  formatCheckedAtRu,
  formatReleaseDateRu,
  parseReleaseNotes,
} from "../features/updater/updaterModel";

export function UpdaterModal() {
  const {
    th,
    updateModalOpen,
    setUpdateModalOpen,
    updateChannel,
    setUpdateChannel,
    updaterState,
    checkForUpdates,
    downloadUpdate,
    cancelUpdateDownload,
    installAndRestartUpdate,
    mirrorSessionStatus,
    hasActiveDraft,
    isLive,
    isDemo,
  } = useAppContext();

  const [detailsOpen, setDetailsOpen] = useState(false);
  const [confirmDraftInterrupt, setConfirmDraftInterrupt] = useState(false);

  useEffect(() => {
    if (!updateModalOpen) {
      setDetailsOpen(false);
      setConfirmDraftInterrupt(false);
    }
  }, [updateModalOpen]);

  useEffect(() => {
    if (!updateModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && updaterState.status !== "installing") {
        setUpdateModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [updateModalOpen, updaterState.status, setUpdateModalOpen]);

  if (!updateModalOpen) return null;

  const isChecking = updaterState.status === "checking";
  const isDownloading = updaterState.status === "downloading";
  const isInstalling = updaterState.status === "installing";
  const draftBusy = hasActiveDraft || (!isDemo && isLive);
  const mirrorBusy = mirrorSessionStatus === "running" || mirrorSessionStatus === "paused";

  const handleInstallClick = () => {
    if (draftBusy && !confirmDraftInterrupt) {
      setConfirmDraftInterrupt(true);
      return;
    }
    void installAndRestartUpdate();
  };

  const handleChannelChange = (next: UpdateChannel) => {
    if (next === updateChannel || isDownloading || isInstalling) return;
    setConfirmDraftInterrupt(false);
    setUpdateChannel(next);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="updater-modal-title"
      onClick={() => {
        if (!isInstalling) setUpdateModalOpen(false);
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-[448px] ${th.cardBg} border ${th.borderStrong} rounded-xl shadow-2xl overflow-hidden`}
      >
        {/* Header */}
        <div className={`px-4 py-3.5 border-b ${th.border} flex items-center justify-between gap-2`}>
          <div className="flex items-center gap-2 min-w-0">
            <Download className={`w-4 h-4 shrink-0 ${th.accentText}`} />
            <h2 id="updater-modal-title" className={`text-[15px] font-extrabold ${th.text} truncate`}>
              Обновления
            </h2>
          </div>
          <button
            type="button"
            disabled={isInstalling}
            onClick={() => setUpdateModalOpen(false)}
            aria-label="Закрыть окно обновлений"
            className={`p-1.5 rounded-lg ${th.insetBg} ${th.muted} hover:opacity-85 disabled:opacity-40 cursor-pointer`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-3.5">
          {/* Channel Switcher: Stable (default) / Beta (opt-in) */}
          <div className={`p-2 rounded-lg ${th.insetBg} border ${th.border} flex items-center justify-between gap-2`}>
            <div className="min-w-0">
              <div className={`text-[11px] font-bold uppercase tracking-wider ${th.muted}`}>
                Канал обновлений
              </div>
              <div className={`text-[11.5px] ${th.muted} truncate`}>
                {updateChannel === "stable"
                  ? "Только стабильные релизы"
                  : "Включая предварительные RC-версии"}
              </div>
            </div>
            <div className={`inline-flex p-0.5 rounded-lg border ${th.border} ${th.cardBg} shrink-0`}>
              {(["stable", "beta"] as UpdateChannel[]).map((ch) => {
                const active = updateChannel === ch;
                return (
                  <button
                    key={ch}
                    type="button"
                    disabled={isDownloading || isInstalling}
                    aria-pressed={active}
                    onClick={() => handleChannelChange(ch)}
                    className={`px-2.5 py-1 rounded-md text-[11.5px] font-bold transition cursor-pointer disabled:opacity-45 ${
                      active ? th.accent : `${th.muted} hover:opacity-85`
                    }`}
                  >
                    {ch === "stable" ? "Stable" : "Beta"}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Checking state */}
          {(isChecking || updaterState.status === "idle") && (
            <div className={`p-4 rounded-lg ${th.insetBg} border ${th.border} flex items-center gap-3`}>
              <RefreshCw className={`w-5 h-5 shrink-0 animate-spin ${th.accentText}`} />
              <div className="min-w-0">
                <div className={`text-[13.5px] font-bold ${th.text}`}>Проверка обновлений…</div>
                <div className={`text-[12px] ${th.muted}`}>
                  LoL Draft Engine {updaterState.currentVersion}
                </div>
              </div>
            </div>
          )}

          {/* State A: Up to date */}
          {updaterState.status === "up_to_date" && (
            <div className={`p-4 rounded-lg ${th.insetBg} border ${th.border} space-y-3`}>
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="w-5 h-5 shrink-0 mt-0.5"
                  style={{ color: "var(--d-success)" }}
                />
                <div className="min-w-0 space-y-0.5">
                  <div className={`text-[14px] font-extrabold ${th.text}`}>
                    Установлена последняя версия
                  </div>
                  <div className={`text-[12.5px] font-mono ${th.text}`}>
                    LoL Draft Engine {updaterState.currentVersion}
                  </div>
                  <div className={`text-[11.5px] ${th.muted}`}>
                    Последняя проверка: {formatCheckedAtRu(updaterState.checkedAt)}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void checkForUpdates({ silent: false })}
                className={`w-full py-2 px-3 rounded-lg text-[12.5px] font-bold border ${th.borderStrong} ${th.cardBg} ${th.text} hover:border-[var(--d-accent)] transition flex items-center justify-center gap-2 cursor-pointer`}
              >
                <RefreshCw className="w-3.5 h-3.5" /> Проверить обновления
              </button>
            </div>
          )}

          {/* State B: Update Available */}
          {updaterState.status === "update_available" && (
            <div className={`p-4 rounded-lg ${th.insetBg} border ${th.border} space-y-3`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className={`text-[14px] font-extrabold ${th.text}`}>
                    Доступно обновление
                  </div>
                  <div className="flex items-center gap-1.5 mt-1 font-mono text-[12.5px] font-bold">
                    <span className={th.muted}>{updaterState.currentVersion}</span>
                    <span className={th.muted}>→</span>
                    <span style={{ color: "var(--d-success)" }}>{updaterState.availableVersion}</span>
                  </div>
                </div>
                <span
                  className="px-2 py-0.5 rounded text-[10.5px] font-bold border inline-flex items-center gap-1 shrink-0"
                  style={{
                    borderColor: "color-mix(in srgb, var(--d-success) 50%, transparent)",
                    color: "var(--d-success)",
                    background: "color-mix(in srgb, var(--d-success) 12%, var(--d-surface))",
                  }}
                >
                  <ShieldCheck className="w-3 h-3" /> Подписано
                </span>
              </div>

              {(formatReleaseDateRu(updaterState.pubDate) || formatBytesRu(updaterState.sizeBytes)) && (
                <div className={`flex items-center gap-3 flex-wrap text-[11.5px] ${th.muted}`}>
                  {formatReleaseDateRu(updaterState.pubDate) && (
                    <span>Дата выпуска: {formatReleaseDateRu(updaterState.pubDate)}</span>
                  )}
                  {formatBytesRu(updaterState.sizeBytes) && (
                    <span className="font-mono">Размер: {formatBytesRu(updaterState.sizeBytes)}</span>
                  )}
                </div>
              )}

              {parseReleaseNotes(updaterState.notes).length > 0 && (
                <div className={`pt-2 border-t ${th.border} space-y-1`}>
                  <div className={`text-[11px] font-bold uppercase tracking-wider ${th.muted}`}>
                    Что нового
                  </div>
                  <ul className={`text-[12px] ${th.text} space-y-1 max-h-36 overflow-y-auto overlay-scroll pr-1`}>
                    {parseReleaseNotes(updaterState.notes).map((line, idx) => (
                      <li key={idx} className="flex items-start gap-2 leading-snug">
                        <span
                          className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                          style={{ background: "var(--d-accent)" }}
                        />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {!updaterState.signingConfigured && (
                <div
                  className="p-2.5 rounded-md border text-[11.5px] leading-snug"
                  style={{
                    borderColor: "color-mix(in srgb, var(--d-warning) 55%, var(--d-line))",
                    background: "color-mix(in srgb, var(--d-warning) 10%, var(--d-surface))",
                  }}
                >
                  Автоматическая установка доступна только в официальных подписанных релизах. В этой локальной сборке ключ проверки подписи не задан.
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={!updaterState.canInstall}
                  onClick={() => void downloadUpdate()}
                  className={`flex-1 py-2 px-3 rounded-lg text-[13px] font-extrabold transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${th.accent}`}
                >
                  <Download className="w-4 h-4" /> Обновить
                </button>
                <button
                  type="button"
                  onClick={() => setUpdateModalOpen(false)}
                  className={`py-2 px-3.5 rounded-lg text-[12.5px] font-bold border ${th.borderStrong} ${th.cardBg} ${th.text} hover:border-[var(--d-accent)] transition cursor-pointer`}
                >
                  Позже
                </button>
              </div>
            </div>
          )}

          {/* State C: Downloading */}
          {updaterState.status === "downloading" && (
            <div className={`p-4 rounded-lg ${th.insetBg} border ${th.border} space-y-3`}>
              <div className="flex items-center justify-between gap-2">
                <span className={`text-[13.5px] font-extrabold ${th.text}`}>
                  Загрузка {updaterState.availableVersion}…
                </span>
                {updaterState.percent !== null && (
                  <span className="font-mono text-[12.5px] font-bold" style={{ color: "var(--d-accent)" }}>
                    {updaterState.percent}%
                  </span>
                )}
              </div>

              <div
                className="w-full h-2 rounded-full overflow-hidden border"
                style={{ background: "var(--d-bg)", borderColor: "var(--d-line)" }}
                role="progressbar"
                aria-valuenow={updaterState.percent ?? undefined}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full transition-all duration-150"
                  style={{
                    width: `${updaterState.percent ?? 35}%`,
                    background: "var(--d-accent)",
                  }}
                />
              </div>

              <div className="flex items-center justify-between text-[11.5px] font-mono">
                <span className={th.muted}>
                  {formatBytesRu(updaterState.downloadedBytes) || "0 МБ"}
                  {formatBytesRu(updaterState.totalBytes)
                    ? ` / ${formatBytesRu(updaterState.totalBytes)}`
                    : ""}
                </span>
                <span className={th.muted}>Проверка подписи после загрузки</span>
              </div>

              <button
                type="button"
                onClick={() => void cancelUpdateDownload()}
                className={`w-full py-2 px-3 rounded-lg text-[12.5px] font-bold border ${th.borderStrong} ${th.cardBg} ${th.text} hover:border-[var(--d-error)] transition cursor-pointer`}
              >
                Отменить загрузку
              </button>
            </div>
          )}

          {/* State D: Ready to Install */}
          {updaterState.status === "ready_to_install" && (
            <div className={`p-4 rounded-lg ${th.insetBg} border ${th.border} space-y-3`}>
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="w-5 h-5 shrink-0 mt-0.5"
                  style={{ color: "var(--d-success)" }}
                />
                <div className="min-w-0 space-y-0.5">
                  <div className={`text-[14px] font-extrabold ${th.text}`}>
                    Обновление загружено
                  </div>
                  <div className={`text-[12px] ${th.muted}`}>
                    Версия <span className="font-mono font-bold">{updaterState.availableVersion}</span> прошла проверку цифровой подписи. Настройки и профили Map Mirror сохранятся.
                  </div>
                </div>
              </div>

              {mirrorBusy && (
                <div
                  className="p-2.5 rounded-md border text-[11.5px] flex items-start gap-2 leading-snug"
                  style={{
                    borderColor: "color-mix(in srgb, var(--d-blue) 45%, var(--d-line))",
                    background: "color-mix(in srgb, var(--d-blue) 10%, var(--d-surface))",
                  }}
                >
                  <Info className="w-4 h-4 shrink-0 mt-0.5" style={{ color: "var(--d-blue)" }} />
                  <span>Активная сессия Map Mirror будет корректно остановлена перед установкой.</span>
                </div>
              )}

              {draftBusy && (
                <div
                  className="p-2.5 rounded-md border text-[11.5px] flex items-start gap-2 leading-snug"
                  style={{
                    borderColor: "color-mix(in srgb, var(--d-warning) 55%, var(--d-line))",
                    background: "color-mix(in srgb, var(--d-warning) 10%, var(--d-surface))",
                  }}
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: "var(--d-warning)" }} />
                  <span>
                    {confirmDraftInterrupt
                      ? "Подтвердите перезапуск: текущий драфт сохранён локально, но окно приложения закроется для установки."
                      : "Идёт активный драфт. Состояние сохраняется локально, но установка перезапустит приложение."}
                  </span>
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className={`flex-1 py-2 px-3 rounded-lg text-[13px] font-extrabold transition flex items-center justify-center gap-1.5 cursor-pointer ${th.accent}`}
                >
                  <RotateCw className="w-4 h-4" />
                  {confirmDraftInterrupt ? "Подтвердить и перезапустить" : "Установить и перезапустить"}
                </button>
                <button
                  type="button"
                  onClick={() => setUpdateModalOpen(false)}
                  className={`py-2 px-3.5 rounded-lg text-[12.5px] font-bold border ${th.borderStrong} ${th.cardBg} ${th.text} hover:border-[var(--d-accent)] transition cursor-pointer`}
                >
                  Позже
                </button>
              </div>
            </div>
          )}

          {/* Installing state */}
          {updaterState.status === "installing" && (
            <div className={`p-4 rounded-lg ${th.insetBg} border ${th.border} flex items-center gap-3`}>
              <RotateCw className={`w-5 h-5 shrink-0 animate-spin ${th.accentText}`} />
              <div>
                <div className={`text-[13.5px] font-extrabold ${th.text}`}>
                  Установка {updaterState.availableVersion}…
                </div>
                <div className={`text-[12px] ${th.muted}`}>
                  Приложение автоматически перезапустится после завершения.
                </div>
              </div>
            </div>
          )}

          {/* State E: Friendly Error + Collapsible Technical Details */}
          {updaterState.status === "error" && (
            <div className={`p-4 rounded-lg ${th.insetBg} border ${th.border} space-y-3`}>
              <div className="flex items-start gap-3">
                <AlertTriangle
                  className="w-5 h-5 shrink-0 mt-0.5"
                  style={{ color: "var(--d-error)" }}
                />
                <div className="min-w-0 space-y-1">
                  <div className={`text-[14px] font-extrabold ${th.text}`}>
                    Не удалось проверить обновления
                  </div>
                  <p className={`text-[12.5px] ${th.muted} leading-snug m-0`}>
                    {updaterState.message}
                  </p>
                </div>
              </div>

              {updaterState.technicalDetails && (
                <div>
                  <button
                    type="button"
                    aria-expanded={detailsOpen}
                    onClick={() => setDetailsOpen((v) => !v)}
                    className={`inline-flex items-center gap-1 text-[11.5px] font-bold ${th.muted} hover:opacity-100 cursor-pointer`}
                  >
                    <ChevronDown
                      className="w-3.5 h-3.5 transition-transform"
                      style={{ transform: detailsOpen ? "rotate(180deg)" : "rotate(0deg)" }}
                    />
                    Технические подробности
                  </button>
                  {detailsOpen && (
                    <pre
                      className={`mt-1.5 p-2 rounded-md border ${th.border} ${th.cardBg} text-[10.5px] font-mono ${th.muted} whitespace-pre-wrap break-all max-h-28 overflow-y-auto overlay-scroll select-text`}
                    >
                      {updaterState.technicalDetails}
                    </pre>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => void checkForUpdates({ silent: false })}
                className={`w-full py-2 px-3 rounded-lg text-[13px] font-extrabold transition flex items-center justify-center gap-1.5 cursor-pointer ${th.accent}`}
              >
                <RefreshCw className="w-3.5 h-3.5" /> Повторить
              </button>
            </div>
          )}

          {/* State F: No Published Releases (Neutral, NOT red error) */}
          {updaterState.status === "no_releases" && (
            <div className={`p-4 rounded-lg ${th.insetBg} border ${th.border} space-y-3`}>
              <div className="flex items-start gap-3">
                <Package className={`w-5 h-5 shrink-0 mt-0.5 ${th.muted}`} />
                <div className="min-w-0 space-y-1">
                  <div className={`text-[14px] font-extrabold ${th.text}`}>
                    Опубликованных релизов пока нет
                  </div>
                  <p className={`text-[12.5px] ${th.muted} leading-snug m-0`}>
                    {updaterState.message}
                  </p>
                  <div className={`text-[11.5px] font-mono ${th.muted} pt-0.5`}>
                    Текущая версия: {updaterState.currentVersion} · проверено {formatCheckedAtRu(updaterState.checkedAt)}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void checkForUpdates({ silent: false })}
                className={`w-full py-2 px-3 rounded-lg text-[12.5px] font-bold border ${th.borderStrong} ${th.cardBg} ${th.text} hover:border-[var(--d-accent)] transition flex items-center justify-center gap-2 cursor-pointer`}
              >
                <RefreshCw className="w-3.5 h-3.5" /> Проверить снова
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
