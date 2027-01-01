import { NativeMapMirrorAdapter, parseEditor } from "./native";
import { mapMirror, normalizeCrop, pixelCrop } from "../../mapMirror";
import { createBuiltInProfiles } from "./profiles";
import { isTauri } from "@tauri-apps/api/core";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Crosshair,
  FlaskConical,
  Info,
  Layers,
  Monitor,
  Move,
  Pause,
  Play,
  Square,
} from "lucide-react";
import { useAppContext } from "../../context/AppContext";
import { createMapMirrorAdapter, IDLE_SESSION } from "./adapter";
import {
  clampCaptureRegion,
  clampOutputPlacement,
  computeOutputPreset,
  validateDisplayAssignment,
} from "./geometry";
import {
  ACTIVE_PROFILE_KEY,
  createUserProfile,
  deleteUserProfile,
  duplicateUserProfile,
  hasUnsavedProfileChanges,
  loadProfiles,
  persistProfiles,
  renameUserProfile,
  resetBuiltInProfile,
  saveProfileChanges,
} from "./profiles";
import {
  CaptureRegion,
  DisplayId,
  DisplayInfo,
  MapMirrorAdapter,
  MapMirrorScreenId,
  MirrorProfile,
  MirrorSessionState,
  MockScenarioId,
  OutputPlacement,
} from "./types";
import { DisplaysScreen } from "./DisplaysScreen";
import { ProfilesScreen } from "./ProfilesScreen";
import { CalibrationScreen } from "./CalibrationScreen";
import { OutputScreen } from "./OutputScreen";
import { ActiveSessionScreen } from "./ActiveSessionScreen";
import "./mapMirror.css";

interface MapMirrorWorkspaceProps {
  active: boolean;
  adapter?: MapMirrorAdapter;
}

const SCREENS: { id: MapMirrorScreenId; label: string; icon: typeof Monitor }[] = [
  { id: "displays", label: "Экраны", icon: Monitor },
  { id: "profiles", label: "Профили", icon: Layers },
  { id: "calibration", label: "Захват", icon: Crosshair },
  { id: "output", label: "Вывод", icon: Move },
  { id: "session", label: "Сессия", icon: Activity },
];

const MOCK_SCENARIO_LABELS: { id: MockScenarioId; label: string }[] = [
  { id: "quad", label: "4 монитора (34\" + 27\" + 2 боковых)" },
  { id: "triple", label: "3 монитора (отриц. коорд.)" },
  { id: "dual", label: "2 монитора" },
  { id: "single", label: "1 монитор" },
  { id: "quad-issue", label: "4 монитора (недоступен / отключён)" },
  { id: "empty", label: "Нет мониторов (пусто)" },
  { id: "error", label: "Ошибка API захвата" },
];

function parseInitialParams() {
  if (typeof window === "undefined" || isTauri() || new URLSearchParams(location.search).get("demo") !== "1") {
    return {
      screen: "displays" as MapMirrorScreenId,
      scenario: "quad" as MockScenarioId,
      sessionAction: null as string | null,
      conflictDemo: false,
    };
  }
  const params = new URLSearchParams(window.location.search);
  const rawScreen = params.get("screen");
  const validScreens: MapMirrorScreenId[] = ["displays", "profiles", "calibration", "output", "session"];
  const screen: MapMirrorScreenId = validScreens.includes(rawScreen as MapMirrorScreenId)
    ? (rawScreen as MapMirrorScreenId)
    : "displays";

  const rawScenario = params.get("scenario");
  const validScenarios: MockScenarioId[] = ["quad", "triple", "dual", "single", "quad-issue", "empty", "error"];
  const scenario: MockScenarioId = validScenarios.includes(rawScenario as MockScenarioId)
    ? (rawScenario as MockScenarioId)
    : "quad";

  return {
    screen,
    scenario,
    sessionAction: params.get("session"),
    conflictDemo: params.get("conflict") === "1",
  };
}

