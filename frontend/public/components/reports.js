import { showReport, statuses } from "./report-details.js";
import { api, esc } from "./core.js";

export function providerSettings(root, settings) {
  const form = document.createElement("form");
  root.prepend(form);
  form.className = "panel-box";
  const render = () => {
    form.innerHTML = `<h3>Внешняя история · AvtoVinCod</h3>
      <small>${settings.connected ? "Подключено" : "Отключено"}. Укажите API-токен с доступом к сводным отчётам. Проверка ключа не заказывает отчёт. Стоимость запрашивается перед каждой покупкой.</small>
      <label>API-токен<input type="password" autocomplete="off" name="token" maxlength="1000" required></label>
      <div class="actions"><button>Проверить и сохранить</button>${settings.connected ? '<button value="disconnect" class="secondary" formnovalidate>Отключить ключ админки</button>' : ""}</div><output></output>`;
  };
  render();
  form.onsubmit = async (e) => {
    e.preventDefault();
    const disconnect = e.submitter?.value === "disconnect";
    const body = disconnect
      ? { disconnect: true }
      : { token: form.elements.token.value };
    form.querySelectorAll("button").forEach((b) => (b.disabled = true));
    try {
      const response = await api("workshop/provider", body);
      settings.connected = response.connected;
      render();
      form.querySelector("output").textContent = disconnect
        ? "Ключ удалён из админки."
        : "Подключение проверено.";
    } catch (err) {
      form.querySelector("output").textContent =
        err.status === 422
          ? "Проверьте ключ и доступ к API отчётов."
          : err.message;
    } finally {
      form.querySelectorAll("button").forEach((b) => (b.disabled = false));
    }
  };
}
const sections = {
  service: "Обслуживание на других СТО",
  probeg: "Техосмотры и пробег",
  accidents: "ДТП · архив",
  gibdd: "Периоды регистрации",
};
function eventText(row) {
  const km = row.mileage ?? row.car_mileage;
  return [
    row.date,
    row.date_of_diagnosis,
    row.from && row.from + " — " + (row.to || "сейчас"),
    row.personType,
    row.type,
    km != null && km + " км",
    row.city,
    row.place || row.region,
    row.description,
    row.damageState,
    row.damageDescription,
  ]
    .filter(Boolean)
    .map(esc)
    .join(" · ");
}
const specs = {
  model: "Модель",
  year: "Год выпуска",
  vin: "VIN",
  plate: "Госномер",
  gearbox: "Коробка передач",
  drive: "Привод",
  body: "Кузов",
  engine: "Двигатель",
  color: "Цвет",
  generation: "Поколение",
  modification: "Модификация",
};
function summary(report) {
  const v = report.vehicle;
  const fields = {
    ...v,
    engine:
      v.engine ||
      [
        v.engineVolume && v.engineVolume + " см³",
        v.powerHp && v.powerHp + " л.с.",
      ]
        .filter(Boolean)
        .join(" · "),
  };
  const choices = report.variants || [];
  const ambiguous = choices.length > 1 && !v.gearbox;
  const entries = Object.entries(report.sections);
  const pending = entries.filter(([, s]) =>
    ["queued", "running", "waiting"].includes(s.status),
  ).length;
  const message = ambiguous
    ? "Несколько вариантов. Выберите комплектацию и сверьте её с автомобилем."
    : !report.sections.decode
      ? "В этом отчёте нет расшифровки VIN. Для коробки передач выберите «Только комплектация»."
      : !v.gearbox && !pending
        ? "Источник не указал коробку передач."
        : "";
  return `<div class="report-specs">${Object.entries(specs)
    .filter(([k]) => fields[k])
    .map(
      ([k, title]) =>
        `<div class="report-field"><span>${title}</span><b>${esc(fields[k])}</b></div>`,
    )
    .join("")}</div>
 ${message ? `<small>${message}</small>` : ""}
 ${choices.length > 1 ? `<label>Вариант комплектации<select data-variant><option value="">Общие характеристики</option>${choices.map((v, i) => `<option value="${i}">${esc([v.title || v.model, v.gearbox, v.drive, v.engine, v.matched && "Совпадает с регистрацией"].filter(Boolean).join(" · "))}</option>`).join("")}</select></label>` : ""}
 <button type="button" data-copy class="secondary">Заполнить пустые поля</button>
 <small data-copy-message></small>
 <b>Проверки · ${entries.length - pending} из ${entries.length}</b>
 ${entries
   .filter(([code]) => sections[code])
   .map(
     ([code, s]) =>
       `<details><summary>${esc(sections[code])} · ${s.rows.length || statuses[s.status] || "Проверка"}</summary>${s.rows.map((row) => `<p>${eventText(row)}</p>`).join("") || "<small>Нет записей в краткой сводке.</small>"}</details>`,
   )
   .join("")}
 ${report.completeData ? `<button class="secondary" type="button" data-details>Все данные отчёта · ${entries.length}</button><div class="report-data" hidden></div>` : ""}`;
}
export function externalHistory(form, { plateApi, report, identifier }) {
  const root = form.querySelector(".external");
  let quote = null,
    scope = "all",
    busy = false;
  const call = (mode, extra = {}) =>
    api("workshop/report", { identifier, mode, ...extra });
  function render() {
    const running = report?.status === "running";
    const archive = report?.archive || [];
    root.innerHTML = `<b>AvtoVinCod · ${esc(identifier)}</b>
 ${
   report
     ? `${archive.length > 1 ? `<label>Архив отчётов<select data-archive>${archive.map((r) => `<option value="${Number(r.id)}" ${r.id === report.id ? "selected" : ""}>№${Number(r.id)} · ${esc(r.created_at)}</option>`).join("")}</select></label>` : ""}
 <small>${esc(report.created)} · ${esc(statuses[report.status] || report.status)} · ${esc(report.cost ?? 0)} ₽</small>${summary(report)}`
     : ""
 }
 ${
   !plateApi
     ? "<small>Для новых отчётов администратору нужно подключить AvtoVinCod.</small>"
     : running
       ? `<small>Сервер сохранит результат, даже если закрыть карточку.</small><button type="button" data-report class="secondary">Обновить готовность</button>`
       : `
 <label>${report ? "Новая проверка" : "Состав отчёта"}<select data-scope><option value="all">Все доступные проверки</option><option value="decode">Только комплектация${report?.vehicle.vin ? " по VIN" : ""}</option></select></label>
 <small>Цена рассчитывается бесплатно. Сведения зависят от источников.</small>
 ${
   quote
     ? `<b>До ${esc(quote.limit)} ₽ · ${esc(quote.lookup)} · проверок в запросе ${Number(quote.count)}</b>
 ${quote.retry ? "<small>Повтор предыдущего запроса с прежним номером операции.</small>" : `<details><summary>Что войдёт в отчёт</summary>${quote.plan.map((b) => `<p>${esc(b.name || b.code)} · ${b.run === "never" ? esc(b.reason || "Недоступно") : b.run === "now" ? "Запустится" : "Зависит от других проверок"}</p>`).join("")}</details>`}
 ${quote.fits ? "" : "<small>Недостаточно средств на счёте AvtoVinCod.</small>"}`
     : ""
 }
 <button type="button" data-report class="${quote?.fits ? "" : "secondary"}">${quote?.fits ? (quote.retry ? "Повторить запрос до " : "Заказать отчёт до ") + esc(quote.limit) + " ₽" : "Узнать цену отчёта"}</button>`
 }
 <output role="status"></output>`;
    const find = (s) => root.querySelector(s);
    if (find("[data-scope]")) {
      const select = find("[data-scope]");
      select.value = scope;
      select.onchange = () => {
        scope = select.value;
        quote = null;
        render();
      };
    }
    if (find("[data-copy]"))
      find("[data-copy]").onclick = () => {
        const variant = find("[data-variant]")?.value;
        const v = {
          ...report.vehicle,
          ...(variant ? report.variants[Number(variant)] : {}),
        };
        const out = find("[data-copy-message]");
        const normalize = (x) =>
          String(x)
            .toUpperCase()
            .replace(/[\s-]/g, "")
            .replace(
              /[АВЕКМНОРСТУХ]/g,
              (l) => "ABEKMHOPCTYX"["АВЕКМНОРСТУХ".indexOf(l)],
            );
        if (
          ["vin", "plate"].some(
            (k) =>
              v[k] &&
              form.elements[k].value &&
              normalize(v[k]) !== normalize(form.elements[k].value),
          )
        ) {
          out.textContent =
            "Проверьте VIN и госномер. Они отличаются от отчёта.";
          return;
        }
        if (!v.engine)
          v.engine = [
            v.engineVolume && v.engineVolume + " см³",
            v.powerHp && v.powerHp + " л.с.",
          ]
            .filter(Boolean)
            .join(" · ");
        let count = 0;
        for (const k of Object.keys(specs)) {
          const el = form.elements[k];
          if (el && !el.value && v[k]) {
            el.value = v[k];
            count++;
          }
        }
        out.textContent = count
          ? "Проверьте данные и сохраните карточку автомобиля."
          : "Нет новых значений для пустых полей.";
      };
    const request = async (mode, params) => {
      if (busy) return;
      busy = true;
      const controls = root.querySelectorAll("button,select");
      controls.forEach((b) => (b.disabled = true));
      const output = find("output");
      output.textContent = "Загружаем…";
      try {
        const res = await call(mode, params);
        output.textContent = "";
        if (mode === "details") {
          const details = find(".report-data");
          showReport(details, res.raw);
          details.hidden = false;
          find("[data-details]").textContent = "Скрыть все данные";
          return;
        }
        if (mode === "quote") quote = res;
        else {
          report = res;
          quote = null;
        }
        render();
      } catch (err) {
        if (mode === "order" && [402, 409, 422].includes(err.status)) {
          quote = null;
          render();
        }
        find("output").textContent =
          {
            402: "Недостаточно средств на счёте AvtoVinCod.",
            404: "Отчёт недоступен.",
            409: "Другая проверка уже запущена. Запросите цену ещё раз.",
            422: "Проверьте идентификатор и доступные источники или обновите расчёт.",
            503: "AvtoVinCod временно недоступен. Повторите запрос.",
          }[err.status] || err.message;
      } finally {
        busy = false;
        controls.forEach((b) => (b.disabled = false));
      }
    };
    const details = find("[data-details]");
    if (details)
      details.onclick = () => {
        const box = find(".report-data");
        if (!box.childElementCount)
          return request("details", { report: report.id });
        box.hidden = !box.hidden;
        details.textContent = box.hidden
          ? "Показать все данные"
          : "Скрыть все данные";
      };
    if (find("[data-archive]"))
      find("[data-archive]").onchange = (e) => {
        const id = Number(e.target.value);
        e.target.value = report.id;
        request("read", { report: id });
      };
    if (find("[data-report]"))
      find("[data-report]").onclick = () =>
        running
          ? request("poll", { report: report.id })
          : quote?.fits
            ? request("order", { ticket: quote.ticket })
            : request("quote", {
                scope,
                report:
                  scope === "decode" && report?.vehicle.vin
                    ? report.id
                    : undefined,
              });
  }
  render();
}
