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
export function login() {
  setStaffKey("");
  data = null;
  tab = 0;
  $("#start").textContent = "Услуги";
  modal.replaceChildren();
  main.innerHTML =
    '<form class="panel"><h2>' +
    (master ? "Кабинет мастера" : "Администратор") +
    "</h2>" +
    field("Ключ доступа", "password", "", 'type="password" required') +
    "<output></output><button>Войти</button></form>";
  paint();
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    const credential = e.target.password.value;
    try {
      data = await api("manage", {}, credential);
      setStaffKey(credential);
      $("#start").textContent = "Новая запись";
      admin();
    } catch (err) {
      $("output").textContent = err.message;
    }
  };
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
      : ["Записи", "Автомобили", "Клиенты", "Услуги", "Реквизиты"]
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
  $("#exit").onclick = login;
  document.querySelectorAll(".tabs button").forEach(
    (b, i) =>
      (b.onclick = () => {
        tab = i;
        update("manage", {});
      }),
  );
  const items = $("#items");
  if (tab === 0) {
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
