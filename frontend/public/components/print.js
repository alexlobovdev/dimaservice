import { modal, esc, icon, paint } from "./core.js";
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
  `<div class="document-detail"><span>${name}</span><p>${esc(value || "Не указано")}</p></div>`;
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
        `<tr class="document-group"><th colspan="5">${["Работы", "Запчасти сервиса", "Расходные материалы"][i]}</th></tr>` +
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
    <div class="document-total"><span>Итого по документу</span><strong>${lines.some((l) => l.price == null) ? "По согласованию" : money(amount(lines))}</strong></div>`;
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
  const car = o.vehicle || {}, c = o.contact || visit;
  const documentTitle = types[kind] + " №" + visit.id + "-" + revision;
  const stamp = ["contract", "intake"].includes(kind) ? o.date : ["release", "done", "warranty"].includes(kind) ? o.issued || o.created : o.created;
  const sheet = document.createElement("div");
  sheet.id = "paper";
  sheet.dataset.kind = kind;
  sheet.innerHTML = `<div class="document-brand"><b>DIMA<span>SERVICE</span></b><div>Автосервис · Тюмень<small>Паровозная, 8, стр. 1</small></div></div>
    <div class="document-heading"><span>ЗАКАЗ №${Number(visit.id)} · ВЕРСИЯ ${Number(revision)}</span><h1>${esc(types[kind])}</h1><div><b>№ ${Number(visit.id)}-${Number(revision)}</b><span>г. Тюмень · ${esc(date(stamp?.slice(0, 10)))}</span></div></div>
    <div class="document-parties">${detail("Исполнитель", o.company)}${detail("Заказчик", [o.customer || c.name, c.phone, o.address].filter(Boolean).join("\n"))}</div>
    <section class="document-vehicle"><h2>Автомобиль</h2><strong>${esc([car.model || c.car, car.year, car.color].filter(Boolean).join(" · "))}</strong><div>${detail("Госномер / VIN", [car.plate, car.vin, !o.vehicle && c.identifier].filter(Boolean).join(" · "))}${detail("Пробег при приёмке", o.mileage != null ? Number(o.mileage).toLocaleString("ru-RU") + " км" : "")}</div>${kind === "contract" || o.aggregates ? detail("Номера агрегатов", o.aggregates) : ""}</section>
    <section class="document-body">${body(o, kind)}</section>
    <div class="signatures"><div><span>Исполнитель</span><b>${esc(o.technician || "Мастер-приёмщик")}</b><p>Подпись ____________________</p><small>М.П. (при наличии)</small></div><div><span>Заказчик</span><b>${esc(o.customer || c.name)}</b><p>Подпись ____________________</p><small>С документом ознакомлен</small></div></div>
    <div class="document-footer">DimaService · Заказ №${Number(visit.id)} от ${esc(date(o.date))}<span>${esc(types[kind])} · №${Number(visit.id)}-${Number(revision)}</span></div>`;
  const previous = { nodes: [...modal.childNodes], className: modal.className, label: modal.getAttribute("aria-label"), scroll: modal.scrollTop, focus: document.activeElement };
  modal.replaceChildren();
  modal.className = "document-dialog";
  modal.setAttribute("aria-label", "Просмотр документа: " + types[kind]);
  modal.innerHTML = `<div class="document-toolbar"><button type="button" data-document-back>${icon("arrow-left")} К заказ-наряду</button><div><b>${esc(types[kind])}</b><small>Предпросмотр · формат A4</small></div><button type="button" data-document-print>${icon("printer")} Печать / PDF</button></div><output role="status"></output><div class="paper-preview"></div>`;
  const preview = modal.querySelector(".paper-preview");
  preview.append(sheet);
  function back() {
    modal.removeEventListener("cancel", cancel);
    modal.replaceChildren(...previous.nodes);
    modal.className = previous.className;
    modal.setAttribute("aria-label", previous.label || "Заказ-наряд");
    modal.scrollTop = previous.scroll;
    previous.focus?.focus({ preventScroll: true });
  }
  function cancel(e) { e.preventDefault(); back(); }
  modal.addEventListener("cancel", cancel);
  modal.querySelector("[data-document-back]").onclick = back;
  modal.querySelector("[data-document-print]").onclick = () => {
    const title = document.title, scroll = modal.scrollTop;
    document.title = documentTitle;
    document.body.append(sheet);
    modal.close();
    const restore = () => {
      window.removeEventListener("afterprint", restore);
      document.title = title;
      preview.append(sheet);
      if (!modal.open) modal.showModal();
      modal.scrollTop = scroll;
    };
    window.addEventListener("afterprint", restore, { once: true });
    try { window.print(); } catch {
      restore();
      modal.querySelector("output").textContent = "Не удалось открыть печать. Повторите попытку.";
    }
  };
  modal.scrollTop = 0;
  if (!modal.open) modal.showModal();
  paint();
  modal.querySelector("[data-document-print]").focus({ preventScroll: true });
}
