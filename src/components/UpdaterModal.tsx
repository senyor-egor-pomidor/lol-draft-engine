import { Download, X } from "lucide-react";
import { useAppContext } from "../context/AppContext";

export function UpdaterModal() {
  const {
    th,
    updateModalOpen,
    setUpdateModalOpen,
    githubRepo,
    setGithubRepo,
    updateInfo,
    checkUpdate,
    installUpdate,
    updatingApp,
  } = useAppContext();

  if (!updateModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
      onClick={() => setUpdateModalOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-[440px] ${th.cardBg} border-2 ${th.borderStrong} rounded-2xl shadow-2xl p-5 space-y-4`}
      >
        <div className="flex items-center justify-between">
          <span className={`text-[16px] font-extrabold ${th.text} flex items-center gap-2`}>
            <Download className={`w-5 h-5 ${th.accentText}`} /> Автообновление с GitHub
          </span>
          <button
            type="button"
            onClick={() => setUpdateModalOpen(false)}
            className={`p-1.5 rounded-lg ${th.insetBg} ${th.muted} cursor-pointer`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className={`text-[13px] ${th.muted} leading-relaxed`}>
          Укажи свой репозиторий на GitHub (формат{" "}
          <span className="font-mono font-bold">ник/репозиторий</span>). При выходе нового релиза
          приложение само предложит обновиться.
        </p>
        <div className="flex gap-2">
          <input
            value={githubRepo}
            onChange={(e) => setGithubRepo(e.target.value)}
            placeholder="например: user/lol-draft-app"
            className={`flex-1 ${th.insetBg} border ${th.borderStrong} rounded-xl px-3 py-2 text-[14px] ${th.text} focus:outline-none`}
          />
          <button
            type="button"
            onClick={checkUpdate}
            className={`px-3.5 py-2 rounded-xl text-[13px] font-extrabold cursor-pointer ${th.accent}`}
          >
            Проверить
          </button>
        </div>
        {updateInfo && (
          <div className={`p-3 rounded-xl ${th.insetBg} border ${th.border} space-y-2 text-[13px]`}>
            {updateInfo.error ? (
              <div className={th.enemyColor}>Ошибка: {updateInfo.error}</div>
            ) : updateInfo.has_update && updateInfo.download_url ? (
              <div className="space-y-2">
                <div className={`font-extrabold ${th.allyColor}`}>
                  Найдена новая версия: {updateInfo.latest_version} (текущая{" "}
                  {updateInfo.current_version})
                </div>
                <button
                  type="button"
                  disabled={updatingApp}
                  onClick={installUpdate}
                  className={`w-full py-2.5 rounded-xl font-extrabold cursor-pointer ${th.accent}`}
                >
                  {updatingApp ? "Скачиваю и перезапускаю..." : "Скачать и установить обновление"}
                </button>
              </div>
            ) : (
              <div className={th.text}>
                Установлена последняя версия ({updateInfo.current_version}).
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
