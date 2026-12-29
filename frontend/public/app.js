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
  tab = 0,
  bookingRequest = 0;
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
      401: staff
        ? "Проверьте ключ доступа."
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
function matches(service, query) {
  const normalize = (value) => value.toLowerCase().replaceAll("ё", "е");
  const source = normalize([service.title, service.category].join(" "));
  const synonyms = {
    ходов: "подвеск",
    диагностик: "проверка",
    охлажден: "печка",
    масла: "масло",
    автоэлектр: "электрика",
    ошипов: "шипы",
    грм: "газораспределение",
    кпп: "коробка",
  };
  const extras = Object.entries(synonyms)
    .filter(([root]) => source.includes(root))
    .map(([, word]) => word);
  const text = [source, ...extras].join(" ");
  return normalize(query.trim())
    .split(/\s+/)
    .every((w) => {
      const stem = w.length > 3 ? w.replace(/[аеиоуыэюяьй]+$/, "") : w;
      return w === "то" ? /(^| )то( |$)/.test(source) : text.includes(stem);
    });
}
function home() {
  paint();
  if (!$(".grid")) return;
  if ($("#hero-start")) $("#hero-start").onclick = () => $("#start").click();
  const initial = $(".grid").innerHTML;
  const search = $(".search input");
  let list;
  const normalize = (s) => s.toLowerCase().replaceAll("ё", "е");
  search.oninput = async () => {
    list ??= api("catalog?list=1");
    let result;
    try {
      result = await list;
    } catch {
      list = null;
      $(".grid").innerHTML = initial;
      search.setCustomValidity("Поиск недоступен. Выберите раздел ниже.");
      search.reportValidity();
      return;
    }
    search.setCustomValidity("");
    const q = normalize(search.value.trim());
    $(".grid").innerHTML = q
      ? '<div class="results">' +
        (result.services
          .filter((s) => matches(s, q))
          .map(
            (s) =>
              '<a class="line" href="' +
              esc(s.url) +
              '"><span>' +
              esc(s.title) +
              "<small>" +
              s.minutes +
              " мин.</small></span><b>" +
              esc(s.price || "По запросу") +
              "</b>" +
              icon("chevron-right") +
              "</a>",
          )
          .join("") || "Услуга не найдена") +
        "</div>"
      : initial;
    paint();
  };
  if (location.hash === "#diagnosis") book(0);
}
let bookingServices = [];
function choose() {
  show(
    '<span class="eyebrow">ЗАПИСЬ В СЕРВИС</span><h2>С чего начнём?</h2><p class="muted">Выберите услугу — покажем свободное время с учётом длительности работ.</p><button class="diagnosis-choice" data-book="0">' +
      icon("scan-line") +
      "<span>Не знаю, что с машиной<small>Начать с диагностики</small></span>" +
      icon("arrow-right") +
      '</button><label class="service-search">Поиск услуги<input id="service-filter" type="search" placeholder="Например, масло или тормоза"></label><div class="choices">' +
      bookingServices
        .map(
          (s) =>
            '<button data-book="' +
            s.id +
            '">' +
            "<span>" +
            esc(s.title) +
            "<small>" +
            esc(s.price || "По запросу") +
            " · " +
            s.minutes +
            " мин.</small></span>" +
            icon("chevron-right") +
            "</button>",
        )
        .join("") +
      '</div><p id="no-services" class="muted" hidden>Ничего не найдено. Попробуйте другое название или выберите диагностику.</p>',
  );
  $("#service-filter").oninput = (e) => {
    const buttons = [...modal.querySelectorAll(".choices button")];
    buttons.forEach(
      (b, i) => (b.hidden = !matches(bookingServices[i], e.target.value)),
    );
    $("#no-services").hidden = buttons.some((b) => !b.hidden);
  };
}
$("#start").onclick = async () => {
  if (staff && !data) location.href = "/#services";
  else {
    const request = ++bookingRequest;
    show('<p role="status">Загружаем услуги…</p>');
    try {
      const catalog = await api("catalog");
      if (request !== bookingRequest || !modal.open) return;
      bookingServices = catalog.services;
      choose();
    } catch {
      if (request !== bookingRequest || !modal.open) return;
      show(
        '<h2>Не удалось загрузить услуги</h2><p>Проверьте соединение и попробуйте ещё раз.</p><button id="retry">Повторить</button>',
      );
      $("#retry").onclick = () => $("#start").click();
    }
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
const readableDate = (date) =>
  new Date(date + "T12:00:00").toLocaleDateString("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
async function book(id) {
  const request = ++bookingRequest;
  show('<p role="status">Ищем свободное время…</p>');
  let fresh;
  try {
    fresh = await api("catalog?id=" + id);
  } catch {
    if (request !== bookingRequest || !modal.open) return;
    show(
      '<h2>Не удалось загрузить календарь</h2><p>Проверьте соединение и попробуйте ещё раз.</p><button data-book="' +
        id +
        '">Повторить</button>',
    );
    return;
  }
  if (request !== bookingRequest || !modal.open) return;
  const s = fresh.services.find((s) => s.id === id);
  if (id && !s)
    return show(
      "<h2>Услуга недоступна</h2><p>Выберите другую услугу в каталоге.</p>",
    );
  const title = s?.title || "Диагностика автомобиля";
  show(`<span class="eyebrow">ОНЛАЙН-ЗАПИСЬ</span><h2>${esc(title)}</h2>
<div class="booking-meta"><span>${icon("clock-3")} Около ${s?.minutes || 60} мин.</span><b>${esc(s?.price || "Цена по запросу")}</b></div>
${s?.details ? `<p class="muted service-note">${esc(s.details)}</p>` : ""}
<ol class="booking-steps"><li aria-current="step"><span>1</span> Дата и время</li><li><span>2</span> Ваши данные</li></ol>
<form id="booking-form"><div id="schedule-step"><div class="schedule-layout"><div class="calendar-panel"><div class="calendar-nav"><button type="button" id="prev-month" aria-label="Предыдущий месяц">${icon("chevron-left")}</button><h3 id="calendar-month" aria-live="polite"></h3><button type="button" id="next-month" aria-label="Следующий месяц">${icon("chevron-right")}</button></div><div class="weekdays" aria-hidden="true">${["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((d) => `<span>${d}</span>`).join("")}</div><div id="calendar-days" class="calendar-days" role="group" aria-label="Выберите день"></div><small class="calendar-legend"><span></span> Доступно для записи</small></div><div class="time-panel"><h3 id="time-heading"></h3><small>Время Тюмени · UTC+5</small><div id="time-slots" class="time-slots" role="group" aria-labelledby="time-heading"></div></div></div><p id="schedule-empty" class="empty-state" hidden>На ближайшие 30 дней свободного времени нет. Попробуйте выбрать другую услугу или загляните позже.</p><p id="schedule-error" role="alert"></p><div class="booking-footer"><small id="selection-summary" aria-live="polite">Выберите удобное время</small><button type="button" id="continue" disabled>Продолжить ${icon("arrow-right")}</button></div></div>
<div id="contact-step" hidden><div class="booking-summary"><div>${icon("calendar-days")}<strong id="visit-summary"></strong></div><button type="button" id="change-time">Изменить</button></div><div class="row">${field("Ваше имя", "name", "", 'required autocomplete="given-name" placeholder="Как к вам обращаться"')}${field("Телефон", "phone", "", 'required type="tel" autocomplete="tel" placeholder="+7 999 123-45-67"')}</div>
<div class="row">${field("Автомобиль", "car", "", 'required placeholder="Kia Rio, 2018"')}${field("Госномер или VIN · необязательно", "identifier", "", 'placeholder="А123ВС72"')}</div>
<label>${id ? "Комментарий · необязательно" : "Что беспокоит? · необязательно"}<textarea name="note" rows="2" maxlength="500" placeholder="Опишите проблему или пожелания"></textarea></label><p class="booking-hint">${icon("info")} Это заявка на запись. Мастер свяжется с вами по телефону, чтобы подтвердить время и уточнить стоимость.</p><output role="alert"></output><div class="booking-footer"><button type="button" class="secondary" id="back">Назад</button><button type="submit" id="send-booking">Отправить заявку ${icon("arrow-right")}</button></div></div></form>`);
  modal.className = "booking-dialog";
  const f = $("#booking-form");
  f.elements.name.maxLength = f.elements.car.maxLength = 100;
  f.elements.phone.maxLength = 25;
  f.elements.identifier.maxLength = 30;
  if (!staff && key)
    api("client/history", {})
      .then(({ visits }) => {
        if (visits?.length)
          for (const k of ["name", "phone", "car"]) {
            if (!f.elements[k].value) f.elements[k].value = visits[0][k];
          }
      })
      .catch(() => {});

  f.elements.phone.oninput = () => {
    const digits = f.elements.phone.value.replace(/\D/g, "");
    f.elements.phone.setCustomValidity(
      /^(?:7|8)?\d{10}$/.test(digits)
        ? ""
        : "Введите российский номер: +7 и 10 цифр",
    );
  };
  let slots = fresh.slots,
    selectedDate = slots[0]?.slice(0, 10) || "",
    selectedSlot = "";
  let months = [...new Set(slots.map((x) => x.slice(0, 7)))],
    monthIndex = 0;
  function step(contacts) {
    $("#schedule-step").hidden = contacts;
    $("#contact-step").hidden = !contacts;
    modal.querySelectorAll(".booking-steps li").forEach((li, i) => {
      if (i === Number(contacts)) li.setAttribute("aria-current", "step");
      else li.removeAttribute("aria-current");
    });
    if (contacts) {
      $("#visit-summary").textContent =
        readableDate(selectedDate) +
        ", " +
        selectedSlot.slice(11) +
        " · Тюмень";
      f.elements.name.focus();
    } else $("#continue").focus();
  }
  function selection() {
    $("#continue").disabled = !selectedSlot;
    $("#selection-summary").textContent = selectedSlot
      ? readableDate(selectedDate) + ", " + selectedSlot.slice(11)
      : "Выберите удобное время";
  }
  function times() {
    $("#time-heading").textContent = readableDate(selectedDate);
    $("#time-slots").innerHTML = slots
      .filter((x) => x.startsWith(selectedDate))
      .map(
        (x) =>
          `<button type="button" data-slot="${esc(x)}" aria-pressed="${x === selectedSlot}">${x.slice(11)}</button>`,
      )
      .join("");
    selection();
  }
  function calendar() {
    const empty = !slots.length;
    $(".schedule-layout").hidden = empty;
    $("#schedule-empty").hidden = !empty;
    $("#prev-month").disabled = monthIndex === 0;
    $("#next-month").disabled = monthIndex >= months.length - 1;
    if (empty) {
      selection();
      return;
    }
    const month = months[monthIndex],
      start = new Date(month + "-01T12:00:00");
    $("#calendar-month").textContent = start.toLocaleDateString("ru-RU", {
      month: "long",
      year: "numeric",
    });
    const offset = (start.getDay() + 6) % 7,
      count = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
    $("#calendar-days").innerHTML =
      '<span aria-hidden="true"></span>'.repeat(offset) +
      Array.from({ length: count }, (_, i) => {
        const date = month + "-" + String(i + 1).padStart(2, "0"),
          available = slots.some((x) => x.startsWith(date));
        return `<button type="button" data-date="${date}" ${available ? "" : "disabled"} aria-pressed="${date === selectedDate}" aria-label="${readableDate(date)}${available ? ", есть свободное время" : ", нет записи"}">${i + 1}${available ? '<span class="day-dot"></span>' : ""}</button>`;
      }).join("");
    times();
  }
  $("#calendar-days").onclick = (e) => {
    const b = e.target.closest("[data-date]");
    if (!b || b.disabled) return;
    selectedDate = b.dataset.date;
    selectedSlot = "";
    calendar();
    modal.querySelector(`[data-date="${selectedDate}"]`).focus();
  };
  $("#time-slots").onclick = (e) => {
    const b = e.target.closest("[data-slot]");
    if (!b) return;
    selectedSlot = b.dataset.slot;
    times();
    modal.querySelector(`[data-slot="${selectedSlot}"]`).focus();
  };
  function changeMonth(delta) {
    monthIndex += delta;
    selectedDate = slots
      .find((x) => x.startsWith(months[monthIndex]))
      .slice(0, 10);
    selectedSlot = "";
    calendar();
  }
  $("#prev-month").onclick = () => changeMonth(-1);
  $("#next-month").onclick = () => changeMonth(1);
  $("#continue").onclick = () => {
    if (selectedSlot) step(true);
  };
  $("#back").onclick = $("#change-time").onclick = () => step(false);
  calendar();
  f.onsubmit = async (e) => {
    e.preventDefault();
    if (!selectedSlot || !slots.includes(selectedSlot)) return step(false);
    const submit = $("#send-booking");
    if (submit.disabled) return;
    submit.disabled = true;
    $("#back").disabled = $("#change-time").disabled = true;
    submit.textContent = "Отправляем…";
    f.querySelector("output").textContent = "";
    try {
      const r = await api(
        "book",
        {
          id,
          ...Object.fromEntries(new FormData(f)),
          slot: selectedSlot,
        },
        staff ? "" : key,
      );
      if (r.token && !staff) {
        key = r.token;
        sessionStorage.setItem("client", key);
      }
      if (request !== bookingRequest || !modal.open) return;
      show(
        `<div class="success-mark">${icon("check")}</div><span class="eyebrow">ЗАЯВКА №${r.id}</span><h2>Заявка отправлена</h2><p>Мастер свяжется с вами для подтверждения записи.</p><div class="success-summary"><b>${esc(title)}</b><p>${readableDate(selectedDate)}, ${selectedSlot.slice(11)} · Тюмень, Паровозная, 8, стр. 1</p><small>${esc(f.elements.car.value)}</small></div>` +
          (r.token && !staff
            ? "<p>Сохраните код для входа в кабинет и просмотра записи:</p><code>" +
              esc(key) +
              '</code><p><a class="text-link" href="/client">Сохранить запись в кабинете →</a></p>'
            : "") +
          (r.links.length ? "<p>Получайте уведомления о записи:</p>" : "") +
          r.links
            .map(
              ([k, url]) =>
                `<p><a class="btn" href="${esc(url)}" target="_blank" rel="noopener">Подключить ${k === "tg" ? "Telegram" : "MAX"}</a></p>`,
            )
            .join("") +
          '<button id="done">Готово</button>',
      );
      $("#done").onclick = () => {
        modal.close();
        if (staff) update("manage", {});
        else if (location.pathname === "/client") client();
      };
    } catch (err) {
      if (request !== bookingRequest || !modal.open) return;
      $("#back").disabled = $("#change-time").disabled = false;
      f.querySelector("output").textContent = err.message;
      if (err.message.includes("занято")) {
        selectedSlot = "";
        step(false);
        $("#schedule-error").textContent =
          "Это время только что заняли. Выберите другое — ваши данные сохранены.";
        try {
          slots = (await api("catalog?id=" + id)).slots;
          months = [...new Set(slots.map((x) => x.slice(0, 7)))];
          selectedDate = slots[0]?.slice(0, 10) || "";
          monthIndex = 0;
        } catch {
          slots = [];
          $("#schedule-error").textContent =
            "Не удалось обновить время. Закройте форму и попробуйте ещё раз.";
        }
        if (request !== bookingRequest || !modal.open) return;
        calendar();
      }
      submit.disabled = false;
      submit.innerHTML = "Отправить заявку " + icon("arrow-right");
      paint();
    }
  };
}
function login() {
  key = "";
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
    key = e.target.password.value;
    try {
      data = await api("manage", {});
      $("#start").textContent = "Новая запись";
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
    (master
      ? ["Записи", "Автомобили", "Клиенты"]
      : ["Записи", "Автомобили", "Клиенты", "Услуги"]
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
else home();
function setSession(token = "") {
  key = token;
  if (token) sessionStorage.setItem("client", token);
  else sessionStorage.removeItem("client");
}
function passwordToggle() {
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
async function client() {
  if (!key) return auth();
  try {
    const profile = await api("client/history", {});
    main.innerHTML = `<div class="heading"><h2>Мои записи</h2><button class="secondary" id="exit">Выйти</button></div>
      ${
        profile.email
          ? `<p>${esc(profile.email)}</p>`
          : `<article class="guest"><div><b>Гостевой кабинет</b><p>Создайте аккаунт, чтобы входить по почте. Все визиты сохранятся.</p>
      <details><summary>Код для повторного входа</summary><code>${esc(key)}</code></details></div><button id="upgrade">Создать аккаунт</button></article>`
      }
      ${
        profile.visits
          .map(
            (
              v,
            ) => `<article><div><small>№${v.id} · ${esc(v.slot)} · Тюмень, Паровозная, 8, стр. 1</small>
      <h3>${esc(v.service)}</h3>${esc(v.car)} · ${v.minutes} мин.</div><b class="badge">${esc(v.status)}</b></article>`,
          )
          .join("") ||
        "<article>Здесь появятся ваши записи и история обслуживания.</article>"
      }
      <button id="again">Записаться на сервис ${icon("arrow-right")}</button>`;
    $("#exit").onclick = async () => {
      try {
        await api("client/logout", {});
      } catch (err) {
        if (err.status !== 401)
          return alert("Не удалось завершить сеанс. Попробуйте ещё раз.");
      }
      setSession();
      auth();
    };
    if ($("#upgrade")) $("#upgrade").onclick = () => auth("register", true);
    $("#again").onclick = () => $("#start").click();
    paint();
  } catch (err) {
    if (err.status === 401) {
      setSession();
      auth();
      $("output").textContent = "Войдите снова, чтобы посмотреть записи.";
    } else {
      main.innerHTML =
        '<article>Не удалось загрузить записи. <button id="retry">Повторить</button></article>';
      $("#retry").onclick = client;
    }
  }
}
function auth(mode = "login", upgrade = false) {
  const register = mode === "register",
    code = mode === "code";
  const email = $('main [name="email"]')?.value || "";
  main.innerHTML = `<form class="panel auth">
    <h2>${register ? "Создать аккаунт" : code ? "Вход по коду" : "Личный кабинет"}</h2>
    <p class="muted">${upgrade ? "Привяжем ваши записи к почте. Гостевой код перестанет действовать." : code ? "Вставьте код, который получили после записи без регистрации." : "Здесь можно следить за статусом ремонта и смотреть историю визитов."}</p>
    ${code || upgrade ? "" : `<div class="tabs"><button type="button" data-mode="login" class="${register ? "off" : ""}">Вход</button><button type="button" data-mode="register" class="${register ? "" : "off"}">Регистрация</button></div>`}
    ${
      code
        ? field("Код из заявки", "code", "", 'required autocomplete="off"')
        : field(
            "Электронная почта",
            "email",
            email,
            'type="email" required autocomplete="username" placeholder="mail@example.ru"',
          ) +
          `<div class="password">${field("Пароль", "password", "", `type="password" minlength="8" required autocomplete="${register ? "new" : "current"}-password" placeholder="${register ? "Не меньше 8 символов" : "Введите пароль"}"`)}
    <button type="button" id="eye" aria-label="Показать пароль">${icon("eye")}</button></div>`
    }
    <output role="alert"></output>
    <button type="submit">${register ? "Создать аккаунт" : "Войти"}</button>
    <button type="button" class="text-link" data-mode="${code || upgrade ? "login" : "code"}">${upgrade ? "Вернуться к записям" : code ? "Войти по почте" : "Войти по коду заявки"}</button>
    ${upgrade ? "" : '<a class="staff-link" href="/master">Вход для мастера ↗</a>'}</form>`;
  paint();
  if (!code) {
    $('main [name="password"]').maxLength = 72;
    $('main [name="email"]').maxLength = 160;
    passwordToggle();
  }
  document
    .querySelectorAll("[data-mode]")
    .forEach(
      (b) => (b.onclick = () => (upgrade ? client() : auth(b.dataset.mode))),
    );
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget,
      values = Object.fromEntries(new FormData(form));
    form.querySelectorAll("button").forEach((b) => (b.disabled = true));
    form.querySelector("output").textContent = "";
    try {
      if (code) {
        const token = values.code.trim();
        if (!/^[A-Za-z0-9]{40}$/.test(token))
          throw Error("Проверьте код из заявки.");
        await api("client/history", {}, token);
        setSession(token);
      } else {
        setSession((await api("client/" + mode, values)).token);
      }
      await client();
    } catch (err) {
      form.querySelector("output").textContent =
        err.status === 409
          ? "Эта почта уже зарегистрирована. Войдите по паролю."
          : err.status === 401
            ? code
              ? "Проверьте код из заявки."
              : upgrade
                ? "Срок действия кода истёк."
                : "Проверьте почту и пароль."
            : err.status === 422
              ? "Проверьте почту и длину пароля."
              : err.message;
      form.querySelectorAll("button").forEach((b) => (b.disabled = false));
    }
  };
}
