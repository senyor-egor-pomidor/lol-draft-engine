import { Smartphone, X } from "lucide-react";
import { useAppContext } from "../context/AppContext";

export function RemoteModal() {
  const { th, remoteModalOpen, setRemoteModalOpen } = useAppContext();

  if (!remoteModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
      onClick={() => setRemoteModalOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-[440px] ${th.cardBg} border-2 ${th.borderStrong} rounded-2xl shadow-2xl p-5 space-y-4`}
      >
        <div className="flex items-center justify-between">
          <span className={`text-[16px] font-extrabold ${th.text} flex items-center gap-2`}>
            <Smartphone className={`w-5 h-5 ${th.accentText}`} /> Управление с телефона
          </span>
          <button
            type="button"
            onClick={() => setRemoteModalOpen(false)}
            className={`p-1.5 rounded-lg ${th.insetBg} ${th.muted} cursor-pointer`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className={`text-[13px] ${th.muted} leading-relaxed`}>
          Подключение телефона приостановлено до внедрения защищённой привязки устройств.
        </p>
      </div>
    </div>
  );
}
