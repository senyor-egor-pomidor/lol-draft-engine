import { useMemo, useState } from "react";
import { Copy, ShieldCheck, Smartphone, X } from "lucide-react";
import { useAppContext } from "../context/AppContext";
import { generateQrMatrix } from "../utils/qr";

export function RemoteModal() {
  const { th, remoteModalOpen, setRemoteModalOpen, remoteInfo } = useAppContext();
  const [copiedRemote, setCopiedRemote] = useState(false);

  const url = remoteInfo?.url || "http://127.0.0.1:17890";
  const qr = useMemo(() => generateQrMatrix(url), [url]);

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
          Наведи камеру телефона на QR-код или открой ссылку в браузере (в одной Wi-Fi сети). С
          телефона можно <strong className={th.text}>принять игру</strong> и{" "}
          <strong className={th.text}>пикнуть/зафиксировать чемпиона</strong>.
        </p>

        {/* Scannable QR Code */}
        <div className="flex justify-center">
          <div className="p-3 rounded-2xl bg-white border border-black/15 shadow-sm">
            <svg
              width={168}
              height={168}
              viewBox={`0 0 ${qr.length + 4} ${qr.length + 4}`}
              shapeRendering="crispEdges"
            >
              <rect width={qr.length + 4} height={qr.length + 4} fill="#FFFFFF" />
              {qr.map((row, r) =>
                row.map((on, c) =>
                  on ? <rect key={`${r}-${c}`} x={c + 2} y={r + 2} width={1} height={1} fill="#111827" /> : null
                )
              )}
            </svg>
          </div>
        </div>

        {remoteInfo?.token && (
          <div className={`flex items-center justify-center gap-1.5 text-[12px] font-bold ${th.allyColor}`}>
            <ShieldCheck className="w-4 h-4" /> Защищено токеном сессии:{" "}
            <span className="font-mono">{remoteInfo.token}</span>
          </div>
        )}

        <div
          className={`p-3.5 rounded-xl ${th.insetBg} border ${th.borderStrong} flex items-center justify-between gap-2`}
        >
          <span className={`font-mono text-[13px] font-extrabold ${th.accentText} select-all truncate`}>
            {url}
          </span>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(url);
              setCopiedRemote(true);
              setTimeout(() => setCopiedRemote(false), 2000);
            }}
            className={`px-3 py-1.5 rounded-lg text-[12px] font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0 ${th.accent}`}
          >
            <Copy className="w-3.5 h-3.5" /> {copiedRemote ? "Скопировано!" : "Копировать"}
          </button>
        </div>

        <div className={`text-[12px] ${th.muted}`}>
          Если с телефона не открывается — проверь, что Windows Defender Firewall не блокирует
          порт <span className="font-mono font-bold">{remoteInfo?.port || 17890}</span> в локальной
          сети.
        </div>
      </div>
    </div>
  );
}
