# Передача Antigravity · Desktop 2.1

Ветка codex/map-mirror-backend в отдельном клоне senyor-egor-pomidor/lol-draft-engine.
До изменений main совпадала с origin/main, git status был чистым.
Исходный коммит 945b1418191589a0ee0323e07b52f24019575df8 (2.0.0).
Версия пакета сохранена. Push, merge и релиз не выполнялись.

## Точка подключения

Готовы [контракт](MAP_MIRROR_CONTRACT.md), [TypeScript-клиент](src/mapMirror.ts),
[нативный модуль](src-tauri/src/map_mirror/mod.rs), регистрация в main.rs.
Существующие экраны и AppContext не изменены. В текущей сборке кнопки запуска
нет. Нужен отдельный экран Desktop. Команды доступны через npm.cmd run tauri -- dev.
Не подключать в браузерном демо и Companion. Никаких таймеров запуска по игре.

1. Проверить isTauri(), подписаться через mapMirror.subscribe и получить
   mapMirror.status(). Сравнивать revision. Хранить черновик отдельно от
   применённого Profile. Снять подписку при размонтировании.
2. Загрузить monitors() и profiles(). В списке показывать размер, координаты,
   основной экран, частоту и масштаб dpi / 96. Обновлять список при возврате
   на экран и при recovering. Выбор источника и цели всегда явный.
3. Предложить названия League of Legends, Dota 2, Custom. В файле это метки
   league, dota2 и custom. Не заполнять область предположениями о расположении
   карты. Для повторной калибровки вызвать stop(), затем select().
4. Выводить локальные пиксели через pixelCrop(crop, source, square).
   Для полей точного ввода вызвать normalizeCrop(rect, source). Проверять
   границы до применения. Показать ошибку Promise и отдельно Status.error.
5. Для превью запускать windowed. Сериализовать start/stop, применять
   параметры по кнопке. Не перезапускать захват на каждый ввод символа.
   Оставить доступной остановку при скрытой подсказке. save заменяет список.

Пример обработчика после выбора двух экранов и нажатия «Выделить и показать»:

```ts
import { mapMirror, type Monitor, type Profile } from "./mapMirror";

async function preview(source: Monitor, target: Monitor): Promise<Profile> {
  await mapMirror.stop();
  const crop = await mapMirror.select(source.id, true);
  const side = Math.min(640, target.width, target.height);
  const profile: Profile = {
    name: "League of Legends", game: "league",
    source: source.id, target: target.id, crop, square: true,
    mode: "windowed", placement: "topCenter", x: 0, y: 0,
    width: side, height: side, scale: 1, keepAspect: true,
    background: "#000000", hideUi: false, fps: 60,
  };
  await mapMirror.start(profile);
  return profile;
}
```

Дождаться running перед подтверждением вывода. Предупредить о захвате всего
выбранного монитора внутри WGC, возможности скрытия защищённого контента
и отсутствии подтверждения от Riot и Valve для матчей.

[Архитектура и ограничения](MAP_MIRROR_ARCHITECTURE.md) ·
[Протокол и оставшаяся приёмка](MAP_MIRROR_TESTS.md).
