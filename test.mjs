import assert from "node:assert/strict";
const call = async (path, body, token = "", status = 200, role = "admin") => {
  const r = await fetch(
    "http://127.0.0.1:8097/api/" + path,
    body
      ? {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + token,
            "X-Role": role,
          },
          body: JSON.stringify(body),
        }
      : {},
  );
  assert.equal(r.status, status, path + " " + r.status);
  return r.json();
};
const { services, slots } = await call("catalog");
assert.equal(services.length, 58);
const user = {
  email: Date.now() + "@example.com",
  password: "example-password",
};
await call("client/register", user);
const { token } = await call("client/login", user);
const b = {
  id: 0,
  slot: slots[0],
  phone: "+79000000000",
  name: "Тест",
  car: "Авто",
};
const { id } = await call("book", b, token);
await call("book", { ...b, id: 1 }, "", 409);
assert.equal((await call("client/history", {}, token)).visits.length, 1);
await call("manage", {}, "", 401);
await call("status", { id, status: "Отменена" }, "test");
const guest = await call("book", { ...b, id: 1 });
assert.equal((await call("client/history", {}, guest.token)).visits.length, 1);
assert.equal((await call("client/history", {}, token)).visits.length, 1);
const employee = { email: "m" + user.email, name: "Иван" };
await call("manage", {}, "master", 401, "master");
const { invite, team } = await call("team/invite", employee, "test");
const signup = { ...employee, password: "example-password", invite };
const first = await call("staff/activate", signup);
await call("staff/activate", signup, "", 401);
const { token: staffToken } = await call("staff/login", {
  email: employee.email,
  password: signup.password,
});
await call("manage", {}, first.token, 401, "master");
assert.equal(
  (await call("manage", {}, staffToken, 200, "master")).master.name,
  employee.name,
);
await call("service", {}, staffToken, 403, "master");
await call("team/list", {}, staffToken, 401, "master");
const long = services.find((s) => s.minutes === 480);
const times = await call("catalog?id=" + long.id);
assert(
  times.slots.length &&
    times.slots.every((t) => t.slice(11) >= "10:00" && t.slice(11) <= "14:00"),
);
const root = "http://127.0.0.1:8080";
const html = await (await fetch(root)).text();
assert(html.includes("Тюмени") && html.includes("application/ld+json"));
const sitemap = await (await fetch(root + "/sitemap.xml")).text();
for (const path of [long.group, long.url]) {
  assert(sitemap.includes(path));
  const detail = await (await fetch(root + path)).text();
  assert(detail.includes(long.title) && detail.includes("canonical"));
}
assert.equal((await fetch(root + "/missing")).status, 404);

assert(html.includes("Паровозная, 8, стр. 1") && html.includes("map-widget"));
assert(services.find((s) => s.id === 58).price.includes("за шип"));
const upgrade = await call(
  "client/register",
  { ...user, email: "guest" + user.email },
  guest.token,
);
await call("client/history", {}, guest.token, 401);
assert.equal(
  (await call("client/history", {}, upgrade.token)).visits[0].id,
  guest.id,
);
await call("client/register", user, "", 409);
await call("workshop/lookup", { identifier: "А123ВС72" }, token, 401);
{
  const shop = (path, body, status = 200) =>
    call("workshop/" + path, body, staffToken, status, "master");
  await shop("lookup", { identifier: "broken" }, 422);
  const vehicle = {
    visit: guest.id,
    vin: "5uxwx7c5xba000000",
    plate: "a 123 Bc-72",
    model: "BMW X3",
    year: 2011,
    memo: "Только для мастера",
    version: 0,
  };
  const { id: vehicle_id } = await shop("vehicle", vehicle);
  const lookup = await shop("lookup", { identifier: "А123ВС72" });
  assert.equal(lookup.vehicle.vin, vehicle.vin.toUpperCase());
  assert.equal(lookup.history[0].id, guest.id);
  await shop("vehicle", vehicle, 409);
  await shop("vehicle", { ...vehicle, vehicle_id, version: 1, mileage: 54000 });
  await shop(
    "vehicle",
    { ...vehicle, vehicle_id, version: 1, mileage: 42000 },
    409,
  );
  const order = {
    visit: guest.id,
    revision: 0,
    company: "Сервис",
    technician: "Иван",
    date: slots[0].slice(0, 10),
    lines: [{ title: "Работа", qty: 2, price: "12.40" }],
  };
  await shop(
    "order",
    { ...order, lines: [{ title: "Тест", qty: 1, price: -1 }] },
    422,
  );
  const saved = await shop("order", order);
  assert.equal(saved.order.vehicle.plate, "А123ВС72");
  assert.equal(saved.order.vehicle.memo, undefined);
  await shop("order", order, 409);
  const byVin = await shop("lookup", { identifier: vehicle.vin });
  assert.equal(JSON.parse(byVin.history[0].work_order).lines[0].price, "12.40");
  const clientData = await call("client/history", {}, upgrade.token);
  assert.equal(clientData.visits[0].work_order, undefined);
  await shop("settings", { company: "Test" }, 403);
  await call("workshop/settings", { company: "DimaService" }, "test");
  const extra = {
    title: "Extra",
    price: "1500",
    qty: "1.5",
    state: "На согласовании",
  };
  const report = {
    ...order,
    revision: 1,
    kind: "done",
    recommendations: "Проверить подвеску",
    priority: "Срочно",
    dueMileage: 62000,
    serviceId: 2,
    approval: "internal",
    lines: [...order.lines, extra],
  };
  await shop("order", { ...report, kind: "contract" }, 422);
  await shop("order", report);
  const docs = (await shop("documents", { visit: guest.id })).documents;
  assert.equal(docs.length, 1);
  const document = docs[0].id;
  await shop("documents", { visit: id, document }, 404);
  await shop("order", { ...order, revision: 2 });
  assert.equal(
    (await shop("documents", { visit: guest.id, document })).order.lines.length,
    2,
  );
  const history = async () =>
    (await call("client/history", {}, upgrade.token)).visits[0].report;
  assert.equal(await history(), undefined);
  await call("status", { id: guest.id, status: "Выполнена" }, "test");
  const visible = await history();
  assert.equal(visible.lines.length, 1);
  assert.equal(visible.recommendations, report.recommendations);
  assert.equal(visible.approval, undefined);
  assert.equal(visible.vehicle, undefined);
  const resolve = { visit: guest.id, revision: 2, resolved: true };
  await call("client/resolve", resolve, token, 404);
  await call("client/resolve", resolve, upgrade.token);
  assert.equal((await history()).resolved, true);
  await call("client/resolve", { ...resolve, resolved: false }, upgrade.token);
  assert.equal((await history()).resolved, false);
}
const staffId = { id: team.find((m) => m.email === employee.email).id };
const reset = await call("team/reset", staffId, "test");
await call("manage", {}, staffToken, 401, "master");
await call("staff/login", signup, "", 401);
const next = await call("staff/activate", { ...signup, invite: reset.invite });
await call("staff/logout", {}, next.token);
await call("manage", {}, next.token, 401, "master");
await call("team/disable", staffId, "test");
await call("staff/login", signup, "", 401);
console.log(
  "API, catalog, guest upgrade, permissions and workshop tests passed.",
);
