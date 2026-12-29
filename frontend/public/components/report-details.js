import { esc } from "./core.js";
const labels = {
  success: "Запрос выполнен",
  query: "Запрос",
  status: "Статус",
  reason: "Причина",
  reason_code: "Код причины",
  name: "Название",
  title: "Наименование",
  text: "Описание",
  date: "Дата",
  place: "Место",
  region: "Регион",
  type: "Тип",
  found: "Найдено",
  records: "Записи",
  record: "Карточка",
  number: "Номер",
  from: "С",
  to: "По",
  data: "Данные",
  code: "Код",
  cost: "Стоимость",
  charged: "Списано, ₽",
  price: "Цена",
  description: "Описание",
  year: "Год",
  model: "Модель",
  brand: "Марка",
  color: "Цвет",
  ownershipPeriods: "Периоды регистрации",
  personType: "Тип владельца",
  vin: "VIN",
  plate: "Госномер",
  licensePlate: "Госномер",
  regNumber: "Госномер",
  bodyNumber: "Номер кузова",
  sts: "СТС",
  pts: "ПТС",
  engineVolume: "Объём двигателя, см³",
  powerHp: "Мощность, л.с.",
  powerKwt: "Мощность, кВт",
  maxWeight: "Максимальная масса",
  weightWithoutLoading: "Масса без нагрузки",
  car_mileage: "Пробег, км",
  mileage: "Пробег, км",
  date_of_diagnosis: "Дата осмотра",
  date_of_validity: "Действует до",
  damagePoints: "Места повреждений",
  damageState: "Состояние",
  damageDescription: "Повреждения",
  drive: "Привод",
  transmission: "Коробка передач",
  speeds: "Число передач",
  body: "Кузов",
  engine: "Двигатель",
  series: "Серия",
  fuelText: "Топливо",
  volumeL: "Объём, л",
  volumeCcm: "Объём, см³",
  powerPs: "Мощность, л.с.",
  torqueNm: "Крутящий момент, Н·м",
  variants: "Варианты комплектации",
  modification: "Модификация",
  generation: "Поколение",
  registrationMatch: "Совпадает с регистрацией",
  market: "Рынок",
  assembly: "Сборка",
  city: "Город",
  country: "Страна",
  doors: "Двери",
  isTaxi: "Использование в такси",
  photos: "Фотографии",
  images: "Изображения",
  error: "Ошибка",
  identifiers: "Идентификаторы",
  progress: "Готовность",
  created_at: "Создан",
  finished_at: "Завершён",
};
const label = (k) => (Object.hasOwn(labels, k) ? labels[k] : k);
function value(x) {
  if (x === null) return "—";
  if (typeof x === "boolean") return x ? "Да" : "Нет";
  if (typeof x === "string" && /^https:\/\//i.test(x))
    return `<a target="_blank" rel="noopener noreferrer" href="${esc(x)}">Открыть ссылку ↗</a>`;
  return esc(x);
}
function properties(obj) {
  return (
    Object.entries(obj)
      .map(([key, x]) => {
        const title = Array.isArray(obj)
          ? "№ " + (Number(key) + 1)
          : label(key);
        if (x && typeof x === "object") {
          const hint = Array.isArray(x)
            ? x.length
            : [x.title, x.date, x.name].find((v) => typeof v === "string");
          return `<details><summary>${esc(title)}${hint != null ? " · " + esc(hint) : ""}</summary>${properties(x)}</details>`;
        }
        return `<div class="report-field"><span>${esc(title)}</span><b>${value(x)}</b></div>`;
      })
      .join("") || "<small>Нет записей</small>"
  );
}
export const statuses = {
  done: "Готово",
  running: "В работе",
  queued: "В очереди",
  waiting: "Ожидание",
  not_found: "Сведений нет",
  skipped: "Пропущено",
  failed: "Ошибка",
  cancelled: "Отменено",
};
export function showReport(root, raw) {
  const { blocks, ...meta } = JSON.parse(raw);
  root.innerHTML = `<label>Найти в отчёте<input type="search" placeholder="Например, коробка или ДТП" data-filter></label>
 <div class="report-list"></div>
 <details><summary>Сведения о запросе</summary>${properties(meta)}</details>
 <details><summary>Исходный ответ AvtoVinCod</summary><pre></pre></details>`;
  root.querySelector("pre").textContent = raw;
  const list = root.querySelector(".report-list");
  const entries = blocks.map((block) => {
    const el = document.createElement("details");
    const { name, code, status, data, ...rest } = block;
    const extra = rest.reason || rest.error?.message;
    el.innerHTML = `<summary>${esc(name || code)} <small>${esc(statuses[status] || status)}${typeof data?.found === "number" ? " · найдено " + data.found : ""}</small></summary>${extra ? `<p>${esc(extra)}</p>` : ""}${properties(data ?? {})}<details><summary>О проверке</summary>${properties({ name, code, status, ...rest })}</details>`;
    list.append(el);
    return [el, (el.textContent + " " + code).toLowerCase()];
  });
  const empty = document.createElement("small");
  empty.textContent = "Нет подходящих разделов";
  list.append(empty);
  empty.hidden = true;
  const filter = root.querySelector("[data-filter]");
  filter.onkeydown = (e) => {
    if (e.key === "Enter") e.preventDefault();
  };
  filter.oninput = () => {
    const q = filter.value.trim().toLowerCase();
    let n = 0;
    for (const [el, text] of entries) {
      el.hidden = !text.includes(q);
      if (!el.hidden) n++;
    }
    empty.hidden = !!n;
  };
}
