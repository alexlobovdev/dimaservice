const $ = (s) => document.querySelector(s),
  main = $("main"),
  modal = $("dialog"),
  icon = (n) => '<i data-lucide="' + n + '"></i>',
  paint = () => lucide.createIcons(),
  esc = (s) =>
    String(s ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll('"', "&quot;");
export const route = location.pathname.replace(/\/+$/, "") || "/";
const master = route === "/master",
  staff = master || route === "/admin";
export let key = staff ? "" : sessionStorage.getItem("client") || "";
export function setStaffKey(value) {
  key = value;
}
async function api(url, b, token = key) {
  const r = await fetch(
    "/api/" + url,
    b
      ? {
          method: "POST",
          headers: {
            "X-Role": master ? "master" : "admin",
            "Content-Type": "application/json",
            Authorization: "Bearer " + token,
          },
          body: JSON.stringify(b),
        }
      : {},
  ).catch(() => {
    throw Error("Нет связи с сервером. Попробуйте ещё раз.");
  });
  if (!r.ok) {
    const messages = {
      401:
        staff && !master
          ? "Проверьте ключ администратора."
          : "Сеанс завершён. Войдите в кабинет снова.",
      404: "Данные не найдены. Заполните поля вручную.",
      409: url.startsWith("workshop/")
        ? "Данные уже изменились или номер и VIN принадлежат разным карточкам. Откройте карточку заново."
        : "Время уже занято. Выберите другое.",
      422:
        url === "book"
          ? "Проверьте телефон и автомобиль. Номер указывайте с регионом, VIN — 17 символов."
          : "Проверьте заполнение полей.",
      429: "Слишком много запросов. Попробуйте позже.",
      503: "Источник данных недоступен. Заполните поля вручную.",
    };
    throw Object.assign(
      Error(messages[r.status] || "Ошибка сервера. Попробуйте ещё раз."),
      { status: r.status },
    );
  }
  return r.json();
}
function show(html) {
  modal.className = "";
  modal.innerHTML =
    '<button class="close" aria-label="Закрыть">' +
    icon("x") +
    "</button>" +
    html;
  modal.setAttribute(
    "aria-label",
    modal.querySelector("h2")?.textContent || "Онлайн-запись",
  );
  $(".close").onclick = () => modal.close();
  if (!modal.open) modal.showModal();
  paint();
}
const field = (label, k, value = "", extra = "") =>
  "<label>" +
  label +
  '<input name="' +
  k +
  '" value="' +
  esc(value) +
  '" maxlength="150" ' +
  extra +
  "></label>";
function setSession(token = "") {
  key = token;
  if (token) sessionStorage.setItem("client", token);
  else sessionStorage.removeItem("client");
}
export {
  $,
  main,
  modal,
  icon,
  paint,
  esc,
  master,
  staff,
  api,
  show,
  field,
  setSession,
};

export function passwordToggle() {
  const eye = $("#eye"),
    input = $('input[name="password"]');
  eye.onclick = () => {
    input.type = input.type === "password" ? "text" : "password";
    eye.setAttribute(
      "aria-label",
      input.type === "password" ? "Показать пароль" : "Скрыть пароль",
    );
    eye.innerHTML = icon(input.type === "password" ? "eye" : "eye-off");
    paint();
  };
}
