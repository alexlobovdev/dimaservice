import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve } from "node:path";
import { chromium } from "playwright";
import { fullReport, reportCases } from "./report-fixture.mjs";

const publicDir = resolve("public");
const html = '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/components/workspace.css"><link rel="stylesheet" href="/components/vehicle.css"><link rel="stylesheet" href="/components/document.css"></head><body class="staff-workspace"><main><div class="auto-card"><div class="report-data"></div></div></main><dialog></dialog><script src="/icons.js"></script></body></html>';
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, "http://localhost").pathname;
    if (path === "/") return res.writeHead(200, { "Content-Type": "text/html" }).end(html);
    const file = resolve(publicDir, "." + path);
    if (!file.startsWith(publicDir + "/")) return res.writeHead(403).end();
    const content = await readFile(file);
    res.writeHead(200, { "Content-Type": { ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".woff2": "font/woff2", ".svg": "image/svg+xml" }[extname(path)] || "application/octet-stream" }).end(content);
  } catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, "127.0.0.1", done));
const root = `http://127.0.0.1:${server.address().port}`;
let browser;
try {
  browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined });
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.route("**/*", route => route.request().url().startsWith(root + "/") ? route.continue() : route.fulfill({ status: 404, body: "" }));
  await page.goto(root);
  await page.evaluate(async report => {
    const { showReport } = await import("/components/report-details.js");
    window.pickReportGroup = showReport(document.querySelector(".report-data"), JSON.stringify(report));
  }, fullReport);
  assert.equal(reportCases.length, 37);
  for (const [i, [code, , expected]] of reportCases.entries()) {
    await page.evaluate(async code => {
      const { groups } = await import("/components/report-insights.js");
      window.pickReportGroup(groups.find(g => g[3].split(" ").includes(code))[0]);
    }, code);
    const block = page.locator(`.report-block[data-index="${i}"]`), text = await block.innerText();
    for (const phrase of expected) assert(text.includes(phrase), `${code}: missing ${phrase}`);
    assert(!/TECH-|requestId|checkDigit|vinResolved|reason_code|pageSize|billing|ownershipPeriods|engineVolume|date_of_diagnosis/.test(text), `${code}: technical data in reading view`);
    assert.equal(await block.locator(".report-body details").count(), 0, code + ": nested collapsed data");
    for (const width of [320, 390, 1024]) {
      await page.setViewportSize({ width, height: 900 });
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${code}: page overflow at ${width}`);
      assert(await block.evaluate(el => el.scrollWidth <= el.clientWidth), `${code}: block overflow at ${width}`);
    }
    await page.setViewportSize({ width: 1280, height: 1000 });
  }
  await page.fill("[data-filter]", "Передняя рамка номера");
  assert.equal(await page.locator(".report-block").count(), 1);
  assert((await page.locator(".report-body").innerText()).includes("Передний бампер"));
  if (process.env.UI_SCREENSHOTS) await page.screenshot({ path: process.env.UI_SCREENSHOTS + '/dimaservice-report-damage.png', fullPage: true });
  await page.fill("[data-filter]", "TECH-BILLING-ID");
  assert.equal(await page.locator(".report-block").count(), 0);
  await page.locator(".report-meta summary").click();
  await page.waitForFunction(() => document.querySelector(".report-meta pre").textContent.includes("TECH-BILLING-ID"));
  await page.evaluate(async () => {
    const { showReport } = await import("/components/report-details.js");
    const blocks = [
      { code: "score", status: "done", data: { status: { restricted: null, wanted: false, spec_wanted: true } } },
      { code: "fines", status: "failed", error: { code: "TECH-ERR", message: "Источник временно недоступен" } },
      { code: "pledge", status: "skipped", reason_code: "NOT_CONNECTED" },
      { code: "future_check", name: "Новая проверка", status: "done", data: { unknownKey: "Будущие полезные сведения", nullable: null, zeroValue: 0, falseValue: false, dangerous: '<img src=x onerror="window.hacked=1">', link: "javascript:alert(1)", photo: "https://user:password@example.com/car.jpg", checkedAt: "2026-12-01", records: [{ unknownObjectField: "Неизвестный вложенный показатель" }] } },
      { code: "constructor", name: "Неизвестная проверка", status: "done", data: JSON.parse('{"__proto__":"Неизвестное поле","constructor":12}') },
      { code: "accidents_rt", status: "done", data: { success: 0, found: 0 } },
    ];
    window.pickReportGroup = showReport(document.querySelector(".report-data"), JSON.stringify({ blocks }), "legal");
  });
  const flagText = await page.locator(".report-body").first().innerText();
  assert(flagText.includes("Источник не сообщил результат") && flagText.includes("Есть отметка спецрозыска"));
  assert.equal(await page.locator(".report-block").nth(1).locator(".report-state").textContent(), "Не удалось проверить");
  assert((await page.locator(".report-block").nth(2).innerText()).includes("не подключён"));
  await page.fill("[data-filter]", "Будущие полезные сведения");
  assert.equal(await page.locator(".report-block").count(), 1);
  const future = await page.locator(".report-body").innerText();
  assert(future.includes("Неизвестный вложенный показатель") && future.includes("Нет") && future.includes("0"));
  assert(!future.includes("unknownKey") && !future.includes("falseValue"));
  assert.equal(await page.locator('.report-body img, .report-body a[href^="javascript:"]').count(), 0);
  assert.equal(await page.evaluate(() => window.hacked), undefined);
  await page.fill("[data-filter]", "Источник не ответил");
  assert.equal(await page.locator(".report-block").count(), 1);
  assert(!await page.locator(".report-body .report-flag.green").count());
  await page.fill("[data-filter]", "Неизвестная проверка");
  assert.equal(await page.locator(".report-block").count(), 1);
  console.log("All 37 AvtoVinCod schemas passed: readable fields, dates, amounts, source states, unknown schemas, XSS, nested data, search and mobile layout.");

  const order = {
    technician: "Мастер-приёмщик", date: "2026-12-29", issued: "2026-12-29", created: "2026-12-29", deadline: "2026-12-30", company: "Тестовый автосервис · ИНН 7200000000\nТюмень, тестовый адрес", customer: "Тестовый заказчик", address: "Тестовый адрес заказчика", bank: "Тестовый банк, БИК 047100001", mileage: 125000, request: "Стук в передней подвеске", fuel: "Половина бака", equipment: "Два ключа, СТС", condition: "Царапина переднего бампера", customerParts: "Сайлентблок — 2 шт.", recommendations: "Контроль развала-схождения после ремонта", priority: "Планово", dueDate: "2027-01-29", dueMileage: 130000, warranty: "6 месяцев на выполненные работы", approval: "Согласовано с заказчиком 29.12.2026", payment: "После выполнения работ", prepaid: 1000, returns: "Снятые детали переданы заказчику", comments: "Замечаний нет", aggregates: "Двигатель № ТЕСТ001", contact: { name: "Тестовый заказчик", phone: "+7 900 000-00-00", car: "Lada Vesta" }, vehicle: { model: "Lada Vesta", year: 2019, color: "Белый", plate: "А123ВС72", vin: "XTA00000000000001" }, checks: [{ area: "Подвеска", result: "Требует ремонта", note: "Люфт сайлентблоков передних рычагов" }], lines: [{ title: "Замена сайлентблоков передних рычагов", unit: "усл.", qty: 1, price: 2500, group: "Работа" }, { title: "Сайлентблок", ref: "TEST-001", unit: "шт.", qty: 2, price: 750, group: "Запчасть" }, { title: "Техническая смазка", unit: "шт.", qty: 1, price: 250, group: "Материал" }, { title: "Не согласовано", qty: 1, price: 500, state: "На согласовании" }],
  };
  const kinds = await page.evaluate(async () => Object.keys((await import("/components/print.js")).types));
  for (const kind of kinds) {
    await page.evaluate(async ({ order, kind }) => {
      const { modal } = await import("/components/core.js");
      modal.innerHTML = '<form id="order"><input name="retained" value="Несохранённая строка"></form>';
      modal.className = "wide order-dialog";
      if (!modal.open) modal.showModal();
      const { printDocument } = await import("/components/print.js");
      printDocument({ id: 123 }, { kind, order, revision: 2 });
    }, { order, kind });
    const text = await page.locator("#paper").innerText();
    assert(text.includes("Тестовый заказчик") && text.includes("А123ВС72") && text.includes("125"), kind);
    if (["contract", "invoice", "done", "warranty"].includes(kind)) assert(!text.includes("Не согласовано"), kind + ": unapproved item billed");
    for (const width of [320, 390, 1024]) {
      await page.setViewportSize({ width, height: 900 });
      assert(await page.locator("dialog").evaluate(el => el.scrollWidth <= el.clientWidth), kind + ": dialog overflow at " + width);
      assert(await page.locator("#paper").evaluate(el => el.scrollWidth <= el.clientWidth), kind + ": paper overflow at " + width);
    }
    if (kind === 'invoice' && process.env.UI_SCREENSHOTS) await page.screenshot({ path: process.env.UI_SCREENSHOTS + '/dimaservice-invoice.png' });
    await page.evaluate(() => {
      window.print = () => { window.didPrint = document.querySelector("body > #paper")?.dataset.kind; };
    });
    await page.click("[data-document-print]");
    assert.equal(await page.evaluate(() => window.didPrint), kind);
    await page.emulateMedia({ media: "print" });
    assert(await page.locator("body > #paper").isVisible());
    assert.equal(await page.locator("main").isVisible(), false);
    await page.emulateMedia({ media: "screen" });
    await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
    await page.waitForSelector(".document-dialog[open]");
    await page.keyboard.press("Escape");
    assert.equal(await page.locator('#order [name="retained"]').inputValue(), "Несохранённая строка");
    await page.evaluate(() => document.querySelector("dialog").close());
  }
  assert.deepEqual(errors, []);
  console.log("All 9 documents passed: preview, billing, print-only sheet, mobile layout, cancellation and retained order form.");
} finally {
  await browser?.close();
  server.close();
}
