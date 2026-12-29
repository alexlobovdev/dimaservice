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
  assert.deepEqual(errors, []);
  console.log(
    "Booking UI passed: search, month/year navigation, unavailable dates, two steps, retained inputs, conflict recovery, request payload, success, empty/offline states, phone validation, responsive layout and direct diagnosis link.",
  );
} finally {
  await browser?.close();
  server.close();
}
