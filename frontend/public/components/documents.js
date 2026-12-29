import { $, modal, api, show, icon, esc, field } from "./core.js";
import {
  carKey,
  serialize,
  tyumenDate,
  totalCost,
  billable,
} from "./order-utils.js";
import { data, admin } from "./staff.js";
import { types, printDocument } from "./print.js";

const station = "DimaService, Тюмень, ул. Паровозная, 8, стр. 1";
const note = (o, k, label, len = 1000) =>
  `<label>${label}<textarea name="${k}" rows="2" maxlength="${len}">${esc(o[k])}</textarea></label>`;
const select = (k, label, values, value) =>
  `<label>${label}<select name="${k}">${values.map((v) => `<option ${v === value ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></label>`;
const defaults = (o) =>
  note(
    o,
    "company",
    "Исполнитель · наименование или ФИО ИП, адрес регистрации, ОГРН / ОГРНИП и дата регистрации",
    500,
  ) +
  note(o, "payment", "Форма и порядок оплаты", 500) +
  note(
    o,
    "bank",
    "Платёжные реквизиты · ИНН, банк, БИК, расчётный и корреспондентский счета",
    500,
  ) +
  note(o, "warranty", "Сроки и условия гарантии на работы и запчасти");
export function settings(root) {
  root.innerHTML = `<form class="panel-box"><h3>Реквизиты для новых заказов</h3>${defaults({ company: station, ...data.defaults })}<output role="status"></output><button>Сохранить реквизиты</button></form>`;
  const form = root.querySelector("form");
  form.elements.company.required = true;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const out = form.querySelector("output");
    try {
      data.defaults = await api("workshop/settings", serialize(form));
      out.textContent = "Реквизиты сохранены";
    } catch (err) {
      out.textContent = err.message;
    }
  };
}
const rowData = (row) =>
  Object.fromEntries(
    [...row.querySelectorAll("input,select")].map((el) => [el.name, el.value]),
  );
class OrderLines extends HTMLElement {
  set items(lines) {
    this.innerHTML =
      '<div id="lines"></div><div class="order-total"><button type="button" id="add-line" class="secondary">+ Позиция</button><b id="total"></b></div>';
    this.container = this.querySelector("#lines");
    this.querySelector("#add-line").onclick = () =>
      this.add({ state: "На согласовании" });
    lines.forEach((line) => this.add(line));
    this.oninput = () => this.recalc();
  }
  get items() {
    return [...this.container.children].map(rowData);
  }
  recalc() {
    this.querySelector("#total").textContent =
      "В заказе " + totalCost(this.items);
    this.querySelectorAll(".order-line button").forEach(
      (b) => (b.disabled = this.container.children.length === 1),
    );
    this.querySelector("#add-line").disabled = this.items.length >= 60;
  }
  add(l) {
    const row = document.createElement("div");
    row.className = "order-line";
    row.innerHTML =
      field(
        "Работа или материал",
        "title",
        l.title,
        "required list=service-titles",
      ) +
      field(
        "Кол-во",
        "qty",
        l.qty ?? 1,
        'type="number" required min=".001" step=".001" max="999"',
      ) +
      field(
        "Цена, ₽",
        "price",
        l.price,
        'type="number" min="0" max="9999999" step=".01"',
      ) +
      '<button type="button" class="secondary" aria-label="Удалить позицию">×</button>' +
      `<div class="line-meta">${select("group", "Тип", ["Работа", "Запчасть", "Материал"], l.group)}
      ${field("Артикул", "ref", l.ref)}
      ${select("unit", "Ед.", ["шт.", "л", "кг", "м", "нормо-ч", "компл."], l.unit)}
      ${select("state", "Включение в заказ", ["Основная", "На согласовании", "Согласована", "Отказ"], l.state)}</div>`;
    row.querySelector("button").onclick = () => {
      row.remove();
      this.recalc();
    };
    const title = row.querySelector("[name=title]");
    title.onchange = () => {
      const selected = [...$("#service-titles").options].find(
        (o) => o.value === title.value,
      );
      if (selected)
        row.querySelector("[name=price]").value = selected.dataset.price;
      this.recalc();
    };
    this.container.append(row);
    this.recalc();
  }
}
customElements.define("order-lines", OrderLines);
const areas = [
  "Двигатель",
  "Масла и жидкости",
  "Тормоза",
  "Подвеска",
  "Рулевое управление",
  "Трансмиссия",
  "Шины и колёса",
  "Электрика и свет",
  "Кузов и выхлоп",
];
function inspection(o) {
  return areas
    .map((area) => {
      const c = o.checks?.find((c) => c.area === area);
      return `<div class="check-row"><input type="hidden" name="area" value="${area}">${select("result", area, ["Не проверено", "Исправно", "Наблюдать", "Требует ремонта"], c?.result)}${field("Замечания", "note", c?.note)}</div>`;
    })
    .join("");
}
async function archive(visit, form) {
  const root = form.querySelector("#archive");
  try {
    const { documents } = await api("workshop/documents", { visit: visit.id });
    root.innerHTML =
      documents
        .map(
          (d) =>
            `<button type="button" class="recent" data-id="${d.id}">${esc(types[d.kind])} · v${d.revision} · ${esc(d.created_at)}</button>`,
        )
        .join("") || "Печатных версий пока нет";
    root.onclick = async (e) => {
      const id = e.target.closest("button")?.dataset.id;
      if (!id) return;
      try {
        const doc = await api("workshop/documents", {
          visit: visit.id,
          document: id,
        });
        if (modal.open && form.isConnected) printDocument(visit, doc);
      } catch (err) {
        form.querySelector("output").textContent = err.message;
      }
    };
  } catch (err) {
    root.textContent = err.message;
  }
}
async function catalog(form, o) {
  try {
    const { services } = await api("catalog?list=1");
    form.querySelector("#service-titles").innerHTML = services
      .map((s) => {
        const price = s.price?.replace(/\s/g, "").match(/^(\d+)₽$/)?.[1] || "";
        return `<option value="${esc(s.title)}" data-price="${price}">${esc(s.price)}</option>`;
      })
      .join("");
    const select = form.elements.serviceId;
    for (const service of services)
      select.add(
        new Option(
          service.title,
          service.id,
          false,
          service.id === Number(o.serviceId),
        ),
      );
  } catch {
    form.querySelector("output").textContent =
      "Каталог недоступен. Введите работы вручную.";
  }
}
export function editOrder(visit) {
  const saved = visit.work_order && JSON.parse(visit.work_order);
  const o = saved || {
    company: station,
    ...data.defaults,
    date: tyumenDate(),
    technician: data.master?.name ? "Мастер-приёмщик " + data.master.name : "",
    customer: visit.name,
    request: visit.note || visit.service,
    mileage: visit.vehicle?.mileage,
    lines: [{ title: visit.service }],
  };
  show(`<span class="eyebrow">ЗАПИСЬ №${visit.id}</span><h2>Заказ-наряд</h2>
    <p>${esc(visit.name)} · ${esc(visit.car)} · ${esc(carKey(visit))}</p>
    <div class="order-navigation" aria-label="Разделы заказ-наряда">${[["acceptance", "Приёмка", "clipboard-check"], ["inspection", "Осмотр", "scan-line"], ["work", "Работы и запчасти", "wrench"], ["advice", "Рекомендации", "notebook-pen"]].map(([id, title, glyph]) => `<button type="button" data-order-jump="${id}">${icon(glyph)}${title}</button>`).join("")}</div>
    <form id="order"><button hidden value="save" type="submit"></button>
    <div class="fields">${field("Должность и ФИО мастера", "technician", o.technician, "required")}${field("Дата приёмки", "date", o.date, 'required type="date"')}
    ${field("Пробег, км", "mileage", o.mileage, 'type="number" min="0" max="9999999"')}${field("Срок выполнения", "deadline", o.deadline, 'type="date"')}</div>
    <details data-order-section="acceptance"><summary>Заказчик и приёмка</summary>
    ${field("ФИО заказчика", "customer", o.customer || visit.name)}${field("Адрес заказчика", "address", o.address)}
    ${field("Номера основных агрегатов", "aggregates", o.aggregates)}${field("Уровень топлива", "fuel", o.fuel)}
    ${note(o, "request", "Причина обращения")}${note(o, "equipment", "Ключи, документы и комплектация", 800)}
    ${note(o, "condition", "Видимые повреждения и дефекты", 1500)}
    ${note(o, "customerParts", "Запчасти клиента · название, описание, количество, цена, сведения о соответствии", 1500)}
    </details>
    <details data-order-section="inspection"><summary>Осмотр и дефектовка</summary>${inspection(o)}</details>
    <details data-order-section="work" open><summary>Работы и запчасти</summary>
    <small>Дополнительные позиции входят в итог после согласования. Детали клиента указывайте в приёмке.</small>
    <datalist id="service-titles"></datalist><order-lines></order-lines>
    ${note(o, "approval", "Согласование дополнительных работ · с кем, когда и как, номер подписанного приложения", 800)}
    </details>
    <details data-order-section="advice"><summary>Рекомендации клиенту</summary>
    <small>Для публикации сформируйте акт выполненных работ или сохраните его здесь. Рекомендация появится после завершения визита.</small>
    ${note(o, "recommendations", "Что нужно сделать и почему", 1500)}
    <div class="fields">${select("priority", "Срочность", ["Планово", "В ближайшее время", "Срочно"], o.priority)}
    <label>Услуга для записи<select name="serviceId"><option value="0">Диагностика по симптомам</option></select></label>
    ${field("Рекомендуемая дата", "dueDate", o.dueDate, 'type="date"')}${field("Или пробег, км", "dueMileage", o.dueMileage, 'type="number" min="0" max="9999999"')}</div><button class="secondary" value="publish">Сохранить акт для сервисной книжки</button></details>
    <details><summary>Расчёт, гарантия и выдача</summary>
    <div class="fields">${field("Получено, ₽", "prepaid", o.prepaid, 'type="number" min="0" step=".01"')}${field("Дата выдачи", "issued", o.issued, 'type="date"')}</div>
    ${note(o, "returns", "Расход и возврат материалов клиента, снятые детали")}${note(o, "comments", "Замечания при выдаче")}
    ${defaults(o)}</details>
    <details><summary>Архив печатных версий</summary><div id="archive"></div></details>
    <div class="print-actions"><output role="status"></output>
      <button value="save" class="secondary">Сохранить</button>
      <select aria-label="Документ для печати" name="kind">${Object.entries(
        types,
      )
        .map(([k, v]) => `<option value="${k}">${v}</option>`)
        .join("")}</select>
      <button value="print">${icon("file-text")} Открыть документ</button>
    </div></form>`);
  modal.className = "wide order-dialog";
  modal.querySelectorAll("[data-order-jump]").forEach(button => button.onclick = () => {
    const section = modal.querySelector(`[data-order-section="${button.dataset.orderJump}"]`);
    section.open = true;
    section.scrollIntoView({ block: "start" });
    section.querySelector("summary").focus();
  });
  const form = $("#order"),
    lines = form.querySelector("order-lines"),
    out = form.querySelector("output");
  lines.items = o.lines;
  archive(visit, form);
  catalog(form, o);
  form.addEventListener(
    "invalid",
    (e) => {
      const parent = e.target.closest("details");
      if (parent) parent.open = true;
    },
    true,
  );
  form.oninput = () => {
    out.textContent = "";
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const printing = e.submitter?.value === "print";
    const kind = printing
      ? form.elements.kind.value
      : e.submitter?.value === "publish"
        ? "done"
        : "save";
    const values = serialize(form);
    const billed = billable(lines.items);
    const missing = validateDocument(kind, values, lines.items, billed);
    if (missing) {
      out.textContent = missing;
      return;
    }
    const buttons = form.querySelectorAll("button[value]");
    buttons.forEach((b) => (b.disabled = true));
    try {
      const response = await api("workshop/order", {
        ...values,
        kind,
        visit: visit.id,
        revision: visit.revision,
        lines: lines.items,
        checks: [...form.querySelectorAll(".check-row")].map(rowData),
      });
      visit.revision = response.revision;
      visit.work_order = JSON.stringify(response.order);
      if (!form.isConnected || !modal.open) return;
      out.textContent = "Сохранено · версия " + visit.revision;
      if (kind !== "save") archive(visit, form);
      if (printing) printDocument(visit, { ...response, kind });
      admin();
    } catch (err) {
      out.textContent = err.message;
    } finally {
      buttons.forEach((b) => (b.disabled = false));
    }
  };
}
function validateDocument(kind, v, lines, billed) {
  if (!v.company.trim())
    return "Заполните реквизиты исполнителя в разделе расчёта.";
  if ([v.deadline, v.issued].some((date) => date && date < v.date))
    return "Срок выполнения и дата выдачи не могут быть раньше приёмки.";
  if (
    kind === "contract" &&
    (!v.deadline || !v.payment.trim() || !v.address.trim())
  )
    return "Для договора укажите срок выполнения, адрес клиента и порядок оплаты.";
  if (kind === "warranty" && !v.warranty.trim())
    return "Укажите гарантийный срок и условия.";
  if (kind === "invoice" && !v.bank.trim())
    return "Для счёта нужны платёжные реквизиты.";
  if (kind === "extra") {
    const pending = lines.filter((l) => l.state === "На согласовании");
    if (!pending.length || pending.some((l) => !l.price))
      return "Добавьте позиции со статусом «На согласовании» и ценой.";
  }
  if (["done", "contract", "invoice", "warranty", "release"].includes(kind)) {
    if (!billed.length || billed.some((l) => !l.price))
      return "Добавьте основные или согласованные позиции с ценой.";
    if (billed.some((l) => l.state === "Согласована") && !v.approval.trim())
      return "Укажите, как согласованы дополнительные работы.";
  }
}
