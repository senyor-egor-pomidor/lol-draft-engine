<div align="right">
  <a href="README.md">Русский</a> · <strong>English</strong>
</div>

<p align="center">
  <img src="showcase/2.1/01-hero.en.png" alt="LoL Draft Engine 2.1 — Desktop Workspace and Map Mirror" width="100%" />
</p>

# LoL Draft Engine 2.1

**A Windows desktop workspace for League of Legends Clash captains and multi-monitor players: 20-turn manual draft HQ, explainable composition heuristics, opt-in HTTPS Mobile Companion, and an experimental native Map Mirror module.**

| Field | Status |
|---|---|
| **Version** | `2.1.0-rc.1` (release candidate · polish branch) |
| **Platform** | Windows 11 x64 (Direct3D 11 + Microsoft Edge WebView2 Runtime) |
| **Stack** | Tauri 2 · Rust · React 18 · TypeScript · Tailwind CSS 4 · WGC / D3D11 / DXGI |
| **Map Mirror Status** | **Experimental feature** · formal inquiries submitted to Riot Games & Valve; responses pending |

[Core Features](#core-features) · [What's New in 2.1](#whats-new-in-21) · [Map Mirror](#map-mirror-experimental-feature) · [Interface Gallery](#interface-gallery) · [6 Themes](#six-unified-themes) · [Architecture](#application-architecture) · [Performance](#performance) · [Installation](#installation--first-launch) · [Developers](#developer-guide)

---

## Core Features

LoL Draft Engine 2.1 preserves and builds directly on the **2.0** desktop release:

- **20-Turn Manual Clash Draft HQ** — tournament pick/ban timeline, instant champion search and role/pool filters, undo, turn correction, revision validation, and automatic local persistence across restarts.
- **Explainable Recommendations with Clear Provenance** — confirmed state, local composition heuristics, and unavailable patch/matchup statistics are explicitly separated and labeled; recommendations assist team discussion rather than predicting match outcomes.
- **Live LCU Observer, Clash Scouting, Training & Champion Pool** — read-only League Client (LCU) state observation, Clash opponent scouting and ban planning, decision training scenarios, and personal champion pool management.
- **Opt-in Read-Only Mobile Companion (HTTPS)** — separate local HTTPS viewer for teammates: explicit Desktop approval, single-use invite link (2 min TTL), 30-minute viewer session, instant revocation, and strict allow-list of manual draft fields only.
- **Six Unified Themes** — three dark and three light palettes powered by shared semantic tokens in `src/design/draft-tokens.json` (**Obsidian** is the default base theme).
- **Native Map Mirror *(experimental)*** — duplicates a selected screen region from one monitor onto another monitor using a dedicated Rust GPU pipeline on Windows 11.

---

## What's New in 2.1

- **Native Map Mirror Workspace** — new **`Карта` (Map)** entry in the primary navigation with five focused screens (*Displays*, *Profiles*, *Calibration*, *Output*, *Session*) that stay mounted without disrupting active Draft or Live workflows.
- **Dynamic Multi-Monitor Topology** — renders actual Windows display layouts without hardcoded positions: supports 1–4+ monitors, negative virtual desktop coordinates, landscape/portrait orientations, and mixed DPI scaling (100%–200%).
- **Isolated Rust GPU Pipeline** — captures the chosen monitor via Windows Graphics Capture (`CreateForMonitor`), crops and scales on the GPU with Direct3D 11 (`CopySubresourceRegion` + `scale.hlsl`), and presents via non-blocking DXGI Flip-Discard (`Present(0)`) into a borderless window (`SW_SHOWNOACTIVATE`, `WDA_EXCLUDEFROMCAPTURE`).
- **`Top Center` Hero Preset & Persistent Profiles** — positions the output frame horizontally centered at the top edge of the target monitor (designed for placing the mirrored region directly underneath an upper ultrawide monitor), with built-in *League of Legends*, *Dota 2*, and *Custom* presets plus user profiles stored in `%APPDATA%`.
- **Honest Native Telemetry** — displays measured FPS, CPU usage, Working Set RAM, dropped frames, CPU processing time, and frame age only when supplied by the native Rust backend; browser demo mode is strictly isolated behind explicit `?demo=1`.
- **Native Signed Updater (Tauri 2)** — built-in updates via `tauri-plugin-updater` and GitHub Releases with zero manual `user/repo` setup: non-blocking startup check + 6-hour periodic check, **Stable** (default) and **Beta** (opt-in) channels, mandatory Minisign cryptographic signature verification, explicit user consent, download progress and cancellation, graceful Map Mirror shutdown, and active-draft warning before restart.
- **Redesigned Updates Modal & Release Automation** — six clean user-facing states (up to date, update available, downloading, ready to install, human-readable error with collapsible details, neutral no-releases state), subtle header badge, full six-theme consistency, and a signed Windows x64 GitHub Actions release workflow.

---

## Map Mirror *(Experimental Feature)*

> **Status & Compliance Disclosure:** Formal inquiries have been sent to **Riot Games Developer Relations** and the **Valve Dota 2 Team**, and responses are currently pending. Accordingly, Map Mirror is marked as an **experimental feature**. This project **does not claim official endorsement from Riot Games or Valve**, **does not guarantee safety or compatibility with Vanguard or VAC**, and **does not market Map Mirror as a competitive advantage**. The module operates strictly via standard Windows desktop capture APIs and remains completely independent of game processes (no DLL injection, no game memory reads, no global keyboard hooks).

<p align="center">
  <img src="showcase/2.1/map-mirror-demo.gif" alt="Map Mirror workflow walkthrough: Display selection, profiles, calibration, Top Center output, and active session" width="760" />
</p>

Workflow overview:
1. **Displays** — click any monitor on the proportional virtual desktop map to assign `Source` and `Output`, with automatic conflict detection (`Source !== Output`).
2. **Profiles** — choose a built-in template (*League of Legends*, *Dota 2*, *Custom*) or create, rename, duplicate, save, and delete custom profiles.
3. **Calibration** — pick a region natively on the source screen or fine-tune exact pixel bounds (`X, Y, W, H`) via drag handles or keyboard arrows (`±1 px`, `Shift ±16 px`).
4. **Output** — drag the output window visually on the target monitor preview, apply **Top Center** or other presets, configure scale, target FPS (`60 FPS` recommended), and background (`Black` or `Theme surface`).
5. **Active Session** — start, pause, resume, stop (or press `Escape` while the output window is focused), recalibrate, and inspect real native telemetry.

---

## Interface Gallery

<table>
  <tr>
    <td width="50%">
      <img src="showcase/2.1/02-draft-workspace.png" alt="Clash Draft Workspace 2.0/2.1" width="100%" /><br />
      <sub><strong>Draft HQ (2.0 + 2.1):</strong> 20-turn Clash workspace with team comparison, explainable heuristics, and the integrated Map Mirror tab.</sub>
    </td>
    <td width="50%">
      <img src="showcase/2.1/03-map-mirror-overview.png" alt="Map Mirror Wide Desktop Overview" width="100%" /><br />
      <sub><strong>Map Mirror Overview:</strong> two-column desktop layout displaying a 4-monitor topology with negative coordinates and mixed DPI.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="showcase/2.1/04-display-selection.png" alt="Display Selection and Signal Flow" width="100%" /><br />
      <sub><strong>Screen 1 · Displays:</strong> interactive monitor assignment, <code>SRC→OUT</code> signal path, and display inspector.</sub>
    </td>
    <td width="50%">
      <img src="showcase/2.1/05-calibration.png" alt="Capture Region Calibration" width="100%" /><br />
      <sub><strong>Screen 3 · Calibration:</strong> dimmed outer mask, corner resize handles, 1/16 px keyboard nudging, aspect lock, and cropped preview.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="showcase/2.1/06-output-settings.png" alt="Output Placement and Top Center Preset" width="100%" /><br />
      <sub><strong>Screen 4 · Output:</strong> draggable target monitor preview, dynamic upper-monitor spatial indicator, <code>Top Center</code> hero preset, and 60 FPS target.</sub>
    </td>
    <td width="50%">
      <img src="showcase/2.1/07-active-session.png" alt="Active Session Cockpit" width="100%" /><br />
      <sub><strong>Screen 5 · Active Session:</strong> compact transport cockpit (pause, stop, recalibrate) with honest telemetry reporting.</sub>
    </td>
  </tr>
</table>

<details>
  <summary><strong>Native Windows 11 RC1 WebView2 Captures &amp; Mobile Companion 2.0</strong></summary>
  <br />
  <p>
    <img src="showcase/rc1/01-displays.png" alt="Native WebView2 — 3 Physical Monitors" width="32%" />
    <img src="showcase/rc1/03-output.png" alt="Native WebView2 — Output Screen" width="32%" />
    <img src="showcase/rc1/04-running.png" alt="Native WebView2 — Running Session at 61 FPS" width="32%" />
  </p>
  <p>
    <img src="showcase/mobile-companion-2.0.png" alt="Read-Only Mobile Companion" width="32%" />
  </p>
  <sub>Left to right: real Windows 11 WebView2 client captures across 3 physical monitors (RC1) and the read-only HTTPS Mobile Companion.</sub>
</details>

---

## Six Unified Themes

Every screen across Draft HQ, legacy tabs, Mobile Companion, and Map Mirror shares semantic variables from [src/design/draft-tokens.json](src/design/draft-tokens.json) and [figma-variables.json](figma-variables.json) ([Figma Design File](https://www.figma.com/design/UahcRMEWpfgtwxdczxuZdS/work?node-id=1015-1308)).

<p align="center">
  <img src="showcase/2.1/08-theme-showcase.png" alt="All Six Themes of LoL Draft Engine 2.1" width="100%" />
</p>

| Theme | Mode | Background (`bg`) | Surface (`surface`) | Accent (`accent`) | Notes |
|---|---|---|---|---|---|
| **Obsidian** (`obsidian`) | Dark | `#101318` | `#191e25` | `#f0cb8b` | Default base palette |
| **Pine** (`pine`) | Dark | `#0e1816` | `#162621` | `#e7c787` | Deep evergreen surface |
| **Zaun** (`zaun`) | Dark | `#0d161c` | `#14252c` | `#78efca` | High-contrast mint accent |
| **Japan** (`japan`) | Light | `#f5eee4` | `#fffcf8` | `#a51e37` | Warm paper light palette |
| **Sakura** (`sakura`) | Light | `#f9edf1` | `#fffafc` | `#98134a` | Soft rose light palette |
| **Demacia** (`demacia`) | Light | `#edf2fa` | `#fbfdff` | `#204683` | Cool slate-blue light palette |

---

## Application Architecture

<p align="center">
  <img src="showcase/2.1/09-architecture.svg" alt="LoL Draft Engine 2.1 Architecture Diagram" width="100%" />
</p>

- **Strict Module Isolation:** `src-tauri/src/map_mirror/` has zero dependency on `lcu.rs`, `opgg.rs`, `updater.rs`, draft state, or `companion/`.
- **Zero Frame Pixels Over WebView IPC:** the entire frame path (`WGC CreateForMonitor` → `D3D11 CopySubresourceRegion` → `scale.hlsl` → `DXGI Present(0)`) stays on the GPU inside a single Rust worker thread; only lightweight revisioned status events (`map-mirror-status`) cross IPC.
- **Race-Safe Lifecycle:** `start`, `select`, `pause`, and `stop` commands are serialized; stale events with lower `revision` are discarded; app exit cleanly joins the worker thread and releases all Win32/D3D11/WGC resources.

Further technical details: [MAP_MIRROR_ARCHITECTURE.md](MAP_MIRROR_ARCHITECTURE.md) · [MAP_MIRROR_CONTRACT.md](MAP_MIRROR_CONTRACT.md).

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Desktop Shell & Native Backend** | Tauri 2 (`tauri-plugin-updater`, `tauri-plugin-process`), Rust (edition 2021), Tokio, Serde, Semver, Reqwest (`rustls-tls`) |
| **Windows Capture & GPU Pipeline** | `windows` crate `0.62.2` — Windows Graphics Capture (WGC), Direct3D 11, DXGI Flip-Discard, HLSL (`scale.hlsl`), Per-Monitor DPI v2 |
| **Frontend & Design System** | React 18, TypeScript 5.6, Vite 6.4.6, Tailwind CSS 4, Lucide React, CSS custom properties (`draft-tokens.json`) |
| **Mobile Companion** | Standalone Node.js HTTPS service (`companion/server.mjs`) with one-time pairing and session expiry |
| **Verification & CI** | `node --test` (27 tests: draft, regressions, companion, Map Mirror, updater), `cargo test` (12 unit/integration tests + 2 hardware-gated tests), Headless Chromium Visual QA, GitHub Actions Release Workflow |

---

## Performance

<p align="center">
  <img src="showcase/2.1/10-performance.png" alt="Verified Native Map Mirror Performance Benchmarks" width="100%" />
</p>

Verified native measurements of the production `gpu::run` pipeline (WGC + D3D11 + DXGI) for the **recommended 60 FPS mode** ([full benchmark log & methodology](MAP_MIRROR_PERFORMANCE.md)):

| Metric (60 FPS Target) | Measured Result | Scope / Notes |
|---|---:|---|
| **Measured Average FPS** | **60.01 FPS** | Present intervals: p50 `16.42 ms`, p95 `22.91 ms`, p99 `26.19 ms`, max `31.36 ms` |
| **Rust Process CPU Usage** | **0.56%** | Measured via `GetProcessTimes` (Rust process only, excluding WebView2) |
| **Working Set RAM** | **61.62 MiB** | Steady `61.62–62.63 MiB` across all 6 tested presets |
| **CPU Frame Processing Time** | **0.198 ms** | CPU time from frame acquire parameters through `Present(0)` return |

### Test Hardware, Methodology & Limitations

- **Hardware:** Windows 11 build 26300, NVIDIA GeForce RTX 5060 (driver `621.14`, `8151 MiB` VRAM), extended multi-monitor desktop, `96 DPI`.
- **Methodology:** optimized Rust test binary running the production `gpu::run` pipeline; source `1920×1080 @ 240 Hz` → target `1920×1080 @ 180 Hz` (plus 20 short target-switch cycles with `2560×1440 @ 200 Hz`), crop `320×320` at `(20, 20)` → `384×384 Top Center`. Total run duration: **635.86 s** across six 102-second modes (`30 / 60 / 90 / 120 / 144 / Auto`).
- **Image Generator:** local synthetic GDI window animating a white bar at a `6 ms` cadence (no live games running), recorded on an active workstation with background tasks and without React/WebView2.
- **Explicit Limitations:**
  - `0.198 ms` measures **CPU processing time until `Present(0)` returns**, **not total physical panel-to-panel display latency**.
  - These numbers **do not promise zero impact on live game FPS**.
  - Targets `≥ 90 FPS` did not sustain nominal rates in this run (`87.79`, `113.26`, `127.24 FPS`); `Auto` averaged `55.61 FPS`. **60 FPS** is the recommended starting mode.

---

## Installation & First Launch

> Requires Windows 11 x64 with a Direct3D 11 GPU driver and **Microsoft Edge WebView2 Runtime**.

1. Close any running instance of the app. If upgrading from `1.0.0`, back up your WebView2 profile folder (`%LOCALAPPDATA%\com.loldraftengine.app`).
2. Download a release package from [GitHub Releases](https://github.com/senyor-egor-pomidor/lol-draft-engine/releases):
   - use the portable **ZIP** to evaluate without replacing an existing installation;
   - or run the **NSIS EXE** / **MSI** installer.
3. Verify the **SHA-256** checksum against `SHA256SUMS.txt`:
   ```powershell
   Get-FileHash -Algorithm SHA256 .\<downloaded-file>
   ```
   *(Installers are not Authenticode-signed; in-app updates verify update packages using Tauri's Minisign cryptographic signatures via `.sig` and `latest.json`.)*
4. Launch `lol-draft-engine.exe` or open **LoL Draft Engine** from the Start menu.

### Automatic Updates

- The app checks the official repository **`senyor-egor-pomidor/lol-draft-engine`** silently in the background after startup and every 6 hours without blocking launch or popping up intrusive dialogs.
- No manual repository path, URL, or token entry is required. When an eligible version is available, a subtle indicator dot appears on the header update button; downloading and installing always require explicit user confirmation.
- Two channels are supported: **Stable** (default — stable releases only) and **Beta** (opt-in — RC and prerelease builds). Accidental downgrades are blocked.
- Before installing, any active Map Mirror session is shut down cleanly, an active draft triggers an explicit warning, and user settings plus Map Mirror profiles in `%APPDATA%` are preserved.

Updater documentation: [UPDATER_ARCHITECTURE.md](UPDATER_ARCHITECTURE.md) · [UPDATER_SETUP.md](UPDATER_SETUP.md) · [RELEASE_WORKFLOW.md](RELEASE_WORKFLOW.md) · [UPDATER_TESTS.md](UPDATER_TESTS.md).

---

## Setting Up Map Mirror

Full Russian setup guide: [MAP_MIRROR_SETUP_RU.md](MAP_MIRROR_SETUP_RU.md).

Quick start:
1. Set Windows Display Settings to **Extend these displays** and arrange your monitors to match your desk.
2. Open **Карта (Map) → Профили (Profiles)** and select a starting preset (*League of Legends*, *Dota 2*, or *Custom*).
3. Under **Экраны (Displays)**, assign one monitor as **Source** and a separate monitor as **Output**.
4. Under **Захват (Calibration)**, click **Выделить на экране** to draw the capture rectangle natively (or enter exact pixel coordinates `X, Y, W, H`) and confirm.
5. Under **Вывод (Output)**, select **Top Center**, choose your scale and **60 FPS**, click **Превью на мониторе**, and save your profile.
6. Stop at any time with **Стоп** or by pressing **Escape** while the output window is focused.

---

## Developer Guide

### Prerequisites
- Windows 11 x64
- Node.js 20+ (verified on Node 26.13.1 / npm 11.20.0)
- Rust (`x86_64-pc-windows-msvc`) + Visual Studio Build Tools
- Microsoft Edge WebView2 Runtime

### Local Development & Verification

```powershell
# Install frontend dependencies
npm.cmd ci

# Browser demo (Map Mirror mock adapter is strictly opt-in via ?demo=1)
npm.cmd run dev
# Open http://localhost:1420/?demo=1

# Native Tauri 2 desktop development
npm.cmd run tauri -- dev

# Production build & full verification suite
npm.cmd run build
node --test tests/*.test.mjs
cargo check --locked --offline --manifest-path src-tauri/Cargo.toml
cargo test --locked --offline --manifest-path src-tauri/Cargo.toml
git diff --check
```

### Opt-in HTTPS Mobile Companion

Build the frontend (`npm.cmd run build`), provide a trusted local TLS certificate stored outside Git, and start the companion server:

```powershell
$env:DRAFT_MOBILE_ORIGIN = 'https://draft.example.test:17443'
$env:DRAFT_MOBILE_BIND = '192.0.2.10'
$env:DRAFT_TLS_CERT = '/path/to/fullchain.pem'
$env:DRAFT_TLS_KEY = '/path/to/private-key.pem'
node companion/server.mjs
```

Open the private loopback Desktop URL printed by the server, open **Companion** inside Draft HQ, and issue a single-use phone link (expires in 2 minutes; viewer session lasts 30 minutes; revocable at any time). Only manual draft phase, turn, revision, picks, and bans are transmitted.

---

## Limitations

- **Riot Games & Valve Policy Status:** official inquiries to Riot Games Developer Relations and Valve Dota 2 Team are pending. Map Mirror is **experimental**, has not been tested in live matches, and carries **no guarantee regarding Vanguard or VAC**.
- **Full-Monitor WGC Surface:** Windows Graphics Capture delivers the full selected monitor surface to the application before GPU-side cropping. Keep sensitive windows outside your capture region. Protected (DRM/HDCP) windows may render black; no bypass is implemented.
- **Background & HDR:** native DXGI output supports opaque black and theme-surface backgrounds (transparency/blur are not implemented in DXGI). Output format is SDR BGRA8; HDR tone mapping is not calibrated.
- **Hardware Coverage:** RC1 was validated on a 3-display physical rig; physical 4-display setups with an upper `3440×1440` panel, live Windows DPI changes, cable hot-plug, sleep/wake recovery, and multi-hour soak runs remain for field acceptance ([see known issues](MAP_MIRROR_KNOWN_ISSUES.md)).
- **Draft Analytics:** heuristics support team discussion and do not predict match outcomes. Mobile Companion is single-viewer, read-only, and in-memory.

---

## Roadmap

- **2.0.0** *(completed)* — 20-turn Clash Draft HQ, local draft recovery, transparent heuristics, 6 tokenized themes, read-only HTTPS Mobile Companion, Vite GHSA-p4f5-76q4-ffq7 fix.
- **2.1.0-rc.1** *(current)* — experimental native Map Mirror (WGC + D3D11 + DXGI), 5-screen UI, `Top Center` preset, AppData profile persistence, honest native telemetry, UI polish, and GitHub showcase.
- **Next** — responses from Riot Games & Valve, physical 4-monitor + mixed-DPI field acceptance, sleep/hot-plug soak validation, and moderated Clash captain sessions.

Project documentation: [ROADMAP.md](ROADMAP.md) · [CHANGELOG.md](CHANGELOG.md) · [RELEASE_2.1_RC1.md](RELEASE_2.1_RC1.md) · [UPDATER_ARCHITECTURE.md](UPDATER_ARCHITECTURE.md) · [UPDATER_SETUP.md](UPDATER_SETUP.md) · [RELEASE_WORKFLOW.md](RELEASE_WORKFLOW.md) · [UPDATER_TESTS.md](UPDATER_TESTS.md) · [MAP_MIRROR_NATIVE_QA.md](MAP_MIRROR_NATIVE_QA.md) · [MAP_MIRROR_INTEGRATION_AUDIT.md](MAP_MIRROR_INTEGRATION_AUDIT.md) · [AUDIT.md](AUDIT.md).

---

## Author & License

- **Repository:** [senyor-egor-pomidor/lol-draft-engine](https://github.com/senyor-egor-pomidor/lol-draft-engine)
- **License:** No standalone license file is currently published in the repository; existing repository rights and licensing remain unchanged.
- *LoL Draft Engine is an independent community project and is not affiliated with or endorsed by Riot Games or Valve Corporation. League of Legends and Dota 2 are trademarks of their respective owners.*
