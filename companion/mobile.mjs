const element = (id) => document.getElementById(id);
const status = element("status");
const board = element("draft");
const join = new URLSearchParams(location.hash.slice(1)).get("join");
if (location.hash) history.replaceState(null, "", location.pathname);

function render(data) {
  if (!data) {
    status.textContent = "Подключено · ждём состояние рабочего пространства";
    board.hidden = true;
    return;
  }
  status.textContent = "Подключено · данные Desktop";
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
      status.textContent = "Доступ завершён или отозван. Запросите новую ссылку.";
      board.hidden = true;
      return;
    }
    if (!response.ok) throw new Error("state");
    render(await response.json());
  } catch {
    status.textContent = "Связь потеряна · повторное подключение";
    board.hidden = true;
  }
  setTimeout(() => void observe(key), 2200);
}

if (join) {
  status.textContent = "Проверяем приглашение…";
  try {
    const response = await api("/api/redeem", join, "POST");
    if (!response.ok) throw new Error("invite");
    const { token } = await response.json();
    void observe(token);
  } catch {
    status.textContent = "Приглашение недоступно. Запросите новую ссылку на Desktop.";
  }
}
