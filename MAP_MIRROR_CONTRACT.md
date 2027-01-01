# Map Mirror 2.1 · договор Desktop v1

Windows 11, Tauri 2. Подключить из отдельного экрана через src/mapMirror.ts.
В браузере и Companion отключить. Не запускать без явного выбора пользователя.
Заранее подписаться через listen<Status>("map-mirror-status", e => ...),
получить status, при размонтировании вызвать unlisten. Событие содержит полный
снимок при переходах и примерно раз в секунду во время работы. Отбрасывать
меньший revision. После перезагрузки экрана повторно запросить status.
Кадры не доступны в JS.

```ts
type Rect = {x:number,y:number,width:number,height:number}
type Monitor = Rect & {id:string,primary:boolean,dpi:number,hz:number|null,rotation:number}
type Profile = {
 name:string, game:"league"|"dota2"|"custom", source:string,target:string,
 crop:Rect,square:boolean,mode:"fullscreen"|"windowed",
 placement:"topCenter"|"center"|"bottomCenter"|"custom",
 x:number,y:number,width:number,height:number,scale:number,
 background:string,keepAspect:boolean,hideUi:boolean,
 fps:0|30|60|90|120|144
}
type Status = {
 revision:number,phase:"idle"|"selecting"|"starting"|"running"|"recovering"|"error",
 error:string|null,profile:Profile|null,stats:Stats|null
}
type Stats = {fps:number,dropped:number,processingMs:number,latencyMs:number|null,
 workingSetBytes:number|null,cpuPercent:number|null}
```

Команды invoke, имена аргументов точные. Ошибка Promise — строка,
ошибки после запуска приходят в Status.error. Rust использует одноимённые
структуры serde camelCase, Option для nullable, Rect с f64, физические
размеры профиля u32, смещения i32, scale f64, fps u32.

|Команда|Аргументы|Результат|
|---|---|---|
|map_mirror_monitors|{}|Monitor[]|
|map_mirror_profiles|{}|Profile[]|
|map_mirror_save|{profiles:Profile[]}|void|
|map_mirror_select|{source:string,square:boolean}|Rect|
|map_mirror_start|{profile:Profile}|void|
|map_mirror_stop|{}|void|
|map_mirror_status|{}|Status|

Monitor.x/y — физический левый верх в виртуальном пространстве, включая
отрицательный Y. rotation в градусах. ID непрозрачный. crop и результат
select относительны к источнику в [0,1], без прибавления начала рабочего стола.
Для ручной калибровки делить X,W на ширину, Y,H на высоту. square фиксирует
сторону в пикселях по меньшему размеру. select ожидает перетаскивания мышью
на источнике, Escape отменяет. Сначала stop. Для превью использовать start
в windowed, для изменения вызвать start повторно. stop идемпотентен.
start подтверждает постановку запуска, running означает готовность вывода.
При изменении конфигурации дисплеев возможен recovering, при окончательной
ошибке проверить список устройств и повторить запуск вручную.

width/height задают рамку карты в пикселях до scale (0.1–8), x/y —
локальное смещение custom от начала целевого экрана. Рамка должна помещаться.
fullscreen заполняет остальное цветом #RRGGBB, windowed занимает рамку.
hideUi скрывает подсказку. Escape при фокусе окна. Источник и цель различны.
fps=0 означает Auto. Stats отражает отправку на вывод, dropped считает
наблюдаемые пропуски, latencyMs до отправки, не до свечения пикселя.

Локальный map-mirror-v1.json в appConfigDir. Сохранять весь список
(до 64 уникальных непустых имён до 80 символов), сериализовать записи.
Пустой список при отсутствии файла. При ошибке чтения не затирать без
подтверждения. game — только метка профиля. Нет автоматического запуска,
анализа игры или гарантии разрешения в матчах. ОС может вернуть чёрный
кадр без сигнала ошибки. Не пытаться обходить защиту.

## Дополнение RC1

Приоритет этого раздела выше описания изолированного backend v1.
Реализация клиента находится в src/features/mapMirror/native.ts.
Добавлены map_mirror_pause({}) → void и фаза paused. После остановки
сохраняется конфигурация приостановленной сессии, продолжение вызывает
start с ней. При изменении настроек нужно явное применение.
map_mirror_editor({}) возвращает null либо объект с полями active (ID) и
profiles (MirrorProfile[]). map_mirror_save_editor({value}) принимает
целый объект, пишет через временный файл и возвращает void. Вложенные типы
см. src/features/mapMirror/types.ts. Поле normalized хранит доли источника.
Профили редактора, в том числе ещё не настроенные встроенные, обслуживаются
только этим контрактом через map-mirror-editor-v1.json. Старые команды v1
оставлены для совместимости и не вызываются редактором. Для демонстрации
используется отдельное хранилище браузера. Интерфейс не получает видеокадры.
