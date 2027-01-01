# Автоматизация релизов и каналов обновлений (`RELEASE_WORKFLOW.md`)

Workflow: [.github/workflows/release.yml](.github/workflows/release.yml).

---

## 1. Разделение каналов по Git-тегам

| Тип релиза | Формат тега | Канал | Флаг GitHub Release | Кто получает обновление |
|---|---|---|---|---|
| **Стабильный релиз** | `v2.1.0`, `v2.2.0` | `stable` | Latest Release (`prerelease: false`) | Пользователи каналов **Stable** и **Beta** (включая переход с `2.1.0-rc.1 → 2.1.0`) |
| **Предварительный / RC** | `v2.1.0-rc.2`, `v2.2.0-beta.1` | `beta` | Pre-release (`prerelease: true`) | Только пользователи, добровольно включившие канал **Beta** |

Стабильный канал использует URL:
`https://github.com/senyor-egor-pomidor/lol-draft-engine/releases/latest/download/latest.json`

Канал Beta использует отдельный rolling-тег `beta`:
`https://github.com/senyor-egor-pomidor/lol-draft-engine/releases/download/beta/latest.json`

Таким образом, публикация RC-версии никогда не затрагивает пользователей Stable.

---

## 2. Что формирует workflow при создании тега

1. Проверяет формат SemVer тега и соответствие версий в `package.json` и `src-tauri/tauri.conf.json`.
2. Fail-closed проверка наличия GitHub Secrets (`TAURI_SIGNING_PRIVATE_KEY`, `TAURI_UPDATER_PUBKEY`).
3. Полный прогон проверок:
   - `npm.cmd ci`
   - `npm.cmd run build`
   - `node --test tests/*.test.mjs`
   - `cargo check --locked --manifest-path src-tauri/Cargo.toml`
   - `cargo test --locked --manifest-path src-tauri/Cargo.toml`
4. Подписанная сборка Windows x64 (`nsis` и `msi`) с `createUpdaterArtifacts: true`.
5. Генерация комплекта артефактов в `release-artifacts/`:
   - Windows x64 NSIS-установщик (`*-setup.exe`) и MSI (`*.msi`);
   - подписанный пакет обновления и файл криптографической подписи `.sig`;
   - манифест **`latest.json`** с полями `version`, `notes`, `pub_date`, `platforms["windows-x86_64"].{signature, url, size}`;
   - контрольные суммы **`SHA256SUMS.txt`**;
   - Release Notes из `RELEASE_NOTES_2.1.md` (или `RELEASE_NOTES.md`).
6. Создание **Draft GitHub Release** (публикация выполняется вручную после проверки артефактов сопровождающим).

---

## 3. Порядок выпуска нового релиза

1. Синхронизируйте версию в `package.json`, `src-tauri/Cargo.toml` и `src-tauri/tauri.conf.json`.
2. Обновите `CHANGELOG.md` и `RELEASE_NOTES_2.1.md`.
3. Выполните слияние проверенного PR в `main`.
4. Создайте и отправьте тег:
   ```bash
   git tag v2.1.0
   git push origin v2.1.0
   ```
5. Дождитесь завершения workflow `Release Windows x64 (Signed Updater)` и проверьте Draft Release в GitHub (наличие установщика, `.sig`, `latest.json`, `SHA256SUMS.txt`).
6. Опубликуйте релиз:
   - для **Stable** — отметьте «Set as the latest release»;
   - для **Beta** — отметьте «Set as a pre-release» и обновите `latest.json` в pre-release теге `beta` (ссылаясь на подписанный пакет нового RC-релиза).
