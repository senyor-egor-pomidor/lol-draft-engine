import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Crosshair, History, RotateCcw, Search, Shield, Smartphone, Swords, Undo2 } from "lucide-react";
import { CHAMP_MAP, champImg } from "../../data/champions";
import { useAppContext } from "../../context/AppContext";
import { changeDraft, currentTurn, Draft, PHASE_LABEL, Side, teamChampions, teamPicks, TURNS } from "../../engine/draftSession";
import { DRAFT_STORAGE_KEY, parseSavedDraft, saveDraft, startDraft } from "./draftStorage";
import { compositionGaps, draftFit } from "./draftFit";
import { CompanionPanel, companionAdmin } from "./CompanionPanel";
import "./draft.css";

const demoDraft: Draft = { revision: 8, actions: ["Zed", "Darius", "Jax", "Viego", "Caitlyn", "Lux", "Yasuo", "Ahri"] };
const sideLabel = { blue: "Синяя команда", red: "Красная команда" };
const offlineClasses: Record<string, string> = { Tank: "Танк", Mage: "Маг", Fighter: "Воин", Assassin: "Убийца", Marksman: "Стрелок", Support: "Саппорт" };
const filters = [
  ["all", "Все"], ["pool", "Мой пул"], ["Tank", "Танки"], ["Mage", "Маги"], ["Fighter", "Бойцы"],
  ["Assassin", "Убийцы"], ["Marksman", "Стрелки"], ["Support", "Поддержка"],
];

