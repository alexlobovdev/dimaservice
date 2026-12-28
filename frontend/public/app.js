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
const master = location.pathname === "/master",
  staff = master || location.pathname === "/admin";
let key = staff ? "" : sessionStorage.getItem("client") || "",
  data,
  tab = 0;
async function api(url, b) {
  const r = await fetch(
    "/api/" + url,
    b
      ? {
          method: "POST",
          headers: {
            "X-Role": master ? "master" : "admin",
            "Content-Type": "application/json",
            Authorization: "Bearer " + key,
          },
          body: JSON.stringify(b),
        }
      : {},
  );
  if (!r.ok)
    throw Error(
      r.status === 409
        ? "Время уже занято. Выберите другое."
        : r.status === 401
          ? "Неверный ключ"
          : r.status === 429
            ? "Слишком много заявок"
            : "Проверьте поля, номер телефона и доступность времени",
    );
  return r.json();
}
function show(html) {
  modal.innerHTML =
    '<button class="close" aria-label="Закрыть">' +
    icon("x") +
    "</button>" +
    html;
  $(".close").onclick = () => modal.close();
  modal.showModal();
  paint();
}
const names = [
  "scan-line",
  "settings-2",
  "disc-3",
  "wrench",
  "cog",
  "thermometer-snowflake",
  "fuel",
  "wind",
  "zap",
  "circle-dot",
];
function cards(list) {
  return list
    .map(
      (s) =>
        '<button class="line" data-book="' +
        s.id +
        '"><span>' +
        esc(s.title) +
        "<small>" +
        s.minutes +
        " мин.</small></span><b>" +
        (esc(s.price) || "Цена по запросу") +
        "</b>" +
        icon("chevron-right") +
        "</button>",
    )
    .join("");
}
async function home() {
  data = await api("catalog");
  main.innerHTML = `<section id="diagnosis"><label>${icon("scan-line")} Диагностика автомобиля</label><h1>Не знаете,<br>что с машиной?</h1><p>Опишите, что вас беспокоит. Проверим<br> автомобиль и найдём причину.</p><button data-book="0">Записаться на диагностику ${icon("arrow-right")}</button></section>
<div class="heading" id="services"><h2>Услуги автосервиса</h2><label class="search">${icon("search")}<input placeholder="Найти услугу" type="search"></label></div>
<div class="grid"></div><footer>© DimaService <a href="/master">Мастер</a> <a href="/admin">Администратор</a></footer>`;
  const categories = [...new Set(data.services.map((s) => s.category))];
  const filter = () => {
    const q = $(".search input").value.trim().toLowerCase();
    $(".grid").innerHTML = q
      ? '<div class="results">' +
        (cards(
          data.services.filter((s) =>
            (s.title + " " + s.category).toLowerCase().includes(q),
          ),
        ) || "Услуга не найдена") +
        "</div>"
      : categories
          .map(
            (c, i) =>
              '<button class="card">' +
              icon(names[i] || "wrench") +
              icon("arrow-up-right") +
              "<strong>" +
              esc(c) +
              "</strong><small>" +
              data.services.filter((s) => s.category === c).length +
              " " +
              plural(data.services.filter((s) => s.category === c).length) +
              "</small></button>",
          )
          .join("");
    document
      .querySelectorAll(".card")
      .forEach(
        (b, i) =>
          (b.onclick = () =>
            show(
              "<h2>" +
                esc(categories[i]) +
                "</h2><small>Ориентировочные цены за работу</small>" +
                cards(
                  data.services.filter((s) => s.category === categories[i]),
                ),
            )),
      );
    paint();
  };
  function plural(n) {
    return n % 100 >= 11 && n % 100 <= 14
      ? "услуг"
      : n % 10 === 1
        ? "услуга"
        : [2, 3, 4].includes(n % 10)
          ? "услуги"
          : "услуг";
  }
  $(".search input").oninput = filter;
  filter();
  if (location.hash === "#services") $("#services").scrollIntoView();
  if (location.hash === "#diagnosis") book(0);
}
function choose() {
  show(
    '<h2>Онлайн-запись</h2><button data-book="0">Диагностика автомобиля</button><h3>Или выберите услугу</h3><div class="choices">' +
      data.services
        .map(
          (s) =>
            '<button data-book="' +
            s.id +
            '">' +
            esc(s.title) +
            icon("chevron-right") +
            "</button>",
        )
        .join("") +
      "</div>",
  );
}
$("#start").onclick = async () => {
  if (staff) location.href = "/#services";
  else {
    data = await api("catalog");
    choose();
  }
};
document.onclick = (e) => {
  const b = e.target.closest("[data-book]");
  if (b) book(+b.dataset.book);
};
window.onhashchange = () => {
  if (location.hash === "#diagnosis") book(0);
};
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
async function book(id) {
  const fresh = await api("catalog?id=" + id),
    s = fresh.services.find((s) => s.id === id);
  if (id && !s) return show("Услуга недоступна");
  if (!fresh.slots.length) return show("На ближайшие 30 дней мест нет");
  show(`<h2>${esc(s?.title || "Диагностика")}</h2><small>${esc(s?.price || "Цена по запросу")} · около ${s?.minutes || 60} мин. ${esc(s?.details)}</small>
<form><div class="row"><label>Дата<select id="date"></select></label><label>Время (МСК)<select name="slot" required></select></label></div>
${field("Автомобиль", "car", "", 'required placeholder="Марка и модель"')}
<label>${id ? "Комментарий" : "Что беспокоит?"}<textarea name="note" maxlength="500" placeholder="Например, стук при повороте"></textarea></label>
<div class="row">${field("Имя", "name", "", 'required autocomplete="name"')}${field("Телефон", "phone", "", 'required type="tel" autocomplete="tel" placeholder="+7"')}</div>
<small>Мастер свяжется с вами для подтверждения записи.</small><output></output><button>Отправить заявку ${icon("arrow-right")}</button></form>`);
  const date = $("#date"),
    f = $("dialog form");
  function fill(slots) {
    date.replaceChildren(
      ...[...new Set(slots.map((x) => x.slice(0, 10)))].map(
        (d) =>
          new Option(
            new Date(d + "T12:00").toLocaleDateString("ru", {
              weekday: "short",
              day: "numeric",
              month: "short",
            }),
            d,
          ),
      ),
    );
    date.onchange = () =>
      f.elements.slot.replaceChildren(
        ...slots
          .filter((x) => x.startsWith(date.value))
          .map((x) => new Option(x.slice(11), x)),
      );
    date.onchange();
  }
  fill(fresh.slots);
  f.onsubmit = async (e) => {
    e.preventDefault();
    $("form button").disabled = true;
    try {
      const r = await api("book", {
        id,
        ...Object.fromEntries(new FormData(f)),
      });
      if (r.token) {
        key = r.token;
        sessionStorage.setItem("client", key);
      }
      show(
        "<h2>Заявка №" +
          r.id +
          " принята</h2><p>" +
          esc(f.elements.slot.value) +
          " МСК · Ожидайте подтверждения мастера.</p>" +
          (r.token
            ? "<p>Сохраните код для входа в кабинет</p><code>" +
              esc(key) +
              "</code>"
            : "") +
          (r.links.length ? "Получать уведомления о записи" : "") +
          r.links
            .map(
              ([k, url]) =>
                '<p><a class="btn" href="' +
                esc(url) +
                '" target="_blank" rel="noopener">Подключить ' +
                (k === "tg" ? "Telegram" : "MAX") +
                "</a></p>",
            )
            .join("") +
          '<button id="done">Готово</button>',
      );
      $("#done").onclick = () => {
        modal.close();
        if (location.pathname === "/client") client();
      };
    } catch (err) {
      $("output").textContent = err.message;
      $("form button").disabled = false;
      if (err.message.includes("занято"))
        fill((await api("catalog?id=" + id)).slots);
    }
  };
}
function login() {
  key = "";
  main.innerHTML =
    '<form class="panel"><h2>' +
    (master ? "Кабинет мастера" : "Администратор") +
    "</h2>" +
    field("Ключ доступа", "password", "", 'type="password" required') +
    "<output></output><button>Войти</button></form>";
  paint();
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    key = e.target.password.value;
    try {
      data = await api("manage", {});
      admin();
    } catch (err) {
      $("output").textContent = err.message;
    }
  };
}
async function update(url, b) {
  try {
    data = await api(url, b);
    modal.close();
    admin();
  } catch (err) {
    alert(err.message);
    admin();
  }
}
function admin() {
  const visits = data.visits,
    clients = [...new Set(visits.map((v) => v.phone))];
  main.innerHTML =
    '<div class="heading"><h2>' +
    (master ? "Записи мастера" : "Управление") +
    '</h2><button id="exit">Выйти</button></div><div class="tabs">' +
    (master ? ["Обновить"] : ["Записи", "Услуги", "Клиенты"])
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
    items.innerHTML =
      visits
        .map(
          (v) =>
            `<article><div><b>№${v.id} · ${v.slot} МСК · ${esc(v.service)} · ${v.minutes} мин.</b><p>${esc(v.name)} · <a href="tel:${v.phone}">${v.phone}</a> · ${esc(v.car)}</p>${esc(v.note)}</div><select data-id="${v.id}">${["Новая", "Подтверждена", "Выполнена", "Отменена"].map((x) => "<option " + (v.status === x ? "selected" : "") + ">" + x + "</option>").join("")}</select></article>`,
        )
        .join("") || "Записей пока нет";
    items.onchange = (e) =>
      update("status", { id: +e.target.dataset.id, status: e.target.value });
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
if (staff) login();
else if (location.pathname === "/client") client();
else
  home().catch(
    () =>
      (main.textContent = "Не удалось загрузить каталог. Обновите страницу."),
  );
async function client(mode = "login") {
  if (key) {
    try {
      const profile = await api("client/history", {});
      main.innerHTML =
        '<div class="heading"><h2>Мои записи</h2><button id="exit">Выйти</button></div><p>' +
        esc(profile.email || "Гостевой кабинет") +
        "</p>" +
        (profile.email
          ? ""
          : "<details><summary>Код для повторного входа</summary><code>" +
            esc(key) +
            "</code></details>") +
        (profile.visits
          .map(
            (v) =>
              "<article><div><small>№" +
              v.id +
              " · " +
              v.slot +
              " МСК</small><h3>" +
              esc(v.service) +
              "</h3>" +
              esc(v.car) +
              " · " +
              v.minutes +
              " мин.</div><b>" +
              v.status +
              "</b></article>",
          )
          .join("") || "<article>Записей пока нет</article>") +
        '<button id="again">Записаться на сервис</button>';
      $("#exit").onclick = async () => {
        await api("client/logout", {});
        key = "";
        sessionStorage.removeItem("client");
        client();
      };
      $("#again").onclick = () => $("#start").click();
      paint();
      return;
    } catch {
      key = "";
      sessionStorage.removeItem("client");
    }
  }
  main.innerHTML =
    '<form class="panel"><h2>Кабинет клиента</h2><div class="tabs">' +
    ["login", "register", "code"]
      .map(
        (x, i) =>
          '<button type="button" data-mode="' +
          x +
          '" class="' +
          (mode === x ? "" : "off") +
          '">' +
          ["Вход", "Регистрация", "По коду"][i] +
          "</button>",
      )
      .join("") +
    "</div>" +
    (mode === "code"
      ? field("Код из заявки", "code", "", "required")
      : field("Электронная почта", "email", "", 'type="email" required') +
        field(
          "Пароль от 8 символов",
          "password",
          "",
          'type="password" minlength="8" maxlength="72" required',
        )) +
    "<output></output><button>" +
    (mode === "register" ? "Создать аккаунт" : "Войти") +
    '</button><a href="/master">Вход для мастера →</a></form>';
  paint();
  document
    .querySelectorAll("[data-mode]")
    .forEach((b) => (b.onclick = () => client(b.dataset.mode)));
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.target));
    try {
      if (mode === "code") {
        key = values.code.trim();
        await api("client/history", {});
      } else key = (await api("client/" + mode, values)).token;
      sessionStorage.setItem("client", key);
      client();
    } catch {
      key = "";
      $("output").textContent =
        mode === "register"
          ? "Проверьте почту. Возможно, аккаунт уже есть."
          : "Проверьте данные входа.";
    }
  };
}
