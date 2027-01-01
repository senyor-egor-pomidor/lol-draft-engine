# LoL Draft Engine 2.1 · Map Mirror Frontend Handoff (for Rust / Codex Backend)

Техническое руководство по подключению нативного Rust / Tauri 2 backend к готовому frontend-разделу **Map Mirror** без изменения UI-компонентов.

---

## 1. Принцип изоляции

Весь UI-слой (`DisplaysScreen`, `ProfilesScreen`, `CalibrationScreen`, `OutputScreen`, `ActiveSessionScreen`, `MapMirrorWorkspace`) работает строго через один асинхронный интерфейс `MapMirrorAdapter`, объявленный в `src/features/mapMirror/types.ts`.

Точка переключения находится в одном файле — `src/features/mapMirror/adapter.ts`:

```ts
export function createMapMirrorAdapter(initialScenario: MockScenarioId = "quad"): MapMirrorAdapter
```

При готовности `MAP_MIRROR_CONTRACT.md` и Rust-команд достаточно:
1. Реализовать `TauriMapMirrorAdapter implements MapMirrorAdapter` (через `invoke` из `@tauri-apps/api/core` и `listen` из `@tauri-apps/api/event`).
2. Вернуть `TauriMapMirrorAdapter` из `createMapMirrorAdapter()` при наличии среды Tauri (`"__TAURI_INTERNALS__" in window`), сохранив `MockMapMirrorAdapter` для браузерного демо (`/?demo=1`) и автотестов.
3. При `adapter.mode === "native"` UI автоматически:
   - скрывает тестовый переключатель mock-сценариев в шапке;
   - меняет бейдж режима на `NATIVE`;
   - отображает реальный `actualFps` из телеметрии и нативные кадры предпросмотра `imageUrl`.

---

## 2. Контракт `MapMirrorAdapter`

```ts
export interface MapMirrorAdapter {
  readonly mode: "native" | "mock";
  listDisplays(): Promise<DisplayInfo[]>;
  getSession(): Promise<MirrorSessionState>;
  startSession(request: StartMirrorSessionRequest): Promise<MirrorSessionState>;
  pauseSession(): Promise<MirrorSessionState>;
  resumeSession(): Promise<MirrorSessionState>;
  stopSession(): Promise<MirrorSessionState>;
  updateCaptureRegion(region: CaptureRegion): Promise<MirrorSessionState>;
  updateOutput(output: OutputPlacement): Promise<MirrorSessionState>;
  capturePreviewFrame(displayId: DisplayId, region?: CaptureRegion): Promise<PreviewFrameResult>;
  subscribe(listener: (event: MapMirrorEvent) => void): () => void;
}
```

### Рекомендуемые Tauri IPC-команды (маппинг 1-к-1)

| Метод адаптера | Tauri Command | Аргументы | Возврат |
|---|---|---|---|
| `listDisplays()` | `map_mirror_list_displays` | — | `DisplayInfo[]` |
| `getSession()` | `map_mirror_get_session` | — | `MirrorSessionState` |
| `startSession(req)` | `map_mirror_start_session` | `{ request: StartMirrorSessionRequest }` | `MirrorSessionState` |
| `pauseSession()` | `map_mirror_pause_session` | — | `MirrorSessionState` |
| `resumeSession()` | `map_mirror_resume_session` | — | `MirrorSessionState` |
| `stopSession()` | `map_mirror_stop_session` | — | `MirrorSessionState` |
| `updateCaptureRegion(region)` | `map_mirror_update_capture_region` | `{ region: CaptureRegion }` | `MirrorSessionState` |
| `updateOutput(output)` | `map_mirror_update_output` | `{ output: OutputPlacement }` | `MirrorSessionState` |
| `capturePreviewFrame(id, region)` | `map_mirror_capture_preview_frame` | `{ displayId, region? }` | `PreviewFrameResult` |

### Рекомендуемые Tauri Events (push от Rust к UI)

| Событие Tauri | Payload (`MapMirrorEvent`) | Поведение UI |
|---|---|---|
| `map-mirror://displays-changed` | `{ type: "displays_changed", displays: DisplayInfo[] }` | Пересчитывает топологию, валидирует текущую пару `Source / Output` |
| `map-mirror://session-changed` | `{ type: "session_changed", session: MirrorSessionState }` | Обновляет статус, честный FPS и индикатор на вкладке `Карта` |
| `map-mirror://error` | `{ type: "error", error: MirrorError }` | Показывает структурированное сообщение об ошибке |

