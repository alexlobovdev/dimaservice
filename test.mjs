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
if (process.env.MASTER_KEY) {
  await call("manage", {}, process.env.MASTER_KEY, 200, "master");
  await call("service", {}, process.env.MASTER_KEY, 403, "master");
}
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
