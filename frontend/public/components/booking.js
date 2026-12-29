import {
  $,
  modal,
  icon,
  paint,
  esc,
  staff,
  api,
  show,
  field,
  key,
  setSession,
} from "./core.js";
import { matches } from "./catalog.js";
let bookingRequest = 0;
let bookingServices = [];
let preferredDate = "";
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
export async function chooseService(day = "") {
  preferredDate = staff && typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : "";
  if (staff && !key) {
    show('<h2>Войдите в кабинет</h2><p>Чтобы создать запись, войдите под своей учётной записью мастера.</p>');
  } else {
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
}
export function bindBooking() {
  $("#start").onclick = chooseService;
  document.onclick = (e) => {
    const b = e.target.closest("[data-book]");
    if (b) book(+b.dataset.book);
  };
  window.onhashchange = () => {
    if (location.hash === "#diagnosis") book(0);
  };
  if (!staff && location.hash === "#diagnosis") book(0);
}
const readableDate = (date) =>
  new Date(date + "T12:00:00").toLocaleDateString("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
export async function book(id, suggestion = null) {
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
  if (id && !s && suggestion) return book(0, suggestion);
  if (id && !s)
    return show(
      "<h2>Услуга недоступна</h2><p>Выберите другую услугу в каталоге.</p>",
    );
  const title = s?.title || "Диагностика автомобиля";
  show(`<span class="eyebrow">ОНЛАЙН-ЗАПИСЬ</span><h2>${esc(title)}</h2>
<div class="booking-meta"><span>${icon("clock-3")} Около ${s?.minutes || 60} мин.</span><b>${esc(s?.price || "Цена по запросу")}</b></div>
${s?.details ? `<p class="muted service-note">${esc(s.details)}</p>` : ""}
<ol class="booking-steps"><li aria-current="step"><span>1</span> Дата и время</li><li><span>2</span> ${staff ? "Данные клиента" : "Ваши данные"}</li></ol>
<form id="booking-form"><div id="schedule-step"><div class="schedule-layout"><div class="calendar-panel"><div class="calendar-nav"><button type="button" id="prev-month" aria-label="Предыдущий месяц">${icon("chevron-left")}</button><h3 id="calendar-month" aria-live="polite"></h3><button type="button" id="next-month" aria-label="Следующий месяц">${icon("chevron-right")}</button></div><div class="weekdays" aria-hidden="true">${["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((d) => `<span>${d}</span>`).join("")}</div><div id="calendar-days" class="calendar-days" role="group" aria-label="Выберите день"></div><small class="calendar-legend"><span></span> Доступно для записи</small></div><div class="time-panel"><h3 id="time-heading"></h3><small>Время Тюмени · UTC+5</small><div id="time-slots" class="time-slots" role="group" aria-labelledby="time-heading"></div></div></div><p id="schedule-empty" class="empty-state" hidden>На ближайшие 30 дней свободного времени нет. Попробуйте выбрать другую услугу или загляните позже.</p><p id="schedule-error" role="alert"></p><div class="booking-footer"><small id="selection-summary" aria-live="polite">Выберите удобное время</small><button type="button" id="continue" disabled>Продолжить ${icon("arrow-right")}</button></div></div>
<div id="contact-step" hidden><div class="booking-summary"><div>${icon("calendar-days")}<strong id="visit-summary"></strong></div><button type="button" id="change-time">Изменить</button></div><div class="row">${field(staff ? "Имя клиента" : "Ваше имя", "name", "", 'required autocomplete="given-name" placeholder="Как к вам обращаться"')}${field("Телефон", "phone", "", 'required type="tel" autocomplete="tel" placeholder="+7 999 123-45-67"')}</div>
<div class="row">${field("Автомобиль", "car", "", 'required placeholder="Kia Rio, 2018"')}${field("Госномер или VIN · необязательно", "identifier", "", 'placeholder="А123ВС72"')}</div>
<label>${id ? "Комментарий · необязательно" : "Что беспокоит? · необязательно"}<textarea name="note" rows="2" maxlength="500" placeholder="Опишите проблему или пожелания"></textarea></label><p class="booking-hint">${icon("info")} ${staff ? "Запись появится в расписании сервиса. Укажите телефон клиента для связи по визиту." : "Это заявка на запись. Мастер свяжется с вами по телефону, чтобы подтвердить время и уточнить стоимость."}</p><output role="alert"></output><div class="booking-footer"><button type="button" class="secondary" id="back">Назад</button><button type="submit" id="send-booking">${staff ? "Создать запись" : "Отправить заявку"} ${icon("arrow-right")}</button></div></div></form>`);
  modal.className = "booking-dialog";
  const f = $("#booking-form");
  f.elements.name.maxLength = f.elements.car.maxLength = 100;
  f.elements.phone.maxLength = 25;
  f.elements.identifier.maxLength = 30;
  if (staff) {
    f.elements.name.autocomplete = f.elements.phone.autocomplete = "off";
    f.elements.name.placeholder = "Имя клиента";
  }
  if (suggestion) {
    for (const k of ["name", "phone", "car", "identifier", "note"])
      f.elements[k].value = suggestion[k] || "";
  }
  if (!staff && key && !suggestion)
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
    selectedDate = preferredDate && slots.some(s => s.startsWith(preferredDate)) ? preferredDate : slots[0]?.slice(0, 10) || "",
    selectedSlot = "";
  let months = [...new Set(slots.map((x) => x.slice(0, 7)))],
    monthIndex = Math.max(0, months.indexOf(selectedDate.slice(0, 7)));
  if (preferredDate && selectedDate !== preferredDate && slots.length)
    $("#schedule-error").textContent = "На " + readableDate(preferredDate) + " свободного времени для этой услуги нет. Показаны ближайшие доступные даты.";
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
        setSession(r.token);
      }
      if (request !== bookingRequest || !modal.open) return;
      show(
        `<div class="success-mark">${icon("check")}</div><span class="eyebrow">ЗАЯВКА №${r.id}</span><h2>${staff ? "Запись создана" : "Заявка отправлена"}</h2><p>${staff ? "Запись доступна в календаре и списке визитов. При необходимости измените её статус." : "Мастер свяжется с вами для подтверждения записи."}</p><div class="success-summary"><b>${esc(title)}</b><p>${readableDate(selectedDate)}, ${selectedSlot.slice(11)} · Тюмень, Паровозная, 8, стр. 1</p><small>${esc(f.elements.car.value)}</small></div>` +
          (r.token && !staff
            ? "<p>Сохраните код для входа в кабинет и просмотра записи:</p><code>" +
              esc(key) +
              '</code><p><a class="text-link" href="/client">Сохранить запись в кабинете →</a></p>'
            : "") +
          (!staff && r.links.length ? "<p>Получайте уведомления о записи:</p>" : "") +
          (staff ? [] : r.links)
            .map(
              ([k, url]) =>
                `<p><a class="btn" href="${esc(url)}" target="_blank" rel="noopener">Подключить ${k === "tg" ? "Telegram" : "MAX"}</a></p>`,
            )
            .join("") +
          '<button id="done">Готово</button>',
      );
      $("#done").onclick = () => {
        modal.close();
        document.dispatchEvent(new Event("booking-saved"));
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
      submit.innerHTML = (staff ? "Создать запись " : "Отправить заявку ") + icon("arrow-right");
      paint();
    }
  };
}
