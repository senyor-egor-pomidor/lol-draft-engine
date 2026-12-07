import { useEffect, useState } from "react";

const fragment = new URLSearchParams(location.hash.slice(1));
const admin = fragment.get("desktop");
const local = location.origin === "http://127.0.0.1:17301";
if (local && admin) history.replaceState(null, "", location.pathname + location.search);

export const companionAdmin = {
  available: Boolean(local && admin),
  async request(action: string, data: object = {}, signal?: AbortSignal) {
    if (!local || !admin) throw new Error("Сервис компаньона не подключён.");
    const response = await fetch(`/desktop/${action}`, {
      method: "POST", headers: { Authorization: `Bearer ${admin}`, "Content-Type": "application/json" },
      body: JSON.stringify(data), signal,
    });
    if (!response.ok) throw new Error("Desktop не получил подтверждение сервиса.");
    return response.json();
  },
};

export function CompanionPanel() {
  const [grant, setGrant] = useState<{ link: string; expires: number } | null>(null);
  const [status, setStatus] = useState("Нет подключённых телефонов");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!companionAdmin.available) return;
    let active = true;
    const controller = new AbortController();
    const update = async () => {
      try {
        const data = await companionAdmin.request("status", {}, controller.signal);
        if (!active) return;
        setStatus(data.connected ? "Телефон подключён · только просмотр" : data.pending ? "Ожидается подключение телефона" : "Нет подключённых телефонов");
        if (!data.pending) setGrant(null);
        setError("");
      } catch {
        if (active) setError("Сервис недоступен.");
      }
    };
    void update();
    const timer = setInterval(update, 2500);
    return () => { active = false; clearInterval(timer); controller.abort(); };
  }, []);
  const act = async (action: "issue" | "revoke") => {
    setBusy(true);
    setError("");
    try {
      const result = await companionAdmin.request(action);
      setGrant(action === "issue" ? result : null);
      setStatus(action === "issue" ? "Ожидается подключение телефона" : "Доступ отозван");
    } catch (reason) { setError(String(reason)); }
    finally { setBusy(false); }
  };
  return <section className="draft-pairing" aria-label="Подключение телефона">
    {companionAdmin.available ? <>
      <p role="status">{status}</p>
      <button type="button" disabled={busy} onClick={() => void act("issue")}>Разрешить просмотр на телефоне</button>
      <button type="button" disabled={busy} onClick={() => void act("revoke")}>Отозвать доступ</button>
      {grant && <label>Одноразовая ссылка действует две минуты
        <input readOnly value={grant.link} onFocus={(event) => event.target.select()} />
      </label>}
      {error && <p className="draft-error" role="alert">{error}</p>}
    </> : <p>Для подключения телефона откройте Desktop через локальный HTTPS-компаньон. Инструкция находится в README.</p>}
  </section>;
}
