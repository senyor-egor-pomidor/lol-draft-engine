export type UpdateChannel = "stable" | "beta";

export const UPDATE_CHANNEL_KEY = "lol_draft_update_channel_v1";
export const UPDATE_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours
export const APP_VERSION_FALLBACK = "2.1.0-rc.1";

export interface UpdaterConfigInfo {
  current_version: string;
  official_repo: string;
  target_platform: string;
  signing_configured: boolean;
  stable_endpoint: string;
  beta_endpoint: string;
}

export type UpdaterCheckKind = "up_to_date" | "update_available" | "no_releases" | "error";

export interface UpdaterCheckResult {
  kind: UpdaterCheckKind;
  channel: UpdateChannel;
  current_version: string;
  available_version: string | null;
  pub_date: string | null;
  notes: string | null;
  size_bytes: number | null;
  can_install: boolean;
  signing_configured: boolean;
  checked_at: string;
  message: string;
  technical_details: string | null;
}

export interface UpdaterProgressEvent {
  phase: "downloading" | "ready" | "cancelled" | "installing" | "error";
  downloaded_bytes: number;
  total_bytes: number | null;
  percent: number | null;
  message: string | null;
}

export interface UpdaterDownloadResult {
  ok: boolean;
  cancelled: boolean;
  version: string | null;
  downloaded_bytes: number;
  message: string;
  technical_details: string | null;
}

export type UpdaterUiState =
  | {
      status: "idle" | "checking";
      channel: UpdateChannel;
      currentVersion: string;
      checkedAt: string | null;
    }
  | {
      status: "up_to_date";
      channel: UpdateChannel;
      currentVersion: string;
      checkedAt: string;
    }
  | {
      status: "update_available";
      channel: UpdateChannel;
      currentVersion: string;
      availableVersion: string;
      pubDate: string | null;
      notes: string | null;
      sizeBytes: number | null;
      canInstall: boolean;
      signingConfigured: boolean;
      checkedAt: string;
    }
  | {
      status: "downloading";
      channel: UpdateChannel;
      currentVersion: string;
      availableVersion: string;
      downloadedBytes: number;
      totalBytes: number | null;
      percent: number | null;
      pubDate: string | null;
      notes: string | null;
      sizeBytes: number | null;
      canInstall: boolean;
      signingConfigured: boolean;
      checkedAt: string;
    }
  | {
      status: "ready_to_install";
      channel: UpdateChannel;
      currentVersion: string;
      availableVersion: string;
      downloadedBytes: number;
      notes: string | null;
      checkedAt: string;
    }
  | {
      status: "installing";
      channel: UpdateChannel;
      currentVersion: string;
      availableVersion: string;
    }
  | {
      status: "no_releases";
      channel: UpdateChannel;
      currentVersion: string;
      message: string;
      checkedAt: string;
    }
  | {
      status: "error";
      channel: UpdateChannel;
      currentVersion: string;
      message: string;
      technicalDetails: string | null;
      checkedAt: string;
    };

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function loadUpdateChannel(storage?: StorageLike): UpdateChannel {
  try {
    const raw = storage?.getItem(UPDATE_CHANNEL_KEY);
    if (raw === "beta" || raw === "stable") return raw;
  } catch {
    /* ignore */
  }
  return "stable";
}

export function saveUpdateChannel(channel: UpdateChannel, storage?: StorageLike): void {
  try {
    storage?.setItem(UPDATE_CHANNEL_KEY, channel);
  } catch {
    /* ignore */
  }
}

export function formatBytesRu(bytes: number | null | undefined): string | null {
  if (bytes == null || !Number.isFinite(bytes) || bytes <= 0) return null;
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
  }
  if (bytes >= 1024) {
    return `${Math.round(bytes / 1024)} КБ`;
  }
  return `${Math.round(bytes)} Б`;
}

export function formatCheckedAtRu(raw: string | null | undefined): string {
  if (!raw) return "ещё не выполнялась";
  const num = Number(raw);
  const date = Number.isFinite(num) && num > 1_000_000_000 ? new Date(num * 1000) : new Date(raw);
  if (Number.isNaN(date.getTime())) return "только что";
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec >= 0 && diffSec < 45) return "только что";
  try {
    return new Intl.DateTimeFormat("ru-RU", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  } catch {
    return date.toLocaleTimeString();
  }
}

