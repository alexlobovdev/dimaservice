// All calls use the active staff credential held by app.js in memory.
const statuses = ["Новая", "Подтверждена", "В работе", "Выполнена", "Отменена"];
const tyumenDate = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Yekaterinburg" });
const money = (cents) =>
  (cents / 100).toLocaleString("ru-RU", { minimumFractionDigits: 2 }) + " ₽";
const lineTotal = (line) =>
  Math.round(Number(line.price) * 100) * Number(line.qty);
const totalCost = (lines) =>
  money(lines.reduce((sum, line) => sum + lineTotal(line), 0));
const carKey = (v) => v.vehicle?.plate || v.vehicle?.vin || v.identifier || "";
const serialize = (form) => Object.fromEntries(new FormData(form));
let filterText = "",
  filterStatus = "";
function visitList(root, visits) {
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
      <button data-order="${v.id}">${icon("printer")} ${v.work_order ? "Открыть акт" : "Оформить акт"}</button></div></article>`,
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
      modal.className = "wide";
      vehicleSearch($("#car-search"), v);
    };
    paint();
  };
  $("#visit-query").oninput = $("#visit-filter").onchange = render;
  render();
}
function vehicleSearch(root, visit) {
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
        ${order ? `<p>${order.lines.map((l) => esc(l.title)).join(", ")}</p><b>${totalCost(order.lines)}</b> ${order.mileage ? esc(order.mileage) + " км" : ""}<p>${esc(order.recommendations)}</p>` : ""}</div>`;
        })
        .join("") || '<p class="muted">Визитов ещё не было.</p>'
    }</div></div>`;
  const form = root.querySelector("form");
  const output = form.querySelector("output");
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
function editOrder(visit) {
  const saved = visit.work_order && JSON.parse(visit.work_order);
  const order = saved || {
    company: "DimaService, Тюмень, ул. Паровозная, 8, стр. 1",
    date: tyumenDate(),
    mileage: visit.vehicle?.mileage,
    lines: [{ title: visit.service, qty: 1, price: "" }],
  };
  show(`<span class="eyebrow">ЗАПИСЬ №${visit.id}</span><h2>Акты обслуживания</h2>
  <p>${esc(visit.name)} · ${esc(visit.car)} · ${esc(carKey(visit))}</p>
  <form id="order"><div class="fields">
    <label>Исполнитель и реквизиты<textarea name="company" required maxlength="500">${esc(order.company)}</textarea></label>
    ${field("Мастер", "technician", order.technician, "required")}
    ${field("Дата акта", "date", order.date, 'required type="date"')}
    ${field("Пробег, км", "mileage", order.mileage, 'type="number" min="0" max="9999999"')}
  </div>
  <label>Состояние, комплектация и повреждения при приёмке<textarea name="condition" maxlength="1500">${esc(order.condition)}</textarea></label>
  <div id="lines"></div>
  <div class="order-total"><button type="button" id="add-line" class="secondary">+ Позиция</button><b id="total"></b></div>
  <label>Результат и рекомендации<textarea name="recommendations" maxlength="1500">${esc(order.recommendations)}</textarea></label>
  <small>При печати данные сохранятся. Если цена ещё неизвестна, оставьте её пустой для акта приёмки.</small>
  <output role="status"></output>
  <div class="actions"><button value="save">Сохранить</button><button value="intake" class="secondary">${icon("printer")} Приёмка</button><button value="done" class="secondary">${icon("printer")} Выполненные работы</button></div></form>`);
  modal.className = "wide";
  const form = $("#order"),
    container = $("#lines"),
    output = form.querySelector("output");
  const rows = () =>
    [...container.children].map((row) =>
      Object.fromEntries(
        [...row.querySelectorAll("input")].map((input) => [
          input.name,
          input.value,
        ]),
      ),
    );
  function recalc() {
    $("#total").textContent = "Итого " + totalCost(rows());
    container
      .querySelectorAll("button")
      .forEach((b) => (b.disabled = container.children.length === 1));
    $("#add-line").disabled = container.children.length >= 60;
    output.textContent = "";
  }
  function add({ title = "", qty = 1, price = "" } = {}) {
    const row = document.createElement("div");
    row.className = "order-line";
    row.innerHTML =
      field("Работа или материал", "title", title, "required") +
      field("Кол-во", "qty", qty, 'type="number" required min="1" max="999"') +
      field(
        "Цена, ₽",
        "price",
        price,
        'type="number" min="0" max="9999999" step=".01"',
      ) +
      '<button type="button" class="secondary" aria-label="Удалить позицию">×</button>';
    row.querySelector("button").onclick = () => {
      row.remove();
      recalc();
    };
    container.append(row);
    recalc();
  }
  order.lines.forEach(add);
  $("#add-line").onclick = () => add();
  form.oninput = recalc;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const mode = e.submitter?.value || "save",
      lines = rows();
    if (mode === "done" && lines.some((l) => !l.price)) {
      output.textContent =
        "Для акта выполненных работ заполните цену каждой позиции.";
      return;
    }
    const { title, qty, price, ...fields } = serialize(form);
    const actions = form.querySelectorAll(".actions button");
    actions.forEach((b) => (b.disabled = true));
    try {
      const response = await api("workshop/order", {
        ...fields,
        visit: visit.id,
        revision: visit.revision,
        lines,
      });
      visit.revision = response.revision;
      visit.work_order = JSON.stringify(response.order);
      output.textContent = "Акт сохранён";
      if (!form.isConnected || !modal.open) return;
      if (mode !== "save") printOrder(visit, response.order, mode === "intake");
      admin();
    } catch (err) {
      output.textContent = err.message;
    } finally {
      actions.forEach((b) => (b.disabled = false));
    }
  };
}
function printOrder(visit, order, intake) {
  const car = order.vehicle || {},
    documentTitle = intake
      ? "Акт приёма-передачи автомобиля"
      : "Акт выполненных работ";
  const vehicle = [
    car.model || visit.car,
    car.year,
    car.color,
    car.plate,
    car.vin,
    !order.vehicle && visit.identifier,
    order.mileage && order.mileage + " км",
  ]
    .filter(Boolean)
    .join(" · ");
  const sheet = document.createElement("div");
  sheet.id = "paper";
  sheet.innerHTML = `<h1>${documentTitle} №${visit.id}</h1>
    <p>г. Тюмень · ${esc(order.date.split("-").reverse().join("."))}</p>
    <p><b>Исполнитель</b> — ${esc(order.company)}</p>
    <p><b>Заказчик</b> — ${esc(visit.name)}, ${esc(visit.phone)}</p>
    <p><b>Автомобиль</b> — ${esc(vehicle)}</p>
    ${intake ? `<p><b>Обращение</b> — ${esc(visit.note || visit.service)}</p><p><b>Состояние и комплектация</b> — ${esc(order.condition || "______________________________")}</p>` : ""}
    <table><thead><tr><th>№</th><th>${intake ? "Согласованные работы и материалы" : "Работы и материалы"}</th><th>Кол-во</th><th>Цена</th><th>Сумма</th></tr></thead>
    <tbody>${order.lines.map((line, i) => `<tr><td>${i + 1}</td><td>${esc(line.title)}</td><td>${esc(line.qty)}</td><td>${line.price == null ? "—" : money(Math.round(line.price * 100))}</td><td>${line.price == null ? "—" : money(lineTotal(line))}</td></tr>`).join("")}</tbody></table>
    <div class="signatures"><p><b>${intake ? "Предварительная стоимость" : "Итого"} — ${order.lines.some((l) => l.price == null) ? "по согласованию" : totalCost(order.lines)}</b></p>
    ${!intake && order.recommendations ? `<p>Рекомендации — ${esc(order.recommendations)}</p>` : ""}
    <p>${intake ? "Заказчик передал, а исполнитель принял автомобиль в указанном состоянии." : "Исполнитель передал результат работ и автомобиль заказчику."}</p>
    <p>Замечания ___________________________________________________________</p>
    <p>Мастер ___________________ / ${esc(order.technician)}</p><p>Заказчик __________________ / ${esc(visit.name)}</p></div>`;
  document.body.append(sheet);
  const previous = document.title;
  document.title = documentTitle + " №" + visit.id;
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
