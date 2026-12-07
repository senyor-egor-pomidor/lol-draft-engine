# Результаты проверок · исправление безопасности Vite

Проверено 7 декабря 2026 года в ветке `feature/draft-engine-2.0` поверх `4f58e91`. Среда для веб-проверок — Node.js 26.13.1 и npm 11.20.0.

| Область | Результат |
|---|---|
| Vite | `package-lock.json` содержит один Vite 6.4.6. Это исправленная версия для GHSA-p4f5-76q4-ffq7, а ветка 6.4 получает исправления безопасности. |
| Плагины | React 4.7.0 и Tailwind CSS 4.3.5 используют тот же Vite 6.4.6. `npm ls` завершился успешно. |
| Tauri | CLI 2.12.6, Rust-библиотека 2.12.7. Vite отдал HTML и модули приложения с HTTP 200 по `devUrl` Tauri. Сборка создала `dist` для `frontendDist`. Нативное окно и установщик отдельно не запускались. |
| Сервер разработки | Фактический слушающий сокет — `[::1]:1420`, IPv6 loopback. Проверены `/`, `/src/main.tsx` и `/src/App.tsx` через `http://localhost:1420`. |
| Аудит JavaScript | `npm audit` по официальному реестру сообщил 0 уязвимостей, включая зависимости разработки. |
| Аудит Cargo | `cargo audit --file src-tauri/Cargo.lock` (0.23.0, база RustSec) завершился без ошибок. Уязвимостей в отчёте нет. Есть пять предупреждений: `chrono 0.4.45` и `proc-macro-error 1.0.4` не поддерживаются, для `glib 0.18.5` обнаружена проблема soundness, `pin-project-lite 0.2.18` и `sha2 0.11.2` отозваны из crates.io. Cargo.lock в этом исправлении не менялся. |
| Веб-сборка | `npm run build` прошла. JS 331,90 кБ / 98,39 кБ gzip, CSS 45,64 кБ / 9,15 кБ gzip. |
| Rust | `cargo check --locked --offline --manifest-path src-tauri/Cargo.toml` прошёл с тремя прежними предупреждениями о неиспользуемых функциях LCU. |
| Тесты | `node --test tests/*.test.mjs` — 14 из 14. Отключено фоновое сканирование HTML только в двух SSR-фикстурах. |
| Git | `git diff --check` и `git diff --cached --check` прошли. |

[Бюллетень Vite](https://github.com/vitejs/vite/security/advisories/GHSA-p4f5-76q4-ffq7) · [Поддерживаемые версии Vite](https://vite.dev/releases)
