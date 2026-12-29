import { $, esc, paint, icon, modal, show, master } from "./core.js";
import { carKey, tyumenDate } from "./order-utils.js";
import { date } from "./vehicle-overview.js";
import { update } from "./staff.js";
import { vehicleSearch } from "./vehicles.js";
import { editOrder } from "./documents.js";
const statuses = ["Новая", "Подтверждена", "В работе", "Выполнена", "Отменена"];
let filterText = "", filterStatus = "";
export function visitList(root, visits, { embedded = false } = {}) {
  const today = tyumenDate();
  let currentText = embedded ? "" : filterText, currentStatus = embedded ? "" : filterStatus;
  const counters = [["", "Все записи", visits.length, "calendar-days"], ["Сегодня", "Сегодня", visits.filter(v => v.slot.startsWith(today) && v.status !== "Отменена").length, "calendar-check-2"], ["В работе", "В работе", visits.filter(v => v.status === "В работе").length, "wrench"], ["Новая", "Ожидают подтверждения", visits.filter(v => v.status === "Новая").length, "clock-3"]];
  root.innerHTML = `${master ? `<div class="staff-metrics">${counters.map(([value, title, count, glyph]) => `<button type="button" data-quick-filter="${value}" aria-pressed="${filterStatus === value}"><span>${icon(glyph)}${title}</span><strong>${count}</strong></button>`).join("")}</div>` : ""}
    <div class="tools staff-visit-tools"><label class="staff-query">${icon("search")}<input type="search" id="visit-query" placeholder="Клиент, телефон, автомобиль или госномер" aria-label="Поиск записей" value="${esc(filterText)}"></label>
    <select aria-label="Фильтр записей" id="visit-filter"><option value="">Все записи</option>${["Сегодня", ...statuses].map(s => `<option ${filterStatus === s ? "selected" : ""}>${s}</option>`).join("")}</select>
    <button class="secondary" id="refresh">${icon("refresh-cw")}<span>Обновить</span></button></div><div class="staff-list-summary" role="status"></div><div id="rows"></div>`;
  const query = root.querySelector("#visit-query"), select = root.querySelector("#visit-filter"), list = root.querySelector("#rows");
  root.querySelector("#refresh").onclick = () => update("manage", {});
  if (embedded) {
    query.value = "";
    select.value = "";
    root.querySelector(".tools").hidden = true;
    root.querySelector(".staff-list-summary").hidden = true;
    root.querySelector(".staff-metrics")?.remove();
  }
  const render = () => {
    currentText = query.value;
    currentStatus = select.value;
    if (!embedded) { filterText = currentText; filterStatus = currentStatus; }
    const compact = s => s.toLowerCase().replace(/[ ()+-]/g, "");
    const rows = visits.filter(v => (!currentStatus || (currentStatus === "Сегодня" ? v.slot.startsWith(today) && v.status !== "Отменена" : v.status === currentStatus)) && compact([v.id, v.name, v.phone, v.car, v.slot, v.service, v.identifier, v.vehicle?.plate, v.vehicle?.vin].join(" ")).includes(compact(currentText)));
    const priority = v => ["Выполнена", "Отменена"].includes(v.status) ? 2 : v.slot.slice(0, 10) < today ? 1 : 0;
    rows.sort((a, b) => embedded ? a.slot.localeCompare(b.slot) : priority(a) - priority(b) || (priority(a) ? -1 : 1) * a.slot.localeCompare(b.slot));
    root.querySelector(".staff-list-summary").textContent = `Показано: ${rows.length} из ${visits.length}${filterStatus ? " · " + filterStatus : ""}`;
    root.querySelectorAll("[data-quick-filter]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.quickFilter === filterStatus)));
    let previousDay = "";
    list.innerHTML = rows.map(v => {
      const day = v.slot.slice(0, 10), newDay = day !== previousDay;
      previousDay = day;
      return `${master && !embedded && newDay ? `<h2 class="staff-day">${day === today ? "Сегодня" : esc(date(day))}<span>${day === today ? esc(date(day)) : "Время Тюмени · UTC+5"}</span></h2>` : ""}<article class="visit staff-visit" data-status="${esc(v.status)}">
        <div class="staff-visit-time"><strong>${esc(v.slot.slice(11, 16))}</strong><span>${Number(v.minutes)} мин.</span><small>№${Number(v.id)}</small></div>
        <div class="staff-visit-info"><span class="staff-status" data-status="${esc(v.status)}">${esc(v.status)}</span><h3>${esc(v.car || "Автомобиль не указан")} ${carKey(v) ? `<span class="staff-plate">${esc(carKey(v))}</span>` : ""}</h3><p class="staff-service">${esc(v.service)}</p><div class="staff-contact">${icon("user-round")}<b>${esc(v.name)}</b><a href="tel:${esc(v.phone)}">${esc(v.phone)}</a></div>${v.note ? `<p class="staff-visit-note">${esc(v.note)}</p>` : ""}</div>
        <div class="controls"><label class="staff-change-status">Статус записи<select aria-label="Статус записи №${Number(v.id)}" data-id="${Number(v.id)}">${statuses.map(x => `<option ${v.status === x ? "selected" : ""}>${x}</option>`).join("")}</select></label><div class="staff-visit-actions"><button class="secondary" data-car="${Number(v.id)}">${icon("car-front")} Автомобиль</button><button data-order="${Number(v.id)}">${icon("clipboard-list")} Заказ-наряд</button></div></div></article>`;
    }).join("") || `<div class="staff-empty">${icon("calendar-search")}<h3>${visits.length ? "Записей по этим условиям нет" : "Пока нет записей"}</h3><p>${visits.length ? "Измените запрос или сбросьте фильтры." : "Нажмите «Новая запись», чтобы записать клиента в сервис."}</p>${visits.length ? '<button type="button" class="secondary" data-reset>Сбросить фильтры</button>' : ""}</div>`;
    const reset = list.querySelector("[data-reset]");
    if (reset) reset.onclick = () => { query.value = ""; select.value = ""; render(); };
    list.onchange = e => {
      if (!e.target.matches("select[data-id]")) return;
      e.target.disabled = true;
      update("status", { id: +e.target.dataset.id, status: e.target.value });
    };
    list.onclick = e => {
      const b = e.target.closest("[data-car], [data-order]");
      if (!b) return;
      const v = rows.find(v => v.id === +(b.dataset.car || b.dataset.order));
      if (b.dataset.order) return editOrder(v);
      show(`<span class="eyebrow">ЗАПИСЬ №${Number(v.id)}</span><h2>Карточка автомобиля</h2><div id="car-search"></div>`);
      modal.className = "wide vehicle-dialog";
      vehicleSearch($("#car-search"), v);
    };
    paint();
  };
  root.querySelectorAll("[data-quick-filter]").forEach(b => b.onclick = () => { select.value = b.dataset.quickFilter; render(); });
  query.oninput = select.onchange = render;
  render();
}