export function MapMirrorWorkspace({ active, adapter: injectedAdapter }: MapMirrorWorkspaceProps) {
  const { setMirrorSessionStatus } = useAppContext();
  const initialParams = useMemo(parseInitialParams, []);

  const adapterRef = useRef<MapMirrorAdapter | null>(null);
  if (!adapterRef.current) {
    adapterRef.current = injectedAdapter ?? (!isTauri() && new URLSearchParams(location.search).get("demo") === "1"
      ? createMapMirrorAdapter(initialParams.scenario) : new NativeMapMirrorAdapter());
  }
  const adapter = adapterRef.current;

  const native = adapter instanceof NativeMapMirrorAdapter ? adapter : null;
  const [notice, setNotice] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(!native);
  const [persistError, setPersistError] = useState<string | null>(null);
  const [screen, setScreen] = useState<MapMirrorScreenId>(initialParams.screen);
  const [mockScenario, setMockScenario] = useState<MockScenarioId>(initialParams.scenario);
  const [displays, setDisplays] = useState<DisplayInfo[]>([]);
  const [loadingDisplays, setLoadingDisplays] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [profiles, setProfiles] = useState<MirrorProfile[]>(() => native ? createBuiltInProfiles(null,null) : loadProfiles(localStorage));
  const [activeProfileId, setActiveProfileId] = useState<string>(() => {
    if (native) return 'builtin-lol';
    try {
      const saved = localStorage.getItem(ACTIVE_PROFILE_KEY);
      if (saved) return saved;
    } catch {
      /* ignore */
    }
    return "builtin-lol";
  });

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) ?? profiles[0],
    [profiles, activeProfileId],
  );

  // Working configuration (detached from saved profile until user clicks Save)
  const [sourceDisplayId, setSourceDisplayId] = useState<DisplayId | null>(
    activeProfile.sourceDisplayId,
  );
  const [outputDisplayId, setOutputDisplayId] = useState<DisplayId | null>(
    initialParams.conflictDemo ? activeProfile.sourceDisplayId : activeProfile.outputDisplayId,
  );
  const [selectedDisplayId, setSelectedDisplayId] = useState<DisplayId | null>(
    activeProfile.sourceDisplayId,
  );
  const [captureRegion, setCaptureRegion] = useState<CaptureRegion>(activeProfile.captureRegion);
  const [aspectLocked, setAspectLocked] = useState<boolean>(activeProfile.aspectLocked);
  const [output, setOutput] = useState<OutputPlacement>(activeProfile.output);

  const [session, setSession] = useState<MirrorSessionState>(IDLE_SESSION);
  const [nativePreviewUrl, setNativePreviewUrl] = useState<string | null>(null);

  // Propagate live status to Header tab badge
  useEffect(() => {
    setMirrorSessionStatus(session.status);
  }, [session.status, setMirrorSessionStatus]);

  const syncDisplaysIntoWorkingState = useCallback(
    (list: DisplayInfo[], forceConflict = false) => {
      setDisplays(prev => JSON.stringify(prev) === JSON.stringify(list) ? prev : list);
      if (list.length === 0) {
        setSelectedDisplayId(null);
        return;
      }
      const available = list.filter((d) => d.status === "available");
      setSelectedDisplayId((prev) => (prev && list.some((d) => d.id === prev) ? prev : list[0].id));

      if (native) return;
      setSourceDisplayId((prev) => {
        if (prev && list.some((d) => d.id === prev)) return prev;
        return available[0]?.id ?? list[0].id;
      });

      setOutputDisplayId((prev) => {
        if (forceConflict) {
          return available[0]?.id ?? list[0].id;
        }
        if (prev && list.some((d) => d.id === prev)) return prev;
        if (available.length >= 2) return available[1].id;
        return available[0]?.id ?? list[0].id;
      });
    },
    [native],
  );

  const displayRead = useRef(0);
  const refreshDisplays = useCallback(async (quiet = false) => {
    const read = ++displayRead.current;
    if (!quiet) setLoadingDisplays(true);
    setLoadError(null);
    try {
      const list = await adapter.listDisplays();
      if (read !== displayRead.current) return;
      syncDisplaysIntoWorkingState(list, initialParams.conflictDemo);
    } catch (err) {
      if (read !== displayRead.current) return;
      setDisplays([]);
      setLoadError(err instanceof Error ? err.message : String(err));
    } finally {
      if (read === displayRead.current) setLoadingDisplays(false);
    }
  }, [adapter, syncDisplaysIntoWorkingState, initialParams.conflictDemo]);

  // Initial load & event subscription
  useEffect(() => {
    let mounted = true;
    if (!native) {
      void refreshDisplays();
      void adapter.getSession().then(s => { if (mounted) setSession(s); });
    }
    if (native && !isTauri()) {
      setLoadingDisplays(false);
      setLoadError("Откройте приложение Windows. В браузере доступен только явный деморежим ?demo=1.");
      return;
    }
    const unsub = adapter.subscribe((event) => {
      if (!mounted) return;
      if (event.type === "error") setNotice(event.error.message);
      if (event.type === "displays_changed") {
        syncDisplaysIntoWorkingState(event.displays);
      } else if (event.type === "session_changed") {
        setSession(event.session);
      }
    });
    return () => {
      mounted = false;
      unsub();
    };
  }, [adapter, refreshDisplays, syncDisplaysIntoWorkingState]);

  useEffect(() => {
    if (!native || !active || !isTauri()) return;
    void refreshDisplays();
    const timer = window.setInterval(() => void refreshDisplays(true), 3000);
    return () => { ++displayRead.current; clearInterval(timer); };
  }, [native, active, refreshDisplays]);

  const normalized = useRef<CaptureRegion | undefined>(undefined);
  const sourceDisplay = useMemo(
    () => displays.find((d) => d.id === sourceDisplayId) ?? null,
    [displays, sourceDisplayId],
  );
  const outputDisplay = useMemo(
    () => displays.find((d) => d.id === outputDisplayId) ?? null,
    [displays, outputDisplayId],
  );

  // Keep captureRegion & output clamped when display dimensions change
  useEffect(() => {
    if (sourceDisplay) {
      setCaptureRegion(prev => clampCaptureRegion(normalized.current
        ? pixelCrop(normalized.current, sourceDisplay.bounds, aspectLocked) : prev, sourceDisplay));
    }
  }, [sourceDisplay]);

  useEffect(() => {
    if (outputDisplay) {
      setOutput((prev) =>
        prev.preset !== "custom"
          ? computeOutputPreset(prev.preset, outputDisplay, captureRegion, prev)
          : clampOutputPlacement(prev, outputDisplay, captureRegion),
      );
    }
  }, [outputDisplay, captureRegion]);

  // Request preview frame when source display changes (returns null URL in mock mode)
  useEffect(() => {
    if (native || !sourceDisplay) {
      setNativePreviewUrl(null);
      return;
    }
    let alive = true;
    adapter
      .capturePreviewFrame(sourceDisplay.id, captureRegion)
      .then((res) => {
        if (alive) setNativePreviewUrl(res.imageUrl);
      })
      .catch(() => {
        if (alive) setNativePreviewUrl(null);
      });
    return () => {
      alive = false;
    };
  }, [adapter, sourceDisplay, captureRegion]);

  const validation = useMemo(
    () => validateDisplayAssignment(sourceDisplayId, outputDisplayId, displays),
    [sourceDisplayId, outputDisplayId, displays],
  );

  const hasUnsavedChanges = useMemo(
    () =>
      hasUnsavedProfileChanges(activeProfile, {
        sourceDisplayId,
        outputDisplayId,
        captureRegion,
        aspectLocked,
        output,
      }),
    [activeProfile, sourceDisplayId, outputDisplayId, captureRegion, aspectLocked, output],
  );

  // Optional deterministic QA boot into running/paused session via ?session=running|paused
  const autoSessionAppliedRef = useRef(false);
  useEffect(() => {
    if (
      native || autoSessionAppliedRef.current ||
      loadingDisplays ||
      !validation.valid ||
      !sourceDisplayId ||
      !outputDisplayId ||
      !initialParams.sessionAction
    ) {
      return;
    }
    if (initialParams.sessionAction === "running" || initialParams.sessionAction === "paused") {
      autoSessionAppliedRef.current = true;
      adapter
        .startSession({
          profileId: activeProfile.id,
          profileName: activeProfile.name,
          sourceDisplayId,
          outputDisplayId,
          captureRegion,
          output,
        })
        .then(() => {
          if (initialParams.sessionAction === "paused") {
            return adapter.pauseSession();
          }
          return undefined;
        })
        .catch(() => {});
    }
  }, [
    adapter,
    loadingDisplays,
    validation.valid,
    sourceDisplayId,
    outputDisplayId,
    activeProfile,
    captureRegion,
    output,
    initialParams.sessionAction,
  ]);

  const persistAndSetProfiles = useCallback((next: MirrorProfile[]) => {
    setProfiles(next);
    if (!native) persistProfiles(next, localStorage);
  }, [native]);

  const applyProfileToWorkingState = useCallback(
    (profile: MirrorProfile) => {
      setActiveProfileId(profile.id);
      try {
        if (!native) localStorage.setItem(ACTIVE_PROFILE_KEY, profile.id);
      } catch {
        /* ignore */
      }
      normalized.current = profile.normalized;
      const nextSrc = native ? profile.sourceDisplayId :
        profile.sourceDisplayId && displays.some((d) => d.id === profile.sourceDisplayId)
          ? profile.sourceDisplayId
          : sourceDisplayId;
      const nextOut = native ? profile.outputDisplayId :
        profile.outputDisplayId && displays.some((d) => d.id === profile.outputDisplayId)
          ? profile.outputDisplayId
          : outputDisplayId;
      setSourceDisplayId(nextSrc);
      setOutputDisplayId(nextOut);
      const srcDisp = displays.find((d) => d.id === nextSrc);
      const outDisp = displays.find((d) => d.id === nextOut);
      const nextRegion = srcDisp
        ? clampCaptureRegion(profile.normalized ? pixelCrop(profile.normalized,srcDisp.bounds,profile.aspectLocked) : profile.captureRegion, srcDisp)
        : profile.captureRegion;
      setCaptureRegion(nextRegion);
      setAspectLocked(profile.aspectLocked);
      setOutput(
        outDisp
          ? profile.output.preset !== "custom"
            ? computeOutputPreset(profile.output.preset, outDisp, nextRegion, profile.output)
            : clampOutputPlacement(profile.output, outDisp, nextRegion)
          : profile.output,
      );
    },
    [displays, sourceDisplayId, outputDisplayId],
  );

  const writes = useRef(Promise.resolve());
  const savedEditor = useRef("");
  useEffect(() => {
    if (!native || !isTauri()) return;
    let live = true;
    mapMirror.editor().then(parseEditor).then(editor => {
      if (!live) return;
      savedEditor.current = JSON.stringify(editor);
      setProfiles(editor.profiles);
      applyProfileToWorkingState(editor.profiles.find(p => p.id === editor.active)!);
      setLoaded(true);
    }).catch(e => { if (live) setPersistError(String(e)); });
    return () => { live = false; };
  }, [native]);

  useEffect(() => {
    if (!native || !loaded) return;
    const value = { profiles, active: activeProfileId };
    const key = JSON.stringify(value);
    if (savedEditor.current === key) return;
    savedEditor.current = key;
    writes.current = writes.current.then(() => mapMirror.saveEditor(value))
      .then(() => setPersistError(null))
      .catch(e => { savedEditor.current = ""; setPersistError("Не удалось сохранить: " + String(e)); });
  }, [native, loaded, profiles, activeProfileId]);

  const saveCurrent = () => {
    const next = saveProfileChanges(profiles, activeProfile.id, {
      sourceDisplayId, outputDisplayId, captureRegion, aspectLocked, output,
    });
    persistAndSetProfiles(next.map(p => p.id === activeProfile.id
      ? { ...p, normalized: sourceDisplay ? normalizeCrop(captureRegion,sourceDisplay.bounds) : undefined }
      : p));
  };

  const calibrationDraft = useRef<CaptureRegion | null>(null);
  const handleStartSession = useCallback(async () => {
    if (!loaded || !validation.valid || !sourceDisplayId || !outputDisplayId) return;
    setNotice(null);
    const region = native && screen==="calibration" && calibrationDraft.current || captureRegion;
    if (region !== captureRegion && sourceDisplay) {
      normalized.current = normalizeCrop(region,sourceDisplay.bounds);
      setCaptureRegion(region);
    }
    const placement = outputDisplay && region !== captureRegion ?
      (output.preset === "custom" ? clampOutputPlacement(output,outputDisplay,region)
        : computeOutputPreset(output.preset,outputDisplay,region,output)) : output;
    await adapter.startSession({
      square: aspectLocked && region.width === region.height,
      gameTag: activeProfile.gameTag,
      surface: getComputedStyle(document.querySelector(".mm-workspace")!).getPropertyValue("--d-surface").trim(),
      profileId: activeProfile.id,
      profileName: activeProfile.name,
      sourceDisplayId,
      outputDisplayId,
      captureRegion: region,
      output: placement,
    });
  }, [loaded, native, screen, sourceDisplay, outputDisplay, adapter, validation.valid, activeProfile, sourceDisplayId, outputDisplayId, captureRegion, output, aspectLocked]);

  const handleSwapDisplays = () => {
    normalized.current = undefined;
    setSourceDisplayId(outputDisplayId);
    setOutputDisplayId(sourceDisplayId);
  };

  const handleResolveConflict = () => {
    const other = displays.find((d) => d.status === "available" && d.id !== sourceDisplayId);
    if (other) {
      setOutputDisplayId(other.id);
    }
  };

  const handleMockScenarioChange = async (next: MockScenarioId) => {
    setMockScenario(next);
    setLoadError(null);
    if (!adapter.setMockScenario) return;
    try {
      const list = await adapter.setMockScenario(next);
      syncDisplaysIntoWorkingState(list);
    } catch (err) {
      setDisplays([]);
      setLoadError(err instanceof Error ? err.message : String(err));
    }
  };

  const isRunning = session.status === "running";
  const isPaused = session.status === "paused";
  const isActiveSession = isRunning || isPaused || session.status === "starting";

  return (
    <main hidden={!active} className="mm-workspace" aria-label="Раздел Map Mirror">
      <div className="mm-wrap">
        {/* Compact workspace header */}
        <header className="mm-header">
          <div className="mm-header-title">
            <p>
              MAP MIRROR · {adapter.mode === "mock" ? "ДЕМО-РЕЖИМ" : "NATIVE WGC"} · {activeProfile.name}
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              <h1>Зеркало карты</h1>
              <span
                className="mm-badge"
                data-tone="warning"
                title="Экспериментальная функция. Официальные запросы в Riot Games и Valve находятся на рассмотрении."
              >
                Экспериментально
              </span>
            </div>
          </div>

          <div className="mm-header-actions">
            {adapter.mode === "mock" && (
              <label
                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[6px] border text-[11px]"
                style={{
                  background: "var(--d-field)",
                  borderColor: "var(--d-line)",
                  color: "var(--d-muted)",
                }}
                title="Переключение тестовых конфигураций дисплеев (только в mock-режиме)"
              >
                <FlaskConical size={12} />
                <select
                  aria-label="Тестовая конфигурация мониторов"
                  className="bg-transparent border-0 outline-none text-[11.5px] font-semibold cursor-pointer"
                  style={{ color: "var(--d-text)", maxWidth: "156px" }}
                  value={mockScenario}
                  onChange={(e) => handleMockScenarioChange(e.target.value as MockScenarioId)}
                >
                  {MOCK_SCENARIO_LABELS.map((item) => (
                    <option
                      key={item.id}
                      value={item.id}
                      style={{ background: "var(--d-surface)", color: "var(--d-text)" }}
                    >
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {!isActiveSession ? (
              <button
                type="button"
                className="mm-btn mm-btn-primary"
                disabled={!loaded || !validation.valid}
                onClick={async () => {
                  await handleStartSession();
                  setScreen("session");
                }}
              >
                <Play size={13} /> Запустить
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="mm-btn"
                  disabled={session.status === "starting"} onClick={() => (isRunning ? adapter.pauseSession() : adapter.resumeSession())}
                >
                  {isRunning ? <Pause size={13} /> : <Play size={13} />}
                  {session.status === "starting" ? "Ожидание" : isRunning ? "Пауза" : "Продолжить"}
                </button>
                <button
                  type="button"
                  className="mm-btn mm-btn-danger"
                  onClick={() => adapter.stopSession()}
                >
                  <Square size={13} /> Стоп
                </button>
              </>
            )}
          </div>
        </header>

        {/* 5-Screen Sub-Navigation */}
        <nav className="mm-subnav" aria-label="Экраны Map Mirror">
          {SCREENS.map((item) => {
            const Icon = item.icon;
            const current = screen === item.id;
            const dotColor =
              item.id === "displays" && validation.hasConflict
                ? "var(--d-error)"
                : item.id === "profiles" && hasUnsavedChanges
                  ? "var(--d-warning)"
                  : item.id === "session" && isRunning
                    ? "var(--d-success)"
                    : item.id === "session" && isPaused
                      ? "var(--d-warning)"
                      : item.id === "session" && session.status === "error"
                        ? "var(--d-error)"
                        : null;

            return (
              <button
                key={item.id}
                type="button"
                className="mm-subnav-btn"
                aria-current={current ? "page" : undefined}
                onClick={() => { if (screen==="calibration" && native && calibrationDraft.current && sourceDisplay) { normalized.current=normalizeCrop(calibrationDraft.current, sourceDisplay.bounds);setCaptureRegion(calibrationDraft.current); } setScreen(item.id); }}
              >
                <Icon size={13} className="mm-subnav-icon shrink-0" />
                <span className="truncate">{item.label}</span>
                {dotColor && (
                  <span
                    className="mm-subnav-dot"
                    style={{ backgroundColor: dotColor }}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {native && (persistError || notice || (session.error && screen !== "session") || (!isTauri() && screen !== "displays")) && (
          <div
            className="mm-banner"
            role="alert"
            data-tone={persistError || session.error || !isTauri() ? "error" : "warning"}
          >
            <span>{persistError || notice || session.error?.message || loadError}</span>
            {notice && (
              <button type="button" className="mm-btn mm-btn-sm shrink-0" onClick={() => setNotice(null)}>
                Закрыть
              </button>
            )}
          </div>
        )}
        {/* Screen Stage */}
        {screen === "displays" && (
          <DisplaysScreen
            displays={displays}
            loading={loadingDisplays}
            loadError={loadError}
            selectedDisplayId={selectedDisplayId}
            sourceDisplayId={sourceDisplayId}
            outputDisplayId={outputDisplayId}
            validation={validation}
            session={session}
            onSelectDisplay={setSelectedDisplayId}
            onAssignSource={(id) => {
              if (id !== sourceDisplayId) normalized.current = undefined;
              setSourceDisplayId(id);
              setSelectedDisplayId(id);
            }}
            onAssignOutput={(id) => {
              setOutputDisplayId(id);
              setSelectedDisplayId(id);
            }}
            onSwapDisplays={handleSwapDisplays}
            onResolveConflict={handleResolveConflict}
            onRefreshDisplays={() => void refreshDisplays()}
            onNextToCalibration={() => setScreen("calibration")}
          />
        )}

        {screen === "profiles" && (
          <ProfilesScreen
            profiles={profiles}
            activeProfileId={activeProfile.id}
            hasUnsavedChanges={hasUnsavedChanges}
            displays={displays}
            onSelectProfile={(id) => {
              const found = profiles.find((p) => p.id === id);
              if (found) applyProfileToWorkingState(found);
            }}
            onCreateProfile={(name) => {
              const { profiles: next, created } = createUserProfile(profiles, name, {
                sourceDisplayId,
                outputDisplayId,
                captureRegion,
                aspectLocked,
                output,
                gameTag: activeProfile.gameTag,
              });
              if (sourceDisplay) created.normalized = normalizeCrop(captureRegion,sourceDisplay.bounds);
              persistAndSetProfiles(next);
              setActiveProfileId(created.id);
              try {
                if (!native) localStorage.setItem(ACTIVE_PROFILE_KEY, created.id);
              } catch {
                /* ignore */
              }
            }}
            onRenameProfile={(id, nextName) => {
              persistAndSetProfiles(renameUserProfile(profiles, id, nextName));
            }}
            onSaveActiveProfile={saveCurrent}
            onDuplicateProfile={(id) => {
              const { profiles: next, created } = duplicateUserProfile(profiles, id);
              created.normalized=profiles.find(p=>p.id===id)?.normalized;
              persistAndSetProfiles(next);
              applyProfileToWorkingState(created);
            }}
            onDeleteProfile={(id) => {
              const next = deleteUserProfile(profiles, id);
              persistAndSetProfiles(next);
              if (id === activeProfile.id && next[0]) {
                applyProfileToWorkingState(next[0]);
              }
            }}
            onResetBuiltIn={(id) => {
              const next = resetBuiltInProfile(profiles, id, !!native);
              persistAndSetProfiles(next);
              if (id === activeProfile.id) {
                const updated = next.find((p) => p.id === id);
                if (updated) applyProfileToWorkingState(updated);
              }
            }}
          />
        )}

        {screen === "calibration" && (
          <CalibrationScreen
            sourceDisplay={sourceDisplay}
            gameTag={activeProfile.gameTag}
            draftRef={calibrationDraft}
            committedRegion={captureRegion}
            aspectLocked={aspectLocked}
            adapterMode={adapter.mode}
            nativePreviewUrl={nativePreviewUrl}
            picking={session.phase === "selecting"}
            onPick={native ? async () => {
              if (!sourceDisplay) return;
              setNotice(null);
              try {
                const r = await native.select(sourceDisplay.id,aspectLocked);
                if (r.width < 64 || r.height < 64) throw new Error("Выберите область не меньше 64 × 64 px");
                normalized.current = normalizeCrop(r, sourceDisplay.bounds);
                setCaptureRegion(r);
              } catch(e) {setNotice(String(e));}
            } : undefined}
            onToggleAspectLock={setAspectLocked}
            onConfirmRegion={async (nextRegion) => {
              if (sourceDisplay) normalized.current = normalizeCrop(nextRegion,sourceDisplay.bounds);
              setCaptureRegion(nextRegion);
              await adapter.updateCaptureRegion(nextRegion);
              setScreen(!native && isActiveSession ? "session" : "output");
            }}
            onCancelCalibration={() => setScreen(isActiveSession ? "session" : "displays")}
            onGoToDisplays={() => setScreen("displays")}
          />
        )}

        {screen === "output" && (
          <OutputScreen
            native={!!native}
            displays={displays}
            sourceDisplay={sourceDisplay}
            outputDisplay={outputDisplay}
            gameTag={activeProfile.gameTag}
            captureRegion={captureRegion}
            output={output}
            nativePreviewUrl={nativePreviewUrl}
            canApplyNative={loaded && validation.valid && session.status !== "starting"}
            isActiveSession={isActiveSession}
            hasUnsavedChanges={hasUnsavedChanges}
            onApplyNativePreview={() => void handleStartSession()}
            onSaveProfile={saveCurrent}
            onChangeOutput={(nextOutput) => {
              setOutput(nextOutput);
              if (!native && isActiveSession) {
                void adapter.updateOutput(nextOutput);
              }
            }}
            onGoToDisplays={() => setScreen("displays")}
          />
        )}

        {screen === "session" && (
          <ActiveSessionScreen
            session={session}
            adapterMode={adapter.mode}
            activeProfile={isActiveSession && session.profileName ? {...activeProfile,name:session.profileName} : activeProfile}
            hasUnsavedChanges={hasUnsavedChanges}
            sourceDisplay={isActiveSession ? displays.find(d=>d.id===session.sourceDisplayId) ?? null : sourceDisplay}
            outputDisplay={isActiveSession ? displays.find(d=>d.id===session.outputDisplayId) ?? null : outputDisplay}
            captureRegion={isActiveSession && session.captureRegion || captureRegion}
            output={isActiveSession && session.output || output}
            validation={validation}
            nativePreviewUrl={nativePreviewUrl}
            onStart={handleStartSession}
            onPause={() => void adapter.pauseSession()}
            onResume={() => void adapter.resumeSession()}
            onStop={() => void adapter.stopSession()}
            onRecalibrate={() => setScreen("calibration")}
            onGoToDisplays={() => setScreen("displays")}
            onSaveProfile={native ? saveCurrent : undefined}
          />
        )}

        <footer className="mm-experimental-note" aria-label="Статус функции Map Mirror">
          <Info size={13} className="shrink-0 mt-0.5" />
          <span>
            Экспериментальная функция · Стандартный захват экрана Windows (WGC) без взаимодействия с игровыми процессами. Подтверждение Riot Games и Valve ожидается.
          </span>
        </footer>
      </div>
    </main>
  );
}
