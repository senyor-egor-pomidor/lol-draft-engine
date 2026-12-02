import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import {
  ITEMS,
  ROLES,
  RoleId,
  SPELLS,
  champImg,
  itemImg,
  spellImg,
} from "../data/champions";
import { useAppContext } from "../context/AppContext";

export function Champ({
  id,
  ver,
  size = 48,
  round = 12,
  border = "",
  className = "",
}: {
  id: string | null;
  ver: string;
  size?: number;
  round?: number;
  border?: string;
  className?: string;
}) {
  const [err, setErr] = useState(false);
  useEffect(() => setErr(false), [id, ver]);
  if (!id) return null;
  const s = { width: size, height: size, borderRadius: round };
  if (err) {
    return (
      <div
        style={s}
        className={`bg-black/20 flex items-center justify-center font-bold text-sm border border-current/20 shrink-0 ${className}`}
      >
        {id.slice(0, 2)}
      </div>
    );
  }
  return (
    <img
      src={champImg(id, ver)}
      alt={id}
      onError={() => setErr(true)}
      style={s}
      className={`object-cover shrink-0 bg-black/20 ${border} ${className}`}
    />
  );
}

export function Item({ id, ver, size = 48 }: { id: number; ver: string; size?: number }) {
  const [err, setErr] = useState(false);
  useEffect(() => setErr(false), [id, ver]);
  if (err) {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded-xl bg-black/20 border border-current/20 flex items-center justify-center text-xs font-mono"
      >
        {id}
      </div>
    );
  }
  return (
    <img
      src={itemImg(id, ver)}
      alt={ITEMS[id]?.name || ""}
      onError={() => setErr(true)}
      style={{ width: size, height: size }}
      className="rounded-xl object-cover bg-black/20 border border-black/15"
    />
  );
}

export function Spell({ k, ver, size = 44 }: { k: string; ver: string; size?: number }) {
  const sp = SPELLS[k];
  const [err, setErr] = useState(false);
  if (!sp) return null;
  if (err) {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded-xl bg-black/20 border border-current/20 flex items-center justify-center text-xs font-bold"
      >
        {sp.name.slice(0, 2)}
      </div>
    );
  }
  return (
    <img
      src={spellImg(sp.id, ver)}
      alt={sp.name}
      onError={() => setErr(true)}
      style={{ width: size, height: size }}
      className="rounded-xl object-cover bg-black/20 border border-black/15"
    />
  );
}

export function RoleBar({ value, onChange }: { value: RoleId; onChange: (r: RoleId) => void }) {
  const { th } = useAppContext();
  return (
    <div className="grid grid-cols-5 gap-1.5">
      {ROLES.map((r) => {
        const active = value === r.id;
        return (
          <button
            type="button"
            key={r.id}
            onClick={() => onChange(r.id)}
            className={`py-2.5 text-[14px] font-extrabold rounded-xl transition cursor-pointer border ${
              active
                ? `${th.accent} border-transparent shadow-sm`
                : `${th.cardBg} ${th.muted} ${th.border} hover:opacity-90`
            }`}
          >
            {r.label}
          </button>
        );
      })}
    </div>
  );
}

export function DraftColumns({
  allies,
  enemies,
  highlightIdx,
  clickableAllies,
  clickableEnemies,
  onAllyClick,
  onEnemyClick,
  allyLabel = "Твоя команда",
  enemyLabel = "Враги",
}: {
  allies: (string | null)[];
  enemies: (string | null)[];
  highlightIdx: number;
  clickableAllies?: boolean;
  clickableEnemies?: boolean;
  onAllyClick?: (idx: number) => void;
  onEnemyClick?: (idx: number) => void;
  allyLabel?: string;
  enemyLabel?: string;
}) {
  const { th, ver, catalog, themeId } = useAppContext();

  const renderCol = (
    slots: (string | null)[],
    label: string,
    labelColor: string,
    clickable?: boolean,
    onClick?: (idx: number) => void
  ) => (
    <div className="space-y-1.5">
      <div className={`text-[11px] font-extrabold uppercase tracking-wider ${labelColor} px-1`}>
        {label}
      </div>
      {ROLES.map((r, idx) => {
        const id = slots[idx];
        const isMe = idx === highlightIdx;
        const name = id ? catalog?.byId[id]?.name || id : "Не пикнут";
        return (
          <button
            type="button"
            key={r.id}
            onClick={() => clickable && onClick?.(idx)}
            className={`w-full p-2 rounded-xl border flex items-center gap-2.5 text-left transition ${
              clickable ? "cursor-pointer hover:opacity-90" : "cursor-default"
            } ${
              isMe
                ? `border-2 ${themeId === "japan" ? "border-[#D92B3A]" : "border-[#D4A853]"} ${th.cardBg}`
                : `${th.border} ${th.insetBg}`
            }`}
          >
            <span
              className={`w-9 text-center py-1 rounded-md text-[10px] font-extrabold shrink-0 ${
                isMe ? th.accent : `${th.appBg} ${th.muted}`
              }`}
            >
              {r.short}
            </span>
            {id ? (
              <Champ id={id} ver={ver} size={36} round={8} />
            ) : (
              <div
                className={`w-9 h-9 rounded-lg border border-dashed ${th.borderStrong} flex items-center justify-center shrink-0`}
              >
                <Plus className={`w-4 h-4 ${th.muted} opacity-50`} />
              </div>
            )}
            <span className={`text-[13px] font-bold truncate ${id ? th.text : th.muted}`}>
              {name}
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="grid grid-cols-2 gap-3">
      {renderCol(allies, allyLabel, th.allyColor, clickableAllies, onAllyClick)}
      {renderCol(enemies, enemyLabel, th.enemyColor, clickableEnemies, onEnemyClick)}
    </div>
  );
}
