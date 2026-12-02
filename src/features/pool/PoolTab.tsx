import { useMemo, useState } from "react";
import { Check, Download, RotateCcw, Search } from "lucide-react";
import { useAppContext } from "../../context/AppContext";
import { CLASS_FILTERS } from "../../types/app";
import { Champ } from "../../components/ChampIcons";

export function PoolTab() {
  const { th, themeId, ver, lcu, allChamps, pool, togglePool, importMastery, clearPool } =
    useAppContext();

  const [poolSearch, setPoolSearch] = useState("");
  const [poolFilter, setPoolFilter] = useState("ALL");

  const poolList = useMemo(() => {
    const q = poolSearch.trim().toLowerCase();
    return allChamps.filter((c) => {
      if (poolFilter !== "ALL" && !c.tags.includes(poolFilter)) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q);
    });
  }, [allChamps, poolSearch, poolFilter]);

  return (
    <div className="flex-1 flex flex-col overflow-hidden p-4 space-y-3">
      <div className="flex items-center gap-2 shrink-0">
        <div className="relative flex-1">
          <Search className={`w-4 h-4 ${th.muted} absolute left-3.5 top-1/2 -translate-y-1/2`} />
          <input
            value={poolSearch}
            onChange={(e) => setPoolSearch(e.target.value)}
            placeholder={`Поиск среди ${allChamps.length} чемпионов...`}
            className={`w-full ${th.cardBg} border ${th.borderStrong} rounded-xl pl-10 pr-3 py-2.5 text-[14px] ${th.text} focus:outline-none`}
          />
        </div>
        {lcu.top_mastery_ids.length > 0 && (
          <button
            type="button"
            onClick={importMastery}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-[13px] font-extrabold shrink-0 cursor-pointer ${th.accent}`}
          >
            <Download className="w-4 h-4" /> Из LoL
          </button>
        )}
        <button
          type="button"
          onClick={clearPool}
          title="Очистить пул"
          className={`p-2.5 rounded-xl ${th.cardBg} border ${th.borderStrong} ${th.muted} hover:opacity-80 cursor-pointer`}
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1 shrink-0">
        {CLASS_FILTERS.map((f) => (
          <button
            type="button"
            key={f.id}
            onClick={() => setPoolFilter(f.id)}
            className={`px-3.5 py-2 rounded-xl text-[13px] font-bold whitespace-nowrap border transition cursor-pointer ${
              poolFilter === f.id ? `${th.accent} border-transparent` : `${th.cardBg} ${th.muted} ${th.border}`
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto overlay-scroll pr-1">
        <div className="grid grid-cols-4 gap-2.5">
          {poolList.map((c) => {
            const on = pool.has(c.id);
            return (
              <button
                type="button"
                key={c.id}
                onClick={() => togglePool(c.id)}
                className={`relative flex flex-col items-center p-2.5 rounded-2xl border-2 transition cursor-pointer ${
                  on
                    ? themeId === "japan"
                      ? "border-[#D92B3A] bg-[#D92B3A]/8"
                      : "border-[#D4A853] bg-[#D4A853]/12"
                    : `${th.border} ${th.cardBg} hover:opacity-90`
                }`}
              >
                {on && (
                  <span
                    className={`absolute top-2 right-2 w-5 h-5 rounded-full flex items-center justify-center ${th.accent}`}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </span>
                )}
                <Champ id={c.id} ver={ver} size={52} round={12} />
                <span className={`text-[13px] ${th.text} mt-2 truncate w-full text-center font-bold`}>
                  {c.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
