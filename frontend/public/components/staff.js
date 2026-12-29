import { team } from "./team.js";
import { passwordToggle, icon } from "./core.js";
import { providerSettings } from "./reports.js";
import {
  $,
  main,
  modal,
  esc,
  api,
  paint,
  field,
  show,
  master,
  key,
  setStaffKey,
} from "./core.js";
import { visitList } from "./visits.js";
import { vehicleSearch } from "./vehicles.js";
import { settings } from "./documents.js";
let tab = 0;
export let data;
let invite = new URLSearchParams(location.hash.slice(1)).get("invite");
if (master && invite) history.replaceState(null, "", "/master");
export async function login() {
  setStaffKey("");
  data = null;
  tab = 0;
  $("#start").textContent = "Услуги";
  modal.replaceChildren();
  const remembered = master && sessionStorage.getItem("master");
  if (remembered && !invite) {
    try {
      data = await api("manage", {}, remembered);
      setStaffKey(remembered);
      $("#start").textContent = "Новая запись";
      return admin();
    } catch (err) {
      if (err.status === 401) sessionStorage.removeItem("master");
    }
  }
  const activate = master && !!invite;
  const title = activate
    ? "Создайте пароль"
    : master
      ? "Кабинет мастера"
      : "Администратор";
  main.innerHTML = `<form class="panel auth"><h2>${title}</h2>
    ${
      master
        ? `<p class="muted">${activate ? "Введите почту из приглашения и задайте пароль для входа." : "Первый вход и восстановление пароля — по ссылке от администратора сервиса."}</p>
    ${field("Электронная почта", "email", "", 'type="email" autocomplete="username" required placeholder="mail@example.ru"')}`
        : ""
    }
    <div class="password">${field(master ? "Пароль" : "Ключ администратора", "password", "", `type="password" required ${master ? 'minlength="8"' : ""} autocomplete="${activate ? "new" : "current"}-password" placeholder="${activate ? "Не меньше 8 символов" : master ? "Введите пароль" : "Введите ключ"}"`)}
    <button type="button" id="eye" aria-label="Показать пароль">${icon("eye")}</button></div>
    <output role="alert"></output><button type="submit">${activate ? "Установить пароль и войти" : "Войти"}</button>
    ${activate ? '<a href="/master">Вернуться ко входу</a>' : master ? '<a class="staff-link" href="/client">Кабинет клиента →</a>' : ""}</form>`;
  paint();
  passwordToggle();
  const form = main.querySelector("form");
  if (master) form.elements.password.maxLength = 72;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    const values = Object.fromEntries(new FormData(form));
    try {
      const credential = master
        ? (
            await api(
              "staff/" + (activate ? "activate" : "login"),
              { ...values, invite },
              "",
            )
          ).token
        : values.password;
      if (master) {
        sessionStorage.setItem("master", credential);
        invite = null;
      }
      data = await api("manage", {}, credential);
      setStaffKey(credential);
      $("#start").textContent = "Новая запись";
      admin();
    } catch (err) {
      if (master && activate && !invite) return login();
      form.querySelector("output").textContent =
        master && err.status === 401
          ? activate
            ? "Проверьте почту. Если ссылка устарела, администратор может создать новую."
            : "Проверьте почту и пароль."
          : err.message;
      submit.disabled = false;
    }
  };
}
async function logout() {
  if (master) {
    try {
      await api("staff/logout", {});
    } catch (err) {
      if (err.status !== 401)
        return alert("Не удалось завершить сеанс. Повторите выход.");
    }
    sessionStorage.removeItem("master");
  }
  login();
}
let pending = 0;
export async function update(url, b) {
  const id = ++pending;
  try {
    const result = await api(url, b);
    if (!key || id !== pending) return;
    data = result;
    modal.close();
    admin();
  } catch (err) {
    if (!key || id !== pending) return;
    if (err.status === 401 && master) {
      sessionStorage.removeItem("master");
      return login();
    }
    alert(err.message);
    admin();
  }
}
export function admin() {
  const visits = data.visits,
    clients = [...new Set(visits.map((v) => v.phone))];
  main.innerHTML =
    '<div class="heading"><h2>' +
    (master ? "Записи мастера" : "Управление") +
    '</h2><button id="exit">Выйти</button></div><div class="tabs">' +
    (master
      ? ["Записи", "Автомобили", "Клиенты"]
      : ["Записи", "Автомобили", "Клиенты", "Услуги", "Реквизиты", "Мастера"]
    )
      .map(
        (t, i) =>
          '<button class="' + (i === tab ? "" : "off") + '">' + t + "</button>",
      )
      .join("") +
    "</div>" +
    (master
      ? ""
      : "<p>Уведомления · " +
        (data.channels.join(", ") || "не подключены") +
        " · Ошибок доставки " +
        data.failed +
        "</p>") +
    '<div id="items"></div>';
  $("#exit").onclick = logout;
  document.querySelectorAll(".tabs button").forEach(
    (b, i) =>
      (b.onclick = () => {
        tab = i;
        update("manage", {});
      }),
  );
  const items = $("#items");
  if (tab === 5) team(items);
  else if (tab === 0) {
    visitList(items, visits);
  } else if (tab === 1) {
    vehicleSearch(items);
  } else if (tab === 4) {
    settings(items);
    providerSettings(items, data);
  } else if (tab === 2)
    items.innerHTML =
      clients
        .map((phone) => {
          const rows = visits.filter((v) => v.phone === phone);
          return (
            "<article><div><b>" +
            esc(rows[0].name) +
            ' · <a href="tel:' +
            phone +
            '">' +
            phone +
            "</a></b>" +
            rows
              .map(
                (v) =>
                  "<p>" +
                  v.slot +
                  " · " +
                  esc(v.car) +
                  " · " +
                  esc(v.service) +
                  " · " +
                  v.status +
                  "</p>",
              )
              .join("") +
            "</div></article>"
          );
        })
        .join("") || "Клиентов пока нет";
  else {
    items.innerHTML =
      "<button>Добавить услугу</button>" +
      data.services
        .map(
          (s) =>
            "<article>" +
            esc(s.title) +
            " · " +
            esc(s.price) +
            (s.active ? "" : " · Скрыта") +
            "<button>Изменить</button></article>",
        )
        .join("");
    items.querySelectorAll("button").forEach(
      (b, i) =>
        (b.onclick = () => {
          const s = data.services[i - 1] || { active: true };
          show(
            "<h2>Услуга</h2><form>" +
              field("Название", "title", s.title, "required") +
              field("Категория", "category", s.category, "required") +
              field(
                "Минуты",
                "minutes",
                s.minutes || 60,
                'type="number" min="1" max="600" required',
              ) +
              '<label>Условия<textarea name="details">' +
              esc(s.details) +
              "</textarea></label>" +
              field("Цена с валютой", "price", s.price) +
              '<label><input type="checkbox" name="active" ' +
              (s.active ? "checked" : "") +
              "> Показывать в каталоге</label><button>Сохранить</button></form>",
          );
          $("dialog form").onsubmit = (e) => {
            e.preventDefault();
            update("service", {
              id: s.id,
              ...Object.fromEntries(new FormData(e.target)),
            });
          };
        }),
    );
  }
  paint();
}
