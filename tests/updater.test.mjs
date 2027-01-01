import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { watch: null, middlewareMode: true, hmr: false, ws: false },
});
after(() => server.close());

const updater = await server.ssrLoadModule("/src/features/updater/updaterModel.ts");

test("update channel defaults to stable, persists beta opt-in, and ignores corrupt values", () => {
  const mem = new Map();
  const storage = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => mem.set(k, v),
  };

  assert.equal(updater.loadUpdateChannel(storage), "stable");
  updater.saveUpdateChannel("beta", storage);
  assert.equal(updater.loadUpdateChannel(storage), "beta");

  storage.setItem(updater.UPDATE_CHANNEL_KEY, "nightly-invalid");
  assert.equal(updater.loadUpdateChannel(storage), "stable");
  assert.equal(updater.UPDATE_CHECK_INTERVAL_MS, 6 * 60 * 60 * 1000);
});

test("updater check results map cleanly to all modal states including neutral no_releases", () => {
  const upToDate = updater.mapCheckResultToUiState({
    kind: "up_to_date",
    channel: "stable",
    current_version: "2.1.0",
    available_version: null,
    pub_date: null,
    notes: null,
    size_bytes: null,
    can_install: false,
    signing_configured: true,
    checked_at: "1798833600",
    message: "Установлена последняя версия.",
    technical_details: null,
  });
  assert.equal(upToDate.status, "up_to_date");

  const available = updater.mapCheckResultToUiState({
    kind: "update_available",
    channel: "stable",
    current_version: "2.1.0-rc.1",
    available_version: "2.1.0",
    pub_date: "2027-01-02T12:00:00Z",
    notes: "- Item 1\n- Item 2",
    size_bytes: 14_800_000,
    can_install: true,
    signing_configured: true,
    checked_at: "1798833600",
    message: "Доступна новая версия 2.1.0",
    technical_details: null,
  });
  assert.equal(available.status, "update_available");
  assert.equal(available.availableVersion, "2.1.0");
  assert.equal(available.canInstall, true);

  const noReleases = updater.mapCheckResultToUiState({
    kind: "no_releases",
    channel: "beta",
    current_version: "2.1.0-rc.1",
    available_version: null,
    pub_date: null,
    notes: null,
    size_bytes: null,
    can_install: false,
    signing_configured: true,
    checked_at: "1798833600",
    message: "Предварительные релизы пока не опубликованы.",
    technical_details: null,
  });
  assert.equal(noReleases.status, "no_releases");

  const err = updater.mapCheckResultToUiState({
    kind: "error",
    channel: "stable",
    current_version: "2.1.0-rc.1",
    available_version: null,
    pub_date: null,
    notes: null,
    size_bytes: null,
    can_install: false,
    signing_configured: true,
    checked_at: "1798833600",
    message: "Нет подключения к интернету.",
    technical_details: "dns error",
  });
  assert.equal(err.status, "error");
  assert.equal(err.technicalDetails, "dns error");
});

test("formatters render size, notes bullets, and release dates cleanly", () => {
  assert.equal(updater.formatBytesRu(null), null);
  assert.equal(updater.formatBytesRu(14_800_000), "14.1 МБ");
  assert.equal(updater.formatBytesRu(512_000), "500 КБ");
  assert.deepEqual(updater.parseReleaseNotes("## Release\n- One\n* Two\n\n"), ["Release", "One", "Two"]);
  assert.ok(updater.formatReleaseDateRu("2027-01-02T12:00:00Z"));
});
