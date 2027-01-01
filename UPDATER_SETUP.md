# Безопасная настройка подписи обновлений (`UPDATER_SETUP.md`)

Нативный автообновлятор Tauri 2 использует асимметричную криптографию **Minisign (Ed25519)**. Закрытый ключ подписывает релизные артефакты в CI, а публичный ключ встраивается в приложение для проверки подлинности каждого пакета перед установкой.

> **Правило безопасности:** Закрытый ключ (`*.key`) и пароль к нему **никогда** не должны попадать в Git-репозиторий, логи сборки, скриншоты, документацию или публичные релизы.

---

## 1. Генерация пары ключей (один раз на машине сопровождающего)

Создайте каталог **за пределами репозитория** (например, в защищённом профиле пользователя) и сгенерируйте официальную пару ключей Tauri:

```powershell
# Выполнять в защищённом локальном каталоге вне репозитория
New-Item -ItemType Directory -Force -Path "$HOME\.tauri-keys" | Out-Null
npm.cmd run tauri -- signer generate -- -w "$HOME\.tauri-keys\lol-draft-engine.key"
```

Будут созданы два файла:
- `lol-draft-engine.key` — **закрытый ключ** (хранить только в защищённом хранилище / менеджере паролей и в GitHub Secrets).
- `lol-draft-engine.key.pub` — **публичный ключ** (можно безопасно встраивать в приложение и CI).

Задайте надёжный пароль к закрытому ключу при генерации и сохраните резервную копию ключа в защищённом месте: при его потере установленные клиенты не смогут принять обновления, подписанные новым ключом.

---

## 2. Настройка GitHub Secrets

Откройте в GitHub: **Settings → Secrets and variables → Actions → Repository secrets** и добавьте три секрета:

| Секрет | Содержимое | Обязательный |
|---|---|---|
| `TAURI_SIGNING_PRIVATE_KEY` | Полное содержимое файла `lol-draft-engine.key` | Да |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | Пароль от закрытого ключа (если задан при генерации) | Если задан |
| `TAURI_UPDATER_PUBKEY` | Полное содержимое файла `lol-draft-engine.key.pub` (одна base64-строка) | Да |

После добавления `TAURI_UPDATER_PUBKEY` можно также записать этот же **публичный** ключ в `src-tauri/tauri.conf.json` → `plugins.updater.pubkey` (публичный ключ не является секретом и позволяет локальным сборкам проверять официальные релизы).

---

## 3. Локальная проверка подписанной сборки

```powershell
$env:TAURI_SIGNING_PRIVATE_KEY = Get-Content "$HOME\.tauri-keys\lol-draft-engine.key" -Raw
$env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = "<пароль>"
$env:TAURI_UPDATER_PUBKEY = (Get-Content "$HOME\.tauri-keys\lol-draft-engine.key.pub" -Raw).Trim()

npm.cmd run tauri -- build --target x86_64-pc-windows-msvc --bundles nsis,msi
```

В каталоге `src-tauri/target/x86_64-pc-windows-msvc/release/bundle/nsis/` появятся:
- `LoL Draft Engine_<версия>_x64-setup.exe`
- `LoL Draft Engine_<версия>_x64-setup.exe.sig`

Перед выходом очистите переменные окружения текущей сессии PowerShell:

```powershell
Remove-Item Env:TAURI_SIGNING_PRIVATE_KEY, Env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD -ErrorAction SilentlyContinue
```

---

## 4. Что происходит, если ключи не настроены

- **GitHub Actions (`release.yml`):** шаг `Verify signing secrets are configured (fail-closed)` остановит сборку релиза до упаковки. Неподписанный релиз не будет опубликован.
- **Локальная dev-сборка без публичного ключа:** приложение запускается и работает штатно, но при обнаружении нового релиза в окне «Обновления» кнопка установки блокируется с пояснением, что автоустановка доступна только в официальных подписанных сборках. Проверка подписи никогда не отключается.
