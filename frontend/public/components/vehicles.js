import { esc, icon, paint, field, api } from "./core.js";
import {
  carKey,
  tyumenDate,
  totalCost,
  serialize,
  billable,
} from "./order-utils.js";
import { data, update } from "./staff.js";
export function vehicleSearch(root, visit) {
  root.innerHTML = `<form class="finder"><label>Госномер с регионом или VIN<input name="identifier" maxlength="30" placeholder="А123ВС72 или 17 символов VIN" required value="${esc(visit ? carKey(visit) : "")}"></label>
    <button>${icon("search")} Найти</button></form><div class="found" aria-live="polite"></div>`;
  const finder = root.querySelector("form"),
    result = root.querySelector(".found");
  let seq = 0,
    timer;
  const search = async () => {
    clearTimeout(timer);
    const attempt = ++seq;
    const identifier = finder.elements.identifier.value.trim();
    result.textContent = "Проверяем базу сервиса…";
    try {
      const response = await api("workshop/lookup", { identifier });
      if (attempt !== seq || !root.isConnected) return;
      if (visit?.vehicle_id && visit.vehicle_id !== response.vehicle.id) {
        result.textContent =
          "К этой записи уже привязан другой автомобиль. Откройте его карточку из записи.";
        return;
      }
      vehicleForm(result, response, visit);
    } catch (err) {
      if (attempt === seq)
        result.textContent =
          err.status === 422
            ? "Введите госномер с регионом (А123ВС72) или VIN из 17 символов."
            : err.message;
    }
  };
  finder.onsubmit = (e) => {
    e.preventDefault();
    search();
  };
  finder.elements.identifier.oninput = (e) => {
    ++seq;
    clearTimeout(timer);
    result.replaceChildren();
    if ([8, 9, 17].includes(e.target.value.replace(/[\s-]/g, "").length))
      timer = setTimeout(search, 450);
  };
  if (visit && carKey(visit)) search();
  if (!visit) {
    const cars = new Map(
      data.visits.filter((v) => carKey(v)).map((v) => [carKey(v), v]),
    );
    if (cars.size)
      result.innerHTML =
        "<h3>Автомобили из записей</h3>" +
        [...cars.values()]
          .map(
            (v) =>
              `<button class="recent" data-key="${esc(carKey(v))}">${esc(carKey(v))} · ${esc(v.car)}</button>`,
          )
          .join("");
    result.onclick = (e) => {
      const b = e.target.closest("[data-key]");
      if (b) {
        finder.elements.identifier.value = b.dataset.key;
        search();
      }
    };
  }
  paint();
}
function vehicleForm(root, { vehicle: car, history, plateApi }, visit) {
  const fields = [
    ["plate", "Госномер"],
    ["vin", "VIN"],
    ["model", "Марка и модель", "required"],
    [
      "year",
      "Год выпуска",
      'type="number" min="1886" max="' +
        (Number(tyumenDate().slice(0, 4)) + 1) +
        '"',
    ],
    ["engine", "Двигатель и мощность"],
    ["gearbox", "Коробка передач"],
    ["drive", "Привод"],
    ["body", "Кузов"],
    ["color", "Цвет"],
    ["mileage", "Пробег, км", 'type="number" min="0" max="9999999"'],
  ];
  root.innerHTML = `<div class="vehicle-layout"><form class="vehicle panel-box">
    <h3>${car.id ? "Карточка автомобиля" : "Новый автомобиль"}</h3>
    <div class="fields">${fields.map(([k, label, extra]) => field(label, k, car[k] ?? (k === "model" ? visit?.car : ""), extra)).join("")}</div>
    <div class="actions"><button class="secondary" type="button" data-decode="vin">Расшифровать VIN</button>
    ${plateApi ? '<button class="secondary" type="button" data-decode="plate">Запросить по номеру</button>' : ""}</div>
    <small class="source">По VIN отправим в NHTSA только первые 11 символов. Доступны не все модели. ${plateApi ? "Запрос по номеру через AvtoVinCod оплачивается по тарифу сервиса." : "По госномеру доступен поиск по базе сервиса."}</small>
    <label>Заметки мастера<textarea rows="3" name="memo" maxlength="2000">${esc(car.memo)}</textarea></label>
    <output role="alert"></output><button type="submit">${visit ? "Сохранить для записи №" + visit.id : "Сохранить карточку"}</button></form>
    <div class="history panel-box"><h3>История обслуживания</h3>${
      history
        .map((h) => {
          const order = h.work_order && JSON.parse(h.work_order);
          return `<div><small>№${h.id} · ${h.slot} · ${esc(h.status)}</small><b>${esc(h.service)}</b><p>${esc(h.name)} · ${esc(h.phone)}</p>${esc(h.note)}
        ${
          order
            ? `<p>${billable(order.lines)
                .map((l) => esc(l.title))
                .join(
                  ", ",
                )}</p><b>${totalCost(order.lines)}</b> ${order.mileage ? esc(order.mileage) + " км" : ""}${order.recommendations ? `<p><b>${esc(order.priority)}</b> ${esc(order.recommendations)}</p><small>${esc(order.dueDate)} ${order.dueMileage ? esc(order.dueMileage) + " км" : ""}</small>` : ""}`
            : ""
        }</div>`;
        })
        .join("") || '<p class="muted">Визитов ещё не было.</p>'
    }</div></div>`;
  const form = root.querySelector("form");
  const output = form.querySelector("output");
  const mileage = form.elements.mileage;
  mileage.oninput = () => {
    output.textContent =
      mileage.value && Number(mileage.value) < Number(car.mileage)
        ? "Пробег меньше предыдущего. Проверьте показания перед сохранением."
        : "";
  };
  form.querySelectorAll("[data-decode]").forEach(
    (b) =>
      (b.onclick = async () => {
        const type = b.dataset.decode,
          identifier = form.elements[type].value;
        if (!identifier.trim()) {
          form.elements[type].focus();
          return;
        }
        b.disabled = true;
        output.textContent = "";
        const source = form.querySelector(".source");
        source.textContent = "Запрашиваем характеристики…";
        try {
          const details = await api("workshop/decode", { identifier, type });
          if (identifier !== form.elements[type].value) {
            source.textContent = "Номер изменился. Повторите запрос.";
            return;
          }
          for (const [k, val] of Object.entries(details)) {
            const input = form.elements[k];
            if (
              input &&
              (!input.value ||
                (k === "model" && !car.id && input.value === visit?.car))
            )
              input.value = val;
          }
          source.textContent =
            "Проверьте данные перед сохранением. " +
            Object.values(details).join(" · ");
        } catch (err) {
          source.textContent =
            err.status === 422
              ? "Проверьте формат номера или VIN."
              : err.message;
        } finally {
          b.disabled = false;
        }
      }),
  );
  form.onsubmit = async (e) => {
    e.preventDefault();
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      const values = serialize(form);
      const { id } = await api("workshop/vehicle", {
        ...values,
        vehicle_id: car.id,
        visit: visit?.id,
        version: car.version || 0,
      });
      if (visit) return update("manage", {});
      const result = await api("workshop/lookup", {
        identifier: values.vin || values.plate,
      });
      if (result.vehicle.id === id) {
        vehicleForm(root, result);
        root.querySelector("h3").textContent = "Карточка сохранена";
        root.scrollIntoView({ block: "start" });
      }
    } catch (err) {
      output.textContent =
        err.status === 422
          ? "Проверьте номер, VIN, год и пробег. Нужен хотя бы один идентификатор."
          : err.message;
    } finally {
      submit.disabled = false;
    }
  };
}
