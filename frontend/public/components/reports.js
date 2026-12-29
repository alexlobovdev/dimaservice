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
const statuses = {
  done: "Готово",
  not_found: "Сведений нет",
  skipped: "Источник недоступен",
  failed: "Ошибка источника",
  cancelled: "Отменено",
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
export function externalHistory(form, { plateApi, report, identifier }) {
  const root = form.querySelector(".external");
  let quote = null,
    reference = null;
  const render = () => {
    const v = report?.vehicle || {};
    root.innerHTML = `<b>Внешняя история · ${esc(identifier)}</b>
      <small>${plateApi ? "Проверка через AvtoVinCod. Состав данных зависит от источников." : "Сервисные записи других СТО, пробег, ДТП и регистрации доступны после подключения AvtoVinCod администратором."}</small>
      ${
        report
          ? `<p>${esc([v.model, v.year, v.color, v.vin, v.plate, v.powerHp && v.powerHp + " л.с."].filter(Boolean).join(" · "))}</p>
      <small>Отчёт от ${esc(report.created)} · ${esc(report.cost ?? 0)} ₽</small>
      ${Object.entries(report.sections)
        .map(
          ([code, s]) =>
            `<details><summary>${esc(sections[code])} · ${s.rows.length || statuses[s.status] || "Проверка"}</summary>${s.rows.map((row) => `<p>${eventText(row)}</p>`).join("") || "<small>По этому разделу нет данных в отчёте.</small>"}</details>`,
        )
        .join("")}
      <button type="button" data-copy class="secondary">Заполнить пустые поля</button>`
          : ""
      }
      ${quote?.unavailable?.length ? `<small>Недоступно для этой проверки · ${quote.unavailable.map((code) => esc(sections[code])).join(", ")}</small>` : ""}
      ${quote?.retry ? "<small>Предыдущий запрос остался без ответа. Повтор использует тот же номер операции.</small>" : ""}
      ${plateApi ? `<button type="button" data-report class="secondary">${report?.status === "running" ? "Обновить готовность" : quote ? (quote.retry ? "Повторить запрос до " : "Заказать отчёт до ") + esc(quote.limit) + " ₽" : "Узнать цену отчёта"}</button>` : ""}
      <output role="status"></output>`;
    const copy = root.querySelector("[data-copy]");
    if (copy)
      copy.onclick = () => {
        if (
          ["vin", "plate"].some(
            (k) =>
              v[k] && form.elements[k].value && v[k] !== form.elements[k].value,
          )
        ) {
          root.querySelector("output").textContent =
            "Проверьте VIN и госномер. Они отличаются от отчёта.";
          return;
        }
        for (const k of ["vin", "plate", "model", "year", "color"])
          if (v[k] && !form.elements[k].value) form.elements[k].value = v[k];
        if (v.powerHp && !form.elements.engine.value)
          form.elements.engine.value = [
            v.engineVolume && v.engineVolume + " см³",
            v.powerHp + " л.с.",
          ]
            .filter(Boolean)
            .join(" · ");
      };
    const button = root.querySelector("[data-report]");
    if (!button) return;
    button.onclick = async () => {
      const mode =
        report?.status === "running" ? "poll" : quote ? "order" : "quote";
      button.disabled = true;
      root.querySelector("output").textContent = "Запрос к провайдеру…";
      try {
        const result = await api("workshop/report", {
          identifier,
          mode,
          report: report?.id,
          limit: quote?.limit,
          reference: reference || undefined,
        });
        if (mode === "quote") {
          if (!result.fits || !(result.limit > 0))
            throw Error("Проверьте баланс и подключённые источники.");
          quote = result;
          reference = crypto.randomUUID();
        } else {
          report = result;
          quote = null;
        }
        render();
      } catch (err) {
        root.querySelector("output").textContent =
          err.status === 422
            ? "Проверьте номер, стоимость и доступность источников. Тестовые номера исключены."
            : err.status === 402
              ? "Проверьте баланс провайдера."
              : err.status === 503
                ? "Сервис отчётов недоступен. Проверьте подключение."
                : err.message;
        if (mode === "order" && [422, 402, 409].includes(err.status)) {
          quote = null;
          reference = null;
          button.textContent = "Узнать цену отчёта";
        }
        button.disabled = false;
      }
    };
  };
  render();
}
