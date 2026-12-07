const element = (id) => document.getElementById(id);
const status = element("status");
const connection = element("connection");
const board = element("draft");
const join = new URLSearchParams(location.hash.slice(1)).get("join");
if (location.hash) history.replaceState(null, "", location.pathname);

export const connectionCopy = {
  waiting: ["Ожидание приглашения", "На ПК откройте «Компаньон», разрешите просмотр и отправьте одноразовую ссылку на телефон."],
  checking: ["Проверяем разрешение", "Ссылка проверяется защищённым сервисом на ПК."],
  connected: ["Просмотр подключён", "Ходы обновляются по данным ручного драфта на ПК."],
  stale: ["Ждём данные драфта", "Оставьте вкладку «Драфт» открытой на ПК."],
  lost: ["Связь потеряна", "Проверьте Wi-Fi. Телефон попробует подключиться снова."],
  expired: ["Время сессии истекло", "Запросите новое приглашение на ПК."],
  revoked: ["Доступ отозван", "Владелец закрыл просмотр. Для повторного входа нужно новое разрешение."],
  invalid: ["Доступ недоступен", "Откройте новое приглашение, выданное на ПК."],
};

function showConnection(state) {
  const [title, guidance] = connectionCopy[state];
  connection.dataset.state = state;
  status.textContent = title;
  element("instruction").textContent = guidance;
  if (state !== "connected") board.hidden = true;
}

function render(data) {
  if (!data) {
    showConnection("stale");
    return;
  }
  showConnection("connected");
  element("draft").dataset.side = data.side ?? "";
  element("phase").textContent = data.phase;
  element("turn").textContent = data.side ? (data.side === "blue" ? "Синяя команда" : "Красная команда") + (data.kind === "ban" ? " · бан" : " · пик") : "Выбор завершён";
  element("progress").textContent = data.step + " из 20 действий записано";
  for (const side of ["blue", "red"]) {
    element(side).replaceChildren(...Array.from({ length: 5 }, (_, i) => {
      const row = document.createElement("li");
      row.textContent = data[side][i] ?? "Свободный слот";
      return row;
    }));
    const bans = data[side + "Bans"];
    element(side + "Bans").textContent = bans.length ? "Баны · " + bans.join(", ") : "Банов пока нет";
  }
  board.hidden = false;
}

async function api(path, key, method = "GET") {
  return fetch(path, { method, headers: { Authorization: "Bearer " + key }, cache: "no-store", signal: AbortSignal.timeout(4500) });
}

async function observe(key) {
  try {
    const response = await api("/api/state", key);
    if (response.status === 401) {
      const { reason } = await response.json();
      showConnection(reason === "expired" || reason === "revoked" ? reason : "invalid");
      return;
    }
    if (!response.ok) throw new Error("state");
    render(await response.json());
  } catch {
    showConnection("lost");
  }
  setTimeout(() => void observe(key), 2200);
}

if (join) {
  showConnection("checking");
  try {
    const response = await api("/api/redeem", join, "POST");
    if (response.status === 401) showConnection("invalid");
    else if (!response.ok) showConnection("lost");
    else {
      const { token } = await response.json();
      void observe(token);
    }
  } catch {
    showConnection("lost");
  }
}
