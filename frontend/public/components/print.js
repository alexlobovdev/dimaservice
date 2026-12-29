import { modal, $, esc } from "./core.js";
import { money, lineTotal, billable } from "./order-utils.js";

export const types = {
  estimate: "Предварительная смета",
  intake: "Приёмо-сдаточный акт",
  contract: "Договор-заказ-наряд",
  inspection: "Дефектовочная ведомость",
  extra: "Согласование дополнительных работ",
  invoice: "Счёт на оплату",
  done: "Акт выполненных работ",
  release: "Акт выдачи автомобиля",
  warranty: "Гарантийный талон",
};
const date = (s) => (s ? s.split("-").reverse().join(".") : "________________");
const detail = (name, value) =>
  `<p><b>${name}</b> — ${esc(value || "________________________")}</p>`;
const price = (value) =>
  value == null ? "—" : money(Math.round(Number(value) * 100));
const amount = (lines) => lines.reduce((sum, l) => sum + lineTotal(l), 0);
function positions(lines) {
  const groups = ["Работа", "Запчасть", "Материал"];
  const rows = groups
    .map((g, i) => {
      const selected = lines.filter((l) => (l.group || "Работа") === g);
      if (!selected.length) return "";
      return (
        `<tr><th colspan="5">${["Работы", "Запчасти сервиса", "Расходные материалы"][i]}</th></tr>` +
        selected
          .map(
            (l) =>
              `<tr><td>${esc(l.title)} ${esc(l.ref)}${l.state === "На согласовании" ? " (на согласовании)" : l.state === "Согласована" ? " (доп.)" : ""}</td><td>${esc(l.unit || "шт.")}</td><td>${esc(l.qty)}</td><td>${price(l.price)}</td><td>${l.price == null ? "—" : money(lineTotal(l))}</td></tr>`,
          )
          .join("")
      );
    })
    .join("");
  return `<table><thead><tr><th>Наименование и артикул</th><th>Ед.</th><th>Кол-во</th><th>Цена</th><th>Сумма</th></tr></thead><tbody>${rows}</tbody></table>
    <p><b>Итого — ${lines.some((l) => l.price == null) ? "по согласованию" : money(amount(lines))}</b></p>`;
}
function checklist(o) {
  return `<table><thead><tr><th>Узел</th><th>Состояние</th><th>Замечания</th></tr></thead><tbody>${o.checks.map((c) => `<tr><td>${esc(c.area)}</td><td>${esc(c.result)}</td><td>${esc(c.note)}</td></tr>`).join("")}</tbody></table>`;
}
function body(o, kind) {
  const lines = billable(o.lines);
  const request = detail("Причина обращения", o.request);
  const warranty = o.warranty ? detail("Условия гарантии", o.warranty) : "";
  const approval = o.approval ? detail("Согласование", o.approval) : "";
  const recs = o.recommendations
    ? detail(
        "Рекомендации",
        [
          o.priority,
          o.recommendations,
          o.dueDate && "до " + date(o.dueDate),
          o.dueMileage && "к " + o.dueMileage + " км",
        ]
          .filter(Boolean)
          .join(" · "),
      )
    : "";
  const balance = amount(lines) - Math.round((o.prepaid || 0) * 100);
  const payment =
    detail("Порядок оплаты", o.payment) +
    detail("Получено", price(o.prepaid || 0)) +
    detail(
      balance < 0 ? "Переплата" : "Осталось оплатить",
      money(Math.abs(balance)),
    );
  const parts = detail(
    "Запчасти и материалы заказчика, описание, стоимость и соответствие",
    o.customerParts,
  );
  switch (kind) {
    case "estimate":
      return (
        request +
        positions(o.lines.filter((l) => l.state !== "Отказ")) +
        "<p>Расчёт предварительный. До начала работ согласуйте состав заказа и цену.</p>"
      );
    case "intake":
      return (
        request +
        detail("Топливо", o.fuel) +
        detail("Комплектность и ключи", o.equipment) +
        detail("Внешний вид и повреждения", o.condition) +
        parts +
        "<p>Заказчик передал, исполнитель принял автомобиль в указанном состоянии.</p>"
      );
    case "inspection":
      return request + checklist(o) + recs;
    case "contract":
      return (
        request +
        detail("Срок выполнения", date(o.deadline)) +
        positions(lines) +
        parts +
        approval +
        payment +
        warranty +
        "<p>Исполнитель обязуется выполнить указанные работы в установленный срок, заказчик — принять и оплатить результат. Дополнительные работы требуют отдельного согласования.</p>"
      );
    case "extra":
      return (
        positions(o.lines.filter((l) => l.state === "На согласовании")) +
        detail("Новый срок выполнения", date(o.deadline)) +
        "<p>Решение заказчика — □ согласовано &nbsp; □ отказ &nbsp; Дата и время ________________</p>"
      );
    case "invoice":
      return detail("Платёжные реквизиты", o.bank) + positions(lines) + payment;
    case "done":
      return (
        positions(lines) +
        approval +
        payment +
        detail("Материалы заказчика и снятые детали", o.returns) +
        warranty +
        recs +
        detail("Замечания к работам", o.comments)
      );
    case "release":
      return (
        detail("Комплектность при приёмке", o.equipment) +
        detail("Снятые детали и остатки материалов", o.returns) +
        detail("Замечания при выдаче", o.comments) +
        "<p>Исполнитель передал автомобиль, заказчик получил автомобиль, ключи и документы.</p>"
      );
    case "warranty":
      return (
        detail("Дата выдачи", date(o.issued)) +
        positions(lines) +
        warranty +
        recs
      );
  }
}
export function printDocument(visit, { kind, order: o, revision }) {
  const car = o.vehicle || {},
    c = o.contact;
  const vehicle = [
    car.model || c.car,
    car.year,
    car.color,
    car.plate,
    car.vin,
    !o.vehicle && c.identifier,
    o.mileage && o.mileage + " км",
  ]
    .filter(Boolean)
    .join(" · ");
  const documentTitle = types[kind] + " №" + visit.id + "-" + revision;
  const sheet = document.createElement("div");
  sheet.id = "paper";
  const stamp = ["contract", "intake"].includes(kind)
    ? o.date
    : ["release", "done", "warranty"].includes(kind)
      ? o.issued || o.created
      : o.created;
  sheet.innerHTML = `<small>DimaService · Тюмень, Паровозная, 8, стр. 1 · Заказ №${visit.id} от ${date(o.date)}</small><h1>${documentTitle}</h1>
  <p>г. Тюмень · ${date(stamp)}</p>
  ${detail("Исполнитель", o.company)}${detail("Заказчик", [o.customer || c.name, c.phone, o.address].filter(Boolean).join(", "))}
  ${detail("Автомобиль", vehicle)}${kind === "contract" || o.aggregates ? detail("Номера агрегатов", o.aggregates) : ""}
  ${body(o, kind)}
  <div class="signatures"><p>Исполнитель ___________________ / ${esc(o.technician)} &nbsp; М.П. (при наличии)</p>
  <p>Заказчик __________________ / ${esc(o.customer || c.name)}</p></div>`;
  document.body.append(sheet);
  const previous = document.title;
  document.title = documentTitle;
  modal.close();
  window.addEventListener(
    "afterprint",
    () => {
      sheet.remove();
      document.title = previous;
      if (!modal.open && $("#order")) modal.showModal();
    },
    { once: true },
  );
  window.print();
}
