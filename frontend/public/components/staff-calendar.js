import { esc, icon, paint } from "./core.js";
import { tyumenDate } from "./order-utils.js";
import { date } from "./vehicle-overview.js";
import { visitList } from "./visits.js";
import { chooseService } from "./booking.js";
let selected = "", month = "";
const iso = d => d.toISOString().slice(0, 10);
const visitsWord = n => n % 10 === 1 && n % 100 !== 11 ? "запись" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "записи" : "записей";
export function staffCalendar(root, visits) {
  const today = tyumenDate();
  selected ||= today;
  month ||= selected.slice(0, 7);
  root.innerHTML = `<section class="staff-calendar"><div class="staff-calendar-top"><div><h2 data-month-title></h2><small>Количество записей на день · время Тюмени</small></div><div class="staff-calendar-controls"><button type="button" data-month-shift="-1" aria-label="Предыдущий месяц">${icon("chevron-left")}</button><button type="button" data-today>Сегодня</button><button type="button" data-month-shift="1" aria-label="Следующий месяц">${icon("chevron-right")}</button></div></div><div class="staff-weekdays" aria-hidden="true">${["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map(d => `<span>${d}</span>`).join("")}</div><div class="staff-calendar-days" role="group" aria-label="Календарь записей"></div><p class="staff-calendar-legend"><span></span> Есть записи · отменённые не учитываются в счётчике</p></section><div class="staff-agenda-heading"><div><span class="staff-kicker">РАСПИСАНИЕ НА ДЕНЬ</span><h2 data-selected-date></h2></div><button type="button" data-calendar-book>${icon("plus")} Новая запись</button></div><div class="staff-agenda"></div>`;
  function render() {
    const start = new Date(month + "-01T00:00:00Z"), offset = (start.getUTCDay() + 6) % 7;
    const count = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();
    root.querySelector("[data-month-title]").textContent = start.toLocaleDateString("ru-RU", { month: "long", year: "numeric", timeZone: "UTC" });
    root.querySelector(".staff-calendar-days").innerHTML = '<span aria-hidden="true"></span>'.repeat(offset) + Array.from({ length: count }, (_, i) => {
      const day = month + "-" + String(i + 1).padStart(2, "0"), rows = visits.filter(v => v.slot.startsWith(day) && v.status !== "Отменена");
      const working = rows.filter(v => v.status === "В работе").length;
      return `<button type="button" data-calendar-day="${day}" aria-pressed="${day === selected}" ${day === today ? 'aria-current="date"' : ""} aria-label="${esc(date(day))}, записей: ${rows.length}"><b>${i + 1}</b>${rows.length ? `<span class="staff-day-count">${rows.length}<small>${working ? `В работе: ${working}` : visitsWord(rows.length)}</small></span>` : '<span class="staff-day-free">—</span>'}</button>`;
    }).join("");
    root.querySelector("[data-selected-date]").textContent = (selected === today ? "Сегодня · " : "") + date(selected);
    root.querySelector("[data-calendar-book]").disabled = selected < today;
    const rows = visits.filter(v => v.slot.startsWith(selected));
    if (rows.length) visitList(root.querySelector(".staff-agenda"), rows, { embedded: true });
    else root.querySelector(".staff-agenda").innerHTML = `<div class="staff-empty">${icon("calendar-check-2")}<h3>На этот день записей нет</h3><p>${selected < today ? "Выберите другой день, чтобы посмотреть визиты." : "Создайте запись — свободное время проверим после выбора услуги."}</p></div>`;
    paint();
  }
  root.querySelector(".staff-calendar-days").onclick = e => {
    const button = e.target.closest("[data-calendar-day]");
    if (!button) return;
    selected = button.dataset.calendarDay;
    render();
    root.querySelector(`[data-calendar-day="${selected}"]`).focus();
  };
  root.querySelectorAll("[data-month-shift]").forEach(b => b.onclick = () => {
    const start = new Date(month + "-01T00:00:00Z");
    start.setUTCMonth(start.getUTCMonth() + Number(b.dataset.monthShift));
    month = iso(start).slice(0, 7);
    selected = iso(start);
    render();
  });
  root.querySelector("[data-today]").onclick = () => { selected = today; month = today.slice(0, 7); render(); };
  root.querySelector("[data-calendar-book]").onclick = () => chooseService(selected);
  render();
}
