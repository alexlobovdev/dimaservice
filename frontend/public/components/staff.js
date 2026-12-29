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
import { tyumenDate, carKey } from "./order-utils.js";
import { date } from "./vehicle-overview.js";
import { staffCalendar } from "./staff-calendar.js";
let tab = 0;
export let data;
let invite = new URLSearchParams(location.hash.slice(1)).get("invite");
if (master && invite) history.replaceState(null, "", "/master");
export async function login() {
  document.body.classList.toggle("staff-workspace", master);
  document.body.classList.remove("staff-authenticated");
  if (master) {
    document.querySelector("header .logo").href = "/master";
    const account = document.querySelector("header .account");
    account.href = "/master";
    account.querySelector("span").textContent = "Мастерская";
    account.setAttribute("aria-label", "Кабинет мастера");
  }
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
  if (master) document.body.classList.add("staff-authenticated");
  const navigation = [["calendar-days", "Записи", "Приёмка и работа"], ["car-front", "Автомобили", "Карточки и история"], ["contact-round", "Клиенты", "Контакты и визиты"], ["calendar-range", "Календарь", "Расписание по дням"]];
  main.innerHTML = master ? `<div class="staff-shell">
    <aside class="staff-sidebar"><div class="staff-space"><span class="staff-kicker">РАБОЧЕЕ ПРОСТРАНСТВО</span><b>Мастерская</b><small>Тюмень · Паровозная, 8</small></div>
    <nav class="staff-navigation" aria-label="Разделы мастерской">${navigation.map(([glyph, title, subtitle], i) => `<button type="button" data-staff-tab="${i}" aria-current="${i === tab ? "page" : "false"}">${icon(glyph)}<span><b>${title}</b><small>${subtitle}</small></span>${i === 0 ? `<em>${visits.filter(v => !["Выполнена", "Отменена"].includes(v.status)).length}</em>` : ""}</button>`).join("")}</nav>
    <div class="staff-profile">${icon("circle-user-round")}<div><b>${esc(data.master?.name || "Мастер сервиса")}</b><small>Кабинет мастера</small></div><button type="button" id="exit" aria-label="Выйти из кабинета">${icon("log-out")}</button></div></aside>
    <section class="staff-content"><div class="staff-page-heading"><div><span class="staff-kicker">${esc(date(tyumenDate()))} · время Тюмени</span><h1>${["Записи в сервис", "Автомобили", "Клиенты", "Календарь записей"][tab]}</h1><p>${["Визиты, автомобили и документы — всё для работы с клиентом.", "Характеристики, обслуживание и полная история автомобиля.", "Контакты клиентов и история обращений в сервис.", "Выберите день, посмотрите загрузку и запишите клиента."][tab]}</p></div></div><output id="staff-message" role="status"></output><div id="items"></div></section></div>` :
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
  document.querySelectorAll(".tabs button, [data-staff-tab]").forEach(
    (b, i) =>
      (b.onclick = () => {
        tab = i;
        if (master) admin();
        else update("manage", {});
      }),
  );
  const items = $("#items");
  if (tab === 3 && master) staffCalendar(items, visits);
  else if (tab === 5) team(items);
  else if (tab === 0) {
    visitList(items, visits);
  } else if (tab === 1) {
    vehicleSearch(items);
  } else if (tab === 4) {
    settings(items);
    providerSettings(items, data);
  } else if (tab === 2 && master) {
    items.innerHTML = `<div class="staff-search"><label>${icon("search")}<input type="search" aria-label="Поиск клиентов" placeholder="Имя, телефон или автомобиль"></label><span>${clients.length} в базе сервиса</span></div><div class="staff-clients"></div>`;
    const renderClients = () => {
      const q = items.querySelector("input").value.toLowerCase().replace(/[\s()+-]/g, "");
      items.querySelector(".staff-clients").innerHTML = clients.flatMap(phone => {
        const rows = visits.filter(v => v.phone === phone);
        if (!rows.map(v => [v.name, v.phone, v.car, carKey(v)].join(" ")).join(" ").toLowerCase().replace(/[\s()+-]/g, "").includes(q)) return [];
        return [`<section class="staff-client"><div class="staff-client-heading"><span class="staff-avatar">${esc(rows[0].name?.slice(0, 1) || "К")}</span><div><h2>${esc(rows[0].name)}</h2><a href="tel:${esc(phone)}">${esc(phone)}</a></div><span class="staff-count">Визитов: ${rows.length}</span></div>${[...rows].sort((a,b)=>b.slot.localeCompare(a.slot)).map(v => `<div class="staff-client-visit"><small>${esc(date(v.slot))} · ${esc(v.slot.slice(11,16))}</small><b>${esc(v.car)} <span>${esc(carKey(v))}</span></b><p>${esc(v.service)}</p><span class="staff-status" data-status="${esc(v.status)}">${esc(v.status)}</span></div>`).join("")}</section>`];
      }).join("") || `<div class="staff-empty">${icon("contact-round")}<h3>${q ? "Клиент не найден" : "Клиентов пока нет"}</h3><p>${q ? "Попробуйте другое имя, телефон или автомобиль." : "Контакты появятся после первой записи в сервис."}</p></div>`;
      paint();
    };
    items.querySelector("input").oninput = renderClients;
    renderClients();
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