---

## 3. Координатные инварианты и DPI

1. **Виртуальный рабочий стол (`DisplayInfo.bounds`)**:
   - Ожидаются физические или согласованные виртуальные пиксели Windows (`x`, `y`, `width`, `height`), где `x` и `y` могут быть **отрицательными** (например, верхний монитор `y = -1440`, левый `x = -1080`).
   - `scaleFactor` передаётся коэффициентом (`1.0`, `1.25`, `1.5`, `1.75`, `2.0`). UI форматирует его в проценты (`125%`).
2. **Область захвата (`CaptureRegion`)**:
   - Координаты `x, y, width, height` всегда **локальны относительно левого верхнего угла `sourceDisplay`** (`0 <= x <= sourceW - width`, `0 <= y <= sourceH - height`), целые числа, минимум `64×64 px`.
3. **Область вывода (`OutputPlacement`)**:
   - Координаты `x, y, width, height` всегда **локальны относительно левого верхнего угла `outputDisplay`**.
   - Чтобы вычислить абсолютную позицию нативного окна вывода на Windows, backend складывает:
     - `windowX = outputDisplay.bounds.x + output.x`
     - `windowY = outputDisplay.bounds.y + output.y`
   - Пресет `top-center` передаёт готовые `x = round((outputW - width) / 2)` и `y = topMarginPx` (по умолчанию `0`), а также поле `preset: "top-center"` для возможного автопересчёта на стороне backend при смене разрешения.

---

## 4. Правила честной телеметрии и ошибок

- **Запрещено передавать целевой `targetFps` в поле `telemetry.actualFps`.**
- Если фактический FPS ещё не измерен или недоступен, backend должен возвращать:
  ```json
  {
    "actualFps": null,
    "actualFpsSource": "unavailable",
    "frameDrops": null,
    "latencyMs": null,
    "startedAt": "2027-01-02T00:00:00.000Z"
  }
  ```
- При наличии реального замера FPS из цикла захвата backend возвращает `actualFps: <number>` и `actualFpsSource: "native"`.
- Коды ошибок `MirrorErrorCode`:
  - `DISPLAY_CONFLICT`
  - `SOURCE_UNAVAILABLE`
  - `OUTPUT_UNAVAILABLE`
  - `DISPLAY_DISCONNECTED`
  - `CAPTURE_PERMISSION_DENIED`
  - `INVALID_REGION`
  - `BACKEND_UNAVAILABLE`
  - `SESSION_START_FAILED`

---

## 5. Предпросмотр кадров (`capturePreviewFrame`)

- `MinimapPreviewCanvas` уже поддерживает отображение реального кадра: если `PreviewFrameResult.imageUrl` не `null` (`data:image/png;base64,...` или `blob:` URL — оба разрешены текущей политикой CSP в `src-tauri/tauri.conf.json`: `img-src 'self' blob: data: ...`), компонент автоматически заменяет схематический SVG на реальный скриншот/кадр без правок в UI.
- При смене `sourceDisplay` или подтверждении области захвата `MapMirrorWorkspace` автоматически вызывает `adapter.capturePreviewFrame(displayId, captureRegion)`.

---

## 6. Профили и хранение

- В текущей итерации встроенные (`League of Legends`, `Dota 2`, `Custom`) и пользовательские профили сохраняются в `localStorage` под ключами `lol_draft_map_mirror_profiles_v1` и `lol_draft_map_mirror_active_profile_v1` с валидацией схемы и безопасным восстановлением при повреждённом JSON.
- Если в будущем потребуется хранение профилей на диске через Rust (`AppData`), достаточно заменить `loadProfiles` / `persistProfiles` в `src/features/mapMirror/profiles.ts` на вызовы адаптера.

---

## 7. Справочник URL-параметров для QA и разработки

Для воспроизводимого тестирования в браузерном демо (`npm.cmd run dev`) поддержаны query-параметры:
- `tab=mirror` — открывает раздел Map Mirror сразу при загрузке;
- `screen=displays|profiles|calibration|output|session` — открывает нужный экран;
- `scenario=quad|triple|dual|single|quad-issue|empty|error` — выбирает mock-топологию мониторов;
- `conflict=1` — форсирует конфликт `Source === Output`;
- `session=running|paused` — запускает демонстрационную сессию;
- `theme=obsidian|pine|zaun|japan|sakura|demacia` — применяет выбранную тему.
