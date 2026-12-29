import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";

const server = createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  if (
    [
      "/app.js",
      "/http-guard.js",
      "/style.css",
      "/icons.js",
      "/car.jpg",
    ].includes(path) ||
    /^\/components\/[a-z-]+\.(js|css)$/.test(path)
  ) {
    res.setHeader(
      "Content-Type",
      path.endsWith(".js")
        ? "text/javascript"
        : path.endsWith(".css")
          ? "text/css"
          : "image/jpeg",
    );
    res.end(await readFile(new URL("./public" + path, import.meta.url)));
  } else {
    const shell = await readFile(
      new URL("./public/index.html", import.meta.url),
      "utf8",
    );
    res.setHeader("Content-Type", "text/html");
    res.end(
      shell.replace(
        "<main>Загрузка…</main>",
        '<main><div class="search"><input aria-label="Поиск"></div><div class="grid"></div></main>',
      ),
    );
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const root = `http://127.0.0.1:${server.address().port}`;
let browser;
try {
  browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || undefined,
    headless: true,
  });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 1000 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  let slots = [
    "2026-12-29 10:00",
    "2026-12-29 10:30",
    "2026-12-31 15:00",
    "2027-01-02 11:00",
  ];
  let conflict = false,
    offline = false,
    payload;
  const services = [
    {
      id: 1,
      title: "Замена масла",
      minutes: 60,
      price: "от 1 000 ₽",
      details: "Масло и фильтр",
      url: "/uslugi/maslo-1",
    },
  ];
  await page.route("**/api/**", async (route) => {
    if (offline) return route.abort();
    if (route.request().url().includes("/book")) {
      payload = route.request().postDataJSON();
      if (conflict) {
        slots = ["2027-01-02 11:00"];
        return route.fulfill({ status: 409, json: {} });
      }
      return route.fulfill({
        json: { id: 42, token: "test-guest-token", links: [] },
      });
    }
    return route.fulfill({ json: { services, slots } });
  });
  await page.goto(root);
  await page.click("#start");
  await page.waitForSelector("#service-filter");
  await page.fill("#service-filter", "несуществующая");
  assert(await page.locator("#no-services").isVisible());
  await page.fill("#service-filter", "масло");
  await page.click('.choices [data-book="1"]');
  await page.waitForSelector("#calendar-days button");
  assert(await page.locator("#continue").isDisabled());
  assert(await page.locator('[data-date="2026-12-28"]').isDisabled());
  assert.equal(
    await page.locator('[data-date="2026-12-29"]').getAttribute("aria-pressed"),
    "true",
  );
  await page.click("#next-month");
  assert.equal(
    await page.locator('[data-date="2027-01-02"]').getAttribute("aria-pressed"),
    "true",
  );
  await page.click("#prev-month");
  await page.click('[data-slot="2026-12-29 10:00"]');
  await page.click("#continue");
  await page.fill('[name="name"]', "Анна");
  await page.fill('[name="phone"]', "+7 999 123-45-67");
  await page.fill('[name="car"]', "Kia Rio, 2018");
  await page.fill('[name="note"]', "Проверить масло");
  await page.click("#back");
  await page.click('[data-date="2026-12-31"]');
  assert(await page.locator("#continue").isDisabled());
  await page.click('[data-slot="2026-12-31 15:00"]');
  await page.click("#continue");
  assert.equal(await page.inputValue('[name="name"]'), "Анна");
  conflict = true;
  await page.click("#send-booking");
  await page.waitForSelector("#schedule-error:not(:empty)");
  await page.waitForSelector('[data-slot="2027-01-02 11:00"]');
  assert(await page.locator("#continue").isDisabled());
  await page.click('[data-slot="2027-01-02 11:00"]');
  await page.click("#continue");
  assert.equal(await page.inputValue('[name="car"]'), "Kia Rio, 2018");
  conflict = false;
  await page.click("#send-booking");
  await page.waitForSelector("#done");
  assert.equal(payload.slot, "2027-01-02 11:00");
  assert.equal(payload.name, "Анна");
  assert.equal(payload.id, 1);
  assert(await page.locator("dialog").getByText("ЗАЯВКА №42").isVisible());
  assert.equal(
    await page.evaluate(() => sessionStorage.getItem("client")),
    "test-guest-token",
  );
  await page.click("#done");
  slots = [];
  await page.evaluate(async () =>
    (await import("/components/booking.js")).book(1),
  );
  assert(await page.locator("#schedule-empty").isVisible());
  assert(await page.locator("#continue").isDisabled());
  await page.click(".close");
  offline = true;
  await page.evaluate(async () =>
    (await import("/components/booking.js")).book(1),
  );
  assert(await page.getByText("Не удалось загрузить календарь").isVisible());
  offline = false;
  slots = ["2026-12-29 10:00", "2026-12-29 10:30", "2027-01-02 11:00"];
  await page.click("dialog [data-book]");
  await page.waitForSelector("#calendar-days button");
  for (const width of [320, 375, 768, 1280]) {
    await page.setViewportSize({ width, height: 812 });
    assert(
      await page
        .locator("dialog")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
      `Calendar overflow at ${width}px`,
    );
  }
  await page.setViewportSize({ width: 375, height: 812 });
  await page.click('[data-slot="2026-12-29 10:00"]');
  await page.click("#continue");
  await page.fill('[name="phone"]', "123");
  assert.equal(
    await page.locator('[name="phone"]').evaluate((el) => el.checkValidity()),
    false,
  );
  assert(
    await page
      .locator("dialog")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("dialog").evaluate((el) => el.open), false);
  await page.goto(root + "/#diagnosis");
  await page.waitForSelector("#calendar-days button");
  const visit = {
    id: 12,
    name: "Анна",
    phone: "+79000000000",
    car: "Kia Rio",
    identifier: "А123ВС72",
    service: "Замена масла",
    minutes: 60,
    status: "Выполнена",
    slot: slots[0],
    revision: 0,
  };
  const report = {
    recommendations: "Проверить подвеску",
    priority: "Срочно",
    serviceId: 1,
    revision: 1,
    lines: [{ group: "Работа", title: "Осмотр", qty: 1, price: 1500 }],
    checks: [],
  };
  let savedVehicleReport = null, providerEnabled = true;
  await page.route("**/api/**", async (route) => {
    const request = route.request(),
      url = new URL(request.url()).pathname;
    const respond = (json) => route.fulfill({ json });
    if (url === "/api/staff/login") return respond({ token: "test-staff" });
    if (url === "/api/manage")
      return respond({ visits: [visit], defaults: {} });
    if (url === "/api/client/history")
      return respond({ visits: [{ ...visit, report }] });
    if (url === "/api/client/resolve") return respond([]);
    if (url === "/api/workshop/lookup")
      return respond({
        vehicle: { plate: visit.identifier, model: visit.car },
        identifier: visit.identifier,
        history: [visit],
        plateApi: providerEnabled,
        report: savedVehicleReport,
      });
    if (url === "/api/workshop/report") {
      const params = request.postDataJSON();
      if (params.mode === "quote")
        return respond({
          ticket: "approved",
          limit: 75.5,
          fits: true,
          count: 36,
          plan: [{ name: "Расшифровка VIN", run: "now" }],
        });
      if (params.mode === "order" && params.ticket === "approved")
        return respond(savedVehicleReport = {
          id: 3,
          status: "done",
          vehicle: {
            model: "Обновлённая модель",
            gearbox: "6AT",
            drive: "FWD",
            body: "Седан",
          },
          completeData: true,
          sections: { decode: { status: "done", rows: [] } },
          archive: [{ id: 3, created_at: "2026-12-29" }],
        });
      if (params.mode === "details")
        return respond({
          raw: JSON.stringify({
            blocks: [
              {
                code: "decode",
                name: "Расшифровка VIN",
                status: "done",
                data: {
                  variants: [
                    {
                      transmission: { name: "6AT" },
                      extra: "<img src=x onerror=alert(1)>",
                    },
                  ],
                },
              },
              {
                code: "test",
                name: "Новый источник",
                status: "done",
                data: { extra: "12345" },
              },
              {
                code: "probeg", status: "done",
                data: { records: [
                  { date_of_diagnosis: "2025-04-10", car_mileage: 125000 },
                  { date_of_diagnosis: "2020-04-10", car_mileage: 80000 },
                  { date_of_diagnosis: "2023-04-10", car_mileage: 75000 },
                ] },
              },
              {
                code: "gibdd", status: "done",
                data: { record: { ownershipPeriods: [
                  { from: "2015-02-01", to: "2020-05-12", personType: "Физическое лицо" },
                  { from: "2020-05-12", personType: "Юридическое лицо" },
                ] } },
              },
              {
                code: "accidents", status: "done",
                data: { records: [
                  { date: "2018-05-10", type: "Столкновение", damageDescription: "Задний бампер" },
                  { date: "2024-08-12", type: "Наезд", damageDescription: "Переднее крыло" },
                ] },
              },
              { code: "score", status: "done", data: { status: { restricted: false, wanted: false, spec_wanted: false } } },
              { code: "osago_history", status: "done", data: { policies: [{ companyName: "Страховая компания", startDate: "2026-01-01", endDate: "2027-01-01", isActive: true }] } },
              { code: "pledge", status: "failed", data: { found: 0 }, reason: "Источник временно недоступен" },
              ...Array.from({ length: 28 }, (_, i) => ({ code: "extra_" + i, name: "Проверка " + (i + 1), status: "not_found" })),
            ],
          }),
        });
    }
    if (url === "/api/workshop/documents") return respond({ documents: [] });
    if (url === "/api/workshop/order")
      return respond({
        order: {
          ...request.postDataJSON(),
          contact: visit,
          created: "2026-12-29",
        },
        revision: 1,
      });
    return route.fallback();
  });
  await page.goto(root + "/client");
  await page.click("[data-resolve]");
  await page.waitForSelector("[data-follow]", { state: "detached" });
  await page.click(".timeline summary");
  await page.click("[data-resolve]");
  await page.click("[data-follow]");
  await page.locator("[data-slot]").first().click();
  await page.click("#continue");
  assert.equal(await page.inputValue('[name="identifier"]'), visit.identifier);
  assert(
    (await page.inputValue('[name="note"]')).includes(report.recommendations),
  );
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto(root + "/master");
  await page.fill('[name="email"]', "master@example.com");
  await page.fill('[name="password"]', "master-pass");
  await page.click('.panel button[type="submit"]');
  await page.click("[data-car]");
  await page.waitForSelector('[name="vin"]');
  assert.equal(await page.inputValue('[name="plate"]'), visit.identifier);
  await page.click("[data-report]");
  await page.getByRole("button", { name: "Заказать отчёт до 75,5 ₽" }).click();
  await page.click("[data-copy]");
  assert.equal(await page.inputValue("[name=gearbox]"), "6AT");
  assert.equal(await page.inputValue("[name=model]"), visit.car);
  assert.equal(await page.locator('.auto-nav [data-pane="report"] span').textContent(), "36");
  assert(await page.locator('[data-panel="edit"]').isVisible());
  await page.click('.auto-nav [data-pane="overview"]');
  await page.click("[data-details]");
  await page.fill("[data-filter]", "коробка");
  assert.equal(await page.locator(".report-list>details:visible").count(), 1);
  assert(await page.locator('.report-body').getByText("6AT", { exact: true }).first().isVisible());
  assert.equal(await page.locator(".report-data img").count(), 0);
  await page.locator(".report-meta > summary").click();
  assert(
    (await page.locator(".report-data pre").textContent()).includes(
      "Новый источник",
    ),
  );
  await page.fill('[data-filter]', '12345');
  assert(await page.locator('.report-field').getByText('12345', { exact: true }).isVisible());
  await page.fill('[data-filter]', 'нет такого значения');
  assert.equal(await page.locator('.report-block').count(), 0);
  await page.fill('[data-filter]', '');
  await page.click('[data-group="legal"]');
  assert.equal(await page.locator('.report-block').count(), 2);
  assert.equal(await page.locator('.report-block').last().locator('.report-state').textContent(), 'Ошибка');
  await page.click('[data-group="ownership"]');
  assert.equal(await page.locator('.report-body .auto-event').first().locator('small').textContent(), 'Юридическое лицо');
  await page.click('[data-group="damages"]');
  assert.equal(await page.locator('.report-body .auto-event strong').first().textContent(), 'Наезд');
  await page.click('[data-group="mileage"]');
  assert(await page.locator('.report-body .car-plot svg').isVisible());
  assert.equal(await page.locator('.car-mileage tbody tr').count(), 3);
  assert.equal(await page.locator('.car-mileage .decrease').count(), 1);
  assert(await page.locator('.report-body .auto-warning').isVisible());
  for (const width of [320, 390, 1024]) {
    await page.setViewportSize({ width, height: 840 });
    for (const pane of ['overview', 'report', 'history', 'edit']) {
      await page.click(`.auto-nav [data-pane="${pane}"]`);
      assert(
        await page.locator('dialog').evaluate((el) => el.scrollWidth <= el.clientWidth),
        `${pane} overflow ${width}`,
      );
      assert.equal(await page.locator('[data-panel]:visible').count(), 1);
    }
    await page.click('.auto-nav [data-pane="report"]');
    if (width < 760) {
      await page.selectOption('[data-category]', 'ownership');
      assert.equal(await page.locator('.report-body .auto-event').count(), 2);
      await page.selectOption('[data-category]', 'mileage');
    }
  }

  await page.click(".close");
  providerEnabled = false;
  await page.click('[data-car]');
  await page.waitForSelector('.auto-overview .car-plot svg');
  assert.equal(await page.locator('[data-report]').count(), 0);
  await page.click('.auto-indicators [data-jump="damages"]');
  assert.equal(await page.locator('.report-body .auto-event').count(), 2);
  await page.click('.auto-nav [data-pane="overview"]');
  await page.click('.auto-indicators [data-jump="ownership"]');
  assert.equal(await page.locator('.report-body .auto-event').count(), 2);
  await page.click(".close");
  await page.click("[data-order]");
  await page.fill('[name="technician"]', "Мастер");
  await page.fill('[name="price"]', "1230.50");
  await page.click("#add-line");
  await page
    .locator('#lines [name="title"]')
    .last()
    .fill("Несогласованная работа");
  await page.locator('#lines [name="price"]').last().fill("500");
  assert.equal(await page.locator('[name="kind"] option').count(), 9);
  for (const width of [320, 390, 1024]) {
    await page.setViewportSize({ width, height: 840 });
    assert(
      await page
        .locator("dialog")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
      "Order overflow at " + width,
    );
  }
  await page.evaluate(() => {
    window.print = () => {};
  });
  await page.selectOption('[name="kind"]', "done");
  await page.click('[value="print"]');
  await page.waitForSelector("#paper", { state: "attached" });
  const text = await page.textContent("#paper");
  assert(
    text.includes("Акт выполненных работ") &&
      !text.includes("Несогласованная работа"),
  );
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  await page.waitForSelector("#order");
  console.log(
    "Client history, follow-up booking, staff lookup, order layout and printing passed.",
  );
  assert.deepEqual(errors, []);
  console.log(
    "Booking UI passed: search, month/year navigation, unavailable dates, two steps, retained inputs, conflict recovery, request payload, success, empty/offline states, phone validation, responsive layout and direct diagnosis link.",
  );
} finally {
  await browser?.close();
  server.close();
}
