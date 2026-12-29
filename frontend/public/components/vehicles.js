import { vehicleCard } from "./reports.js";
import { esc, icon, paint, field, api } from "./core.js";
import {
  carKey,
  tyumenDate,
  serialize,
} from "./order-utils.js";
import { data, update } from "./staff.js";
export function vehicleSearch(root, visit) {
  root.innerHTML = `<form class="finder vehicle-finder"><label>Найти автомобиль<span>По госномеру с регионом или VIN</span><input name="identifier" maxlength="30" placeholder="А123ВС72 или VIN из 17 символов" required value="${esc(visit ? carKey(visit) : "")}"></label>
    <button>${icon("search")} Найти автомобиль</button></form><div class="found"></div>`;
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
        '<div class="staff-section-heading"><h2>Автомобили из записей</h2><span>Выберите автомобиль или найдите по номеру</span></div><div class="staff-vehicles">' +
        [...cars.values()]
          .map(
            (v) =>
              `<button type="button" class="staff-vehicle" data-key="${esc(carKey(v))}"><span class="staff-car-icon">${icon("car-front")}</span><strong>${esc(v.car || "Автомобиль")}</strong><b>${esc(carKey(v))}</b><small>${esc(v.name)}</small><span class="staff-vehicle-link">Открыть карточку ${icon("arrow-up-right")}</span></button>`,
          )
          .join("") + '</div>';
    else result.innerHTML = '<div class="staff-empty"><h3>Найдите первый автомобиль</h3><p>Введите госномер или VIN. Если карточки ещё нет, её можно создать вручную.</p></div>';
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
function vehicleForm(
  root,
  response,
  visit,
) {
  const {vehicle:car}=response;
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
  root.innerHTML = `<div class="auto-card">
    <div class="auto-top"><div class="auto-head"></div><div class="auto-nav"></div></div>
    <div class="external"></div>
    <div data-panel="overview" class="auto-overview"></div>
    <div data-panel="report" class="report-data"></div>
    <div data-panel="history" class="auto-history"></div>
    <form class="vehicle auto-box" data-panel="edit">
    <h3 class="auto-title">${car.id?"Редактирование карточки":"Данные автомобиля"}</h3>
    <small data-fill-note></small>
    <div class="fields">${fields.map(([k, label, extra]) => field(label, k, car[k] ?? (k === "model" ? visit?.car : ""), extra)).join("")}</div>
    <div class="actions"><button class="secondary" type="button" data-decode="vin">Расшифровать VIN</button>
    </div>
    <small class="source">По VIN отправим в NHTSA только первые 11 символов. Доступны не все модели.</small>
    <label>Заметки мастера<textarea rows="3" name="memo" maxlength="2000">${esc(car.memo)}</textarea></label>
    <output role="alert"></output><button type="submit">${visit ? "Сохранить для записи №" + visit.id : "Сохранить карточку"}</button></form>
    </div>`;
  const form = root.querySelector("form");
  vehicleCard(root,response,visit);
  const output = form.querySelector(":scope > output");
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
        root.querySelector(".auto-card").insertAdjacentHTML("afterbegin",'<small role="status" class="auto-saved">Карточка сохранена</small>');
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
