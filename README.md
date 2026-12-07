<div align="center">
  <img src="public/logo.png" alt="LoL Draft Engine Logo" width="88" />
  <h1>LoL Draft Engine</h1>
  <p><strong>Лёгкий и быстрый драфт-ассистент для League of Legends на Tauri v2 + Rust + React</strong></p>

  <p>
    <a href="https://github.com/senyor-egor-pomidor/lol-draft-engine/releases/latest">
      <img src="https://img.shields.io/badge/Download-v1.0.0%20(.exe)-D92B3A?style=for-the-badge" alt="Download Release" />
    </a>
    <img src="https://img.shields.io/badge/Size-11.6%20MB-D4A853?style=for-the-badge" alt="Size 11.6 MB" />
    <img src="https://img.shields.io/badge/Stack-Tauri%20v2%20%7C%20Rust%20%7C%20React-1E3A5F?style=for-the-badge" alt="Stack" />
  </p>
</div>

---

![Live Draft](showcase/live-main.png)

## Возможности рабочей ветки 2.0

Текущее состояние и ограничения описаны в [аудите](AUDIT.md) и [дорожной карте](ROADMAP.md).

- **Live-аналитика драфта (LCU API):**
  - Автоматически подключается к клиенту League of Legends, определяет вашу роль, подсвечивает ваш ход (`ТВОЙ БАН!` / `ТВОЙ ПИК!`) и отображает команды в 2 столбика.
  - **Угадывание скрытых ролей врагов:** так как Riot скрывает `assignedPosition` вражеской команды в Ranked, алгоритм перебирает все `5!` перестановок ролей и предлагает вероятное распределение ролей.
  - **Приоритет вашего пула и архетипы:** при наличии 2+ чемпионов в вашем пуле на роль рекомендации строятся строго из него; учитываются архетипы (`engage`, `poke`, `disengage`, `splitpush`, `protect`), баланс AD/AP, контроль и фронтлайн.
  - **Онлайн-матчапы OP.GG:** показывает WR, полученный от поставщика, при наличии результата для текущего оппонента и роли. Локальные рекомендации обозначены как эвристики.
  - **Адаптивные руны, заклинания, закуп и план файтов за объекты.**

- **Двухэтапный режим Клеш (Скаут + Драфт):**
  - **Страница 1 («Скаут и Баны»):** загрузка скриншотов `Ranked` и `Mastery` через `Ctrl+V`, HSV-распознавание иконок чемпионов и эмблем рангов, текстовый импорт ников из лобби (`OP.GG Multisearch`), ручной ввод мастерства и эвристический план банов.
  - **Страница 2 («Драфт и Пики»):** ввод банов, пиков обеих команд и подбор контрпиков.

- **Телефон:** LAN-подключение приостановлено до внедрения защищённой привязки устройств.

- **Тренажёр драфта и Пул:**
  - Генератор сценариев для любой стадии драфта (`B1` – `R5`) с оценкой вашего ответа (`S / A / B`).
  - Фильтрация по классам и импорт топ-мастерства напрямую из клиента LoL.

- **6 тем оформления и проверка релизов GitHub:**
  - Темы: **Япония**, **Хвоя**, **Заун**, **Сакура**, **Обсидиан**, **Демасия**.
  - Встроенная проверка метаданных релизов. Установка из приложения приостановлена до внедрения проверки подписи.

---

## Скриншоты v1.0.0

| Клеш: Скаут и баны | Клеш: Драфт и пики |
| :---: | :---: |
| ![Clash Scout](showcase/clash-scout.png) | ![Clash Draft](showcase/clash-draft.png) |

| Тренировка драфта | Управление с телефона (QR) |
| :---: | :---: |
| ![Training](showcase/training.png) | ![Remote QR](showcase/remote-qr.png) |

---

## Запуск рабочей ветки

1. Установите зависимости командой `npm.cmd ci`.
2. Для браузерного демо запустите `npm.cmd run dev` и откройте `/?demo=1` по адресу Vite.
3. Для нативного запуска на Windows используйте `npm.cmd run tauri -- dev` в среде с Rust и WebView2.

---

## Стек технологий

- **Desktop / Backend:** Tauri v2, Rust, Tokio, Reqwest
- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Интеграции:** Riot LCU API, Riot Data Dragon, OP.GG MCP, GitHub Releases API
