import { $, esc, paint, icon, modal, show } from "./core.js";
import { carKey, tyumenDate } from "./order-utils.js";
import { update } from "./staff.js";
import { vehicleSearch } from "./vehicles.js";
import { editOrder } from "./documents.js";
const statuses = ["Новая", "Подтверждена", "В работе", "Выполнена", "Отменена"];
let filterText = "",
  filterStatus = "";
export function visitList(root, visits) {
  root.innerHTML = `<div class="tools"><input type="search" id="visit-query" placeholder="Имя, телефон, авто или дата" aria-label="Поиск записей" value="${esc(filterText)}">
    <select aria-label="Фильтр записей" id="visit-filter"><option value="">Все записи</option>${["Сегодня", ...statuses].map((s) => `<option ${filterStatus === s ? "selected" : ""}>${s}</option>`).join("")}</select>
    <button class="secondary" id="refresh">${icon("refresh-cw")} Обновить</button></div><div id="rows"></div>`;
  $("#refresh").onclick = () => update("manage", {});
  const render = () => {
    filterText = $("#visit-query").value;
    filterStatus = $("#visit-filter").value;
    const compact = (s) => s.toLowerCase().replace(/[ ()+-]/g, "");
    const today = tyumenDate();
    const rows = visits.filter(
      (v) =>
        (!filterStatus ||
          (filterStatus === "Сегодня"
            ? v.slot.startsWith(today)
            : v.status === filterStatus)) &&
        compact(
          [
            v.id,
            v.name,
            v.phone,
            v.car,
            v.slot,
            v.service,
            v.identifier,
            v.vehicle?.plate,
            v.vehicle?.vin,
          ].join(" "),
        ).includes(compact(filterText)),
    );
    const priority = (v) =>
      ["Выполнена", "Отменена"].includes(v.status)
        ? 2
        : v.slot.slice(0, 10) < today
          ? 1
          : 0;
    rows.sort(
      (a, b) =>
        priority(a) - priority(b) ||
        (priority(a) ? -1 : 1) * a.slot.localeCompare(b.slot),
    );
    $("#rows").innerHTML =
      rows
        .map(
          (v) => `<article class="visit"><div>
      <small>№${v.id} · ${v.slot} Тюмень · ${v.minutes} мин.</small><h3>${esc(v.service)}</h3>
      <b>${esc(v.car)} ${esc(carKey(v))}</b><p>${esc(v.name)} · <a href="tel:${esc(v.phone)}">${esc(v.phone)}</a></p>${esc(v.note)}</div>
      <div class="controls"><select aria-label="Статус записи №${v.id}" data-id="${v.id}">${statuses.map((x) => `<option ${v.status === x ? "selected" : ""}>${x}</option>`).join("")}</select>
      <button class="secondary" data-car="${v.id}">${icon("car-front")} Автомобиль</button>
      <button data-order="${v.id}">${icon("printer")} Заказ-наряд</button></div></article>`,
        )
        .join("") || "<article>Записей по этим условиям нет.</article>";
    $("#rows").onchange = (e) =>
      update("status", { id: +e.target.dataset.id, status: e.target.value });
    $("#rows").onclick = (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const v = rows.find((v) => v.id === +(b.dataset.car || b.dataset.order));
      if (b.dataset.order) return editOrder(v);
      show(
        "<h2>Автомобиль · запись №" + v.id + '</h2><div id="car-search"></div>',
      );
      modal.className = "wide vehicle-dialog";
      vehicleSearch($("#car-search"), v);
    };
    paint();
  };
  $("#visit-query").oninput = $("#visit-filter").onchange = render;
  render();
}