export function DraftWorkspace({ active }: { active: boolean }) {
  const { isDemo, allChamps, catalog, pool, ver, setHasActiveDraft } = useAppContext();
  const [draft, setDraft] = useState(() => {
    const id = globalThis.crypto?.randomUUID?.() ?? "";
    return isDemo ? { ...demoDraft, draftId: id } : startDraft(localStorage, id);
  });
  const [choice, setChoice] = useState<string | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState("");
  const [pairing, setPairing] = useState(false);
  const [analysis, setAnalysis] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const confirmPick = useRef<HTMLButtonElement>(null);
  const { draftId } = draft;
  const byId = useMemo(() => new Map(allChamps.map((champion) => [champion.id, champion])), [allChamps]);
  const allowed = useMemo(() => new Set([...Object.keys(CHAMP_MAP), ...byId.keys(), ...draft.actions.flatMap((id) => id ? [id] : [])]), [byId, draft.actions]);
  const used = useMemo(() => new Set(draft.actions.filter((_, index) => index !== editing)), [draft.actions, editing]);
  const turn = editing === null ? currentTurn(draft) : TURNS[editing];
  const names = (id: string) => byId.get(id)?.name ?? CHAMP_MAP[id]?.name ?? id;
  const blue = teamPicks(draft, "blue");
  const red = teamPicks(draft, "red");
  const activeSide = turn?.side ?? "blue";
  const allies = (activeSide === "blue" ? blue : red).flatMap((id) => CHAMP_MAP[id] ? [CHAMP_MAP[id]] : []);
  const enemies = (activeSide === "blue" ? red : blue).flatMap((id) => CHAMP_MAP[id] ? [CHAMP_MAP[id]] : []);
  const recommendations = Object.values(CHAMP_MAP).filter(({ id }) => !used.has(id))
    .map((champion) => ({ champion, reasons: draftFit(champion, allies, enemies) }))
    .filter(({ reasons }) => reasons.length)
    .sort((a, b) => Number(pool.has(b.champion.id)) - Number(pool.has(a.champion.id)) || a.champion.name.localeCompare(b.champion.name, "ru"))
    .slice(0, 2);
  const selectedReasons = choice && CHAMP_MAP[choice] ? draftFit(CHAMP_MAP[choice], allies, enemies) : [];
  const normalized = query.trim().toLocaleLowerCase();
  const visible = allChamps.filter(({ id, name, tags }) =>
    !used.has(id) && (filter === "all" || (filter === "pool" ? pool.has(id) : (tags.includes(filter) || tags.includes(offlineClasses[filter])))) &&
    (!normalized || name.toLocaleLowerCase().includes(normalized) || id.toLowerCase().includes(normalized)),
  );
  const actualTurn = currentTurn(draft);
  const portrait = (id: string) => <img src={champImg(id, ver)} alt="" loading="lazy" decoding="async" />;
  const perform = (change: Parameters<typeof changeDraft>[1]) => {
    try {
      const next = changeDraft(draft, change, allowed, draft.revision);
      setDraft(isDemo ? { ...next, draftId } : saveDraft(localStorage, draft, next));
      setError("");
      setChoice(null);
      setEditing(null);
      setQuery("");
      requestAnimationFrame(() => search.current?.focus());
    } catch (reason) {
      if (!isDemo) {
        const latest = startDraft(localStorage, draftId);
        if (latest.revision > draft.revision || latest.draftId !== draftId) { setDraft(latest); setChoice(null); setEditing(null); }
      }
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };
  const submit = (value: string | null) => perform(editing === null
    ? { type: "record", champion: value }
    : { type: "correct", index: editing, champion: value });
  const switchTo = (id: string) => { setChoice(id); setError(""); };

  useEffect(() => {
    setHasActiveDraft(!isDemo && draft.actions.length > 0 && draft.actions.length < TURNS.length);
  }, [draft.actions.length, isDemo, setHasActiveDraft]);

  useEffect(() => {
    if (isDemo) return;
    const sync = (event: StorageEvent) => {
      if (event.key !== DRAFT_STORAGE_KEY) return;
      const latest = parseSavedDraft(event.newValue);
      if (!latest || (latest.draftId === draftId && latest.revision <= draft.revision)) return;
      setDraft(latest); setChoice(null); setEditing(null); setError("");
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [draft.revision, draftId, isDemo]);

  useEffect(() => {
    if (!active || !companionAdmin.available) return;
    const controller = new AbortController();
    const label = (id: string) => CHAMP_MAP[id]?.name ?? id;
    const snapshot = {
      draftId, revision: draft.revision, step: draft.actions.length,
      side: actualTurn?.side ?? null, kind: actualTurn?.kind ?? null,
      phase: actualTurn ? PHASE_LABEL[actualTurn.phase] : "Драфт завершён",
      blue: teamPicks(draft, "blue").map(label), red: teamPicks(draft, "red").map(label),
      blueBans: teamChampions(draft, "blue", "ban").map(label), redBans: teamChampions(draft, "red", "ban").map(label),
    };
    const publish = () => void companionAdmin.request("snapshot", snapshot, controller.signal).catch(() => {});
    publish();
    const timer = setInterval(publish, 4000);
    return () => { clearInterval(timer); controller.abort(); };
  }, [active, draft, actualTurn, draftId]);

  function team(side: Side, picks: string[]) {
    const bans = teamChampions(draft, side, "ban");
    return <section className="draft-team" data-side={side} aria-label={sideLabel[side]}>
      <h2>{sideLabel[side]} <span>{picks.length}/5</span></h2>
      <ol className="draft-slots">{Array.from({ length: 5 }, (_, i) => <li key={i}>
        {picks[i] ? <>{portrait(picks[i])}<strong>{names(picks[i])}</strong></> : <><span className="draft-placeholder">{i + 1}</span><span className="draft-empty">Пусто</span></>}
      </li>)}</ol>
      <div className="draft-bans" aria-label="Баны"><Shield size={14} /> {bans.length ? bans.map((id) => <span key={id} title={names(id)} aria-label={names(id)}>{portrait(id)}</span>) : <span>Банов пока нет</span>}</div>
    </section>;
  }
  return <main hidden={!active} className="draft-workspace" aria-label="Рабочее пространство драфта">
    <div className="draft-wrap">
      <header className="draft-heading">
        <div><p>{isDemo ? "УЧЕБНЫЙ СЦЕНАРИЙ · CLASH" : "РУЧНОЙ РЕЖИМ · CLASH"}</p><h1>Штаб драфта</h1></div>
        <div className="draft-tools">
          <button type="button" onClick={() => setPairing((open) => !open)} aria-expanded={pairing}><Smartphone size={16}/> Компаньон</button>
          <button type="button" disabled={!draft.actions.length} onClick={() => perform({ type: "undo" })}><Undo2 size={16}/> Отмена</button>
          <button type="button" disabled={!draft.actions.length} onClick={() => { if (window.confirm("Сбросить все пики и баны?")) perform({ type: "reset" }); }}><RotateCcw size={15}/> Сброс</button>
        </div>
      </header>
      {pairing && <CompanionPanel />}
      <section className="draft-phase" data-side={actualTurn?.side} aria-label="Текущий ход">
        <div role="status"><p>{actualTurn ? PHASE_LABEL[actualTurn.phase] : "Итог драфта"}</p><strong>{actualTurn ? `${sideLabel[actualTurn.side]} · ${actualTurn.kind === "pick" ? "пик" : "бан"}` : "Драфт завершён"}</strong></div>
        <div className="draft-timeline" aria-label="Хронология пиков и банов">{TURNS.map(({ side, kind, phase }, i) => {
          const id = draft.actions[i];
          return <button type="button" key={i} data-side={side} data-phase={phase} disabled={i >= draft.actions.length}
            aria-current={i === draft.actions.length ? "step" : undefined} aria-pressed={i === editing}
            aria-label={`Ход ${i + 1}, ${sideLabel[side]}, ${kind === "ban" ? "бан" : "пик"}${id ? `, ${names(id)}` : ""}`}
            title={id ? names(id) : `Ход ${i + 1}`}
            onClick={() => { setEditing(i); setChoice(id); setError(""); setQuery(""); search.current?.focus(); }}>
            {id ? portrait(id) : kind === "ban" ? <Shield size={11}/> : <Swords size={11}/>}
          </button>;
        })}</div>
        <span className="draft-count"><b>{Math.min(draft.actions.length + 1, 20)}</b><small>из 20 ходов</small></span>
      </section>
      <div className="draft-arena">
        <div className="draft-teams">{team("blue", blue)}{team("red", red)}</div>
        <section className="draft-decision" aria-label="Выбор чемпиона">
          <div className="draft-decision-head"><h2><Crosshair size={19}/> {editing !== null ? `Исправление хода ${editing + 1}` : "Выбор чемпиона"}</h2>
            <span>{turn ? `${turn.kind === "ban" ? "Бан" : "Пик"} · ${sideLabel[turn.side]}` : "Все ходы записаны"}</span></div>
          {turn && <>
            <div className="draft-search"><Search size={16}/><input ref={search} aria-label="Поиск чемпиона" placeholder="Имя чемпиона" value={query} onChange={(event) => setQuery(event.target.value)} />
              <select aria-label="Класс или пул" value={filter} onChange={(event) => setFilter(event.target.value)}>{filters.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></div>
            <div className="draft-grid" aria-label="Доступные чемпионы">
              {visible.map(({ id, name }) => <button key={id} type="button" aria-pressed={choice === id} onClick={(event) => { switchTo(id); if (event.detail === 0) requestAnimationFrame(() => confirmPick.current?.focus()); }}>
                {portrait(id)}<span>{name}</span></button>)}
              {!visible.length && <p role="status">Подходящих чемпионов нет</p>}
            </div>
            <div className="draft-selection">
              {choice && portrait(choice)}
              <div><small>Выбранный чемпион</small><strong>{choice ? names(choice) : "Выберите в каталоге"}</strong></div>
            </div>
            <div className="draft-confirm">
              <button type="button" ref={confirmPick} className="draft-primary" disabled={!choice || used.has(choice)} onClick={() => choice && submit(choice)}><Check size={17}/> {choice ? `${editing !== null ? "Сохранить" : turn.kind === "ban" ? "Бан" : "Пик"} · ${names(choice)}` : "Подтвердить"}</button>
              {turn.kind === "ban" && <button type="button" onClick={() => submit(null)}>Пропустить бан</button>}
              {editing !== null && <button type="button" onClick={() => { setEditing(null); setChoice(null); }}>Закрыть исправление</button>}
            </div>
          </>}
          {!turn && <p>Выберите завершённый ход в хронологии, чтобы исправить запись.</p>}
          {error && <p role="alert" className="draft-error">{error}</p>}
        </section>
        <aside className="draft-insight" aria-label="Обоснование решения">
          <div className="draft-decision-head"><h2>Разбор решения</h2><History size={17}/></div>
          {turn?.kind === "pick" && choice && <div className="draft-insight-detail"><h3>Почему {names(choice)}</h3>
            {selectedReasons.length ? <ul>{selectedReasons.map((reason) => <li key={reason}>{reason}</li>)}</ul> : <p>Для выбранного сочетания обоснование недоступно.</p>}</div>}
          {turn?.kind === "pick" && <div className="draft-insight-detail draft-alternatives"><h3>Альтернативы для состава</h3>
              {recommendations.map(({ champion, reasons }) => <button type="button" key={champion.id} aria-pressed={choice === champion.id} onClick={() => switchTo(champion.id)}>
                {portrait(champion.id)}<span><b>{names(champion.id)}</b><small>{reasons[0]}</small></span></button>)}
              {!recommendations.length && <p>Подходящих вариантов с объяснением нет.</p>}</div>}
          {turn?.kind === "ban" && <p className="draft-ban-note">Выберите угрозу из каталога. Для бана без данных о пуле соперника приоритет не рассчитан.</p>}
          <div className="draft-evidence"><p><b>Подтверждено</b><span>{draft.actions.length} {isDemo ? "ходов учебного примера" : "записанных ходов"} · {catalog ? `каталог Riot ${ver}` : "локальный каталог"}</span></p>
            <p><b>Эвристика</b><span>Свойства чемпионов и взаимодействия в составе</span></p>
            <p><b>Недоступно</b><span>Винрейты по патчу и проверенная статистика матчапов</span></p></div>
          <button type="button" className="draft-analysis-toggle" aria-expanded={analysis} onClick={() => setAnalysis((open) => !open)}>{analysis ? "Скрыть анализ состава" : "Показать анализ состава"}</button>
          {analysis && ([["blue", blue], ["red", red]] as const).map(([side, picks]) => <div key={side} className="draft-insight-detail">
            <h3>{sideLabel[side]}</h3><ul>{compositionGaps(picks.flatMap((id) => CHAMP_MAP[id] ? [CHAMP_MAP[id]] : [])).map((gap) => <li key={gap}>{gap}</li>)}</ul>
            {picks.some((id) => !CHAMP_MAP[id]) && <p>Часть чемпионов без локальных профилей.</p>}
          </div>)}
        </aside>
      </div>
    </div>
  </main>;
}