export function formatReleaseDateRu(pubDate: string | null | undefined): string | null {
  if (!pubDate) return null;
  const date = new Date(pubDate);
  if (Number.isNaN(date.getTime())) return null;
  try {
    return new Intl.DateTimeFormat("ru-RU", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date);
  } catch {
    return pubDate;
  }
}

export function parseReleaseNotes(notes: string | null | undefined): string[] {
  if (!notes) return [];
  return notes
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*•]\s*/, "").replace(/^#+\s*/, "").trim())
    .filter((line) => line.length > 0)
    .slice(0, 8);
}

export function mapCheckResultToUiState(res: UpdaterCheckResult): UpdaterUiState {
  switch (res.kind) {
    case "up_to_date":
      return {
        status: "up_to_date",
        channel: res.channel,
        currentVersion: res.current_version,
        checkedAt: res.checked_at,
      };
    case "update_available":
      return {
        status: "update_available",
        channel: res.channel,
        currentVersion: res.current_version,
        availableVersion: res.available_version || res.current_version,
        pubDate: res.pub_date,
        notes: res.notes,
        sizeBytes: res.size_bytes,
        canInstall: res.can_install,
        signingConfigured: res.signing_configured,
        checkedAt: res.checked_at,
      };
    case "no_releases":
      return {
        status: "no_releases",
        channel: res.channel,
        currentVersion: res.current_version,
        message: res.message,
        checkedAt: res.checked_at,
      };
    case "error":
      return {
        status: "error",
        channel: res.channel,
        currentVersion: res.current_version,
        message: res.message,
        technicalDetails: res.technical_details,
        checkedAt: res.checked_at,
      };
  }
}

/** Demo-only preview states when explicitly opened in browser with ?demo=1&updater=<state> */
export function buildDemoUpdaterState(
  demoKey: string | null,
  channel: UpdateChannel,
): UpdaterUiState {
  const now = String(Math.floor(Date.now() / 1000));
  switch (demoKey) {
    case "update_available":
      return {
        status: "update_available",
        channel,
        currentVersion: "2.1.0-rc.1",
        availableVersion: "2.1.0",
        pubDate: "2027-01-02T12:00:00Z",
        notes:
          "- Нативный модуль Map Mirror с Windows Graphics Capture и Direct3D 11\n- Подписанные автоматические обновления с каналами Stable и Beta\n- Улучшенная панель телеметрии и полировка всех шести тем",
        sizeBytes: 14_800_000,
        canInstall: true,
        signingConfigured: true,
        checkedAt: now,
      };
    case "downloading":
      return {
        status: "downloading",
        channel,
        currentVersion: "2.1.0-rc.1",
        availableVersion: "2.1.0",
        downloadedBytes: 9_620_000,
        totalBytes: 14_800_000,
        percent: 65,
        pubDate: "2027-01-02T12:00:00Z",
        notes: null,
        sizeBytes: 14_800_000,
        canInstall: true,
        signingConfigured: true,
        checkedAt: now,
      };
    case "ready_to_install":
      return {
        status: "ready_to_install",
        channel,
        currentVersion: "2.1.0-rc.1",
        availableVersion: "2.1.0",
        downloadedBytes: 14_800_000,
        notes: "- Нативный модуль Map Mirror\n- Подписанные обновления",
        checkedAt: now,
      };
    case "error":
      return {
        status: "error",
        channel,
        currentVersion: "2.1.0-rc.1",
        message: "Нет подключения к интернету или сервер обновлений временно недоступен.",
        technicalDetails: "error sending request for url (https://github.com/senyor-egor-pomidor/lol-draft-engine/releases/latest/download/latest.json): dns error",
        checkedAt: now,
      };
    case "no_releases":
      return {
        status: "no_releases",
        channel,
        currentVersion: "2.1.0-rc.1",
        message: "Опубликованных стабильных пакетов автообновления пока нет.",
        checkedAt: now,
      };
    default:
      return {
        status: "up_to_date",
        channel,
        currentVersion: "2.1.0",
        checkedAt: now,
      };
  }
}
