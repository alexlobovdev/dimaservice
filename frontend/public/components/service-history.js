import { api, esc, icon, paint } from "./core.js";
import { book } from "./booking.js";
import { money, lineTotal, totalCost, tyumenDate } from "./order-utils.js";

const date = (value) => value?.slice(0, 10).split("-").reverse().join(".");
const label = (v) => [v.car, v.identifier].filter(Boolean).join(" · ");
const vehicleKey = (v) =>
  v.vehicle_id ? "car-" + v.vehicle_id : v.identifier || v.car;

class ServiceHistory extends HTMLElement {
  set visits(rows) {
    this.rows = rows;
    const known = new Map(
      rows
        .filter((v) => v.vehicle_id && v.identifier)
        .map((v) => [v.identifier, v.vehicle_id]),
    );
    for (const v of rows) v.vehicle_id ??= known.get(v.identifier);
    const vehicles = new Map(rows.map((v) => [vehicleKey(v), label(v)]));
    this.innerHTML = `<label class="car-switch">Автомобиль<select><option value="">Все автомобили</option>${[...vehicles].map(([id, name]) => `<option value="${esc(id)}">${esc(name)}</option>`).join("")}</select></label><div class="timeline"></div>`;
    const filter = this.querySelector("select");
    filter.onchange = () => this.render(filter.value);
    this.onclick = async (e) => {
      const resolve = e.target.closest("[data-resolve]");
      if (resolve) {
        const v = rows.find((v) => v.id === Number(resolve.dataset.resolve));
        resolve.disabled = true;
        try {
          await api("client/resolve", {
            visit: v.id,
            revision: v.report.revision,
            resolved: !v.report.resolved,
          });
          v.report.resolved = !v.report.resolved;
          this.render(filter.value);
        } catch (err) {
          resolve.disabled = false;
          alert(err.message);
        }
        return;
      }
      const b = e.target.closest("[data-follow]");
      if (!b) return;
      const v = rows.find((v) => v.id === Number(b.dataset.follow));
      const r = v.report;
      book(Number(r.serviceId) || 0, {
        ...v,
        note: (
          "По рекомендации из заказа №" +
          v.id +
          ". " +
          r.recommendations
        ).slice(0, 500),
      });
    };
    this.render("");
  }
  render(id) {
    const visits = this.rows.filter((v) => !id || vehicleKey(v) === id);
    const active = visits
      .filter((v) => !["Отменена", "Выполнена"].includes(v.status))
      .reverse();
    const past = visits.filter((v) => !active.includes(v));
    const priority = ["Срочно", "В ближайшее время", "Планово"];
    const advice = past
      .filter((v) => v.report?.recommendations && !v.report.resolved)
      .sort(
        (a, b) =>
          priority.indexOf(a.report.priority) -
          priority.indexOf(b.report.priority),
      );
    this.querySelector(".timeline").innerHTML = `
      ${active.map(visitCard).join("")}
      <h3>Рекомендации мастера</h3>${
        advice
          .map((v) => {
            const r = v.report;
            return `<article class="advice"><div><small>${esc(label(v))} · ${date(v.slot)} · №${v.id}</small>
          <h3 class="${r.priority === "Срочно" ? "urgent" : ""}">${esc(r.priority || "Планово")}${r.dueDate ? " · " + (r.dueDate <= tyumenDate() ? "Срок наступил " : "до ") + date(r.dueDate) : ""}${r.dueMileage ? " · к " + esc(r.dueMileage) + " км" : ""}</h3>
          <p>${esc(r.recommendations)}</p></div><div class="follow"><button data-follow="${v.id}">Записаться ${icon("arrow-right")}</button><button class="text-link" data-resolve="${v.id}">Уже сделано</button></div></article>`;
          })
          .join("") ||
        '<p class="muted">После обслуживания здесь появятся рекомендации по автомобилю.</p>'
      }
      <h3>История обслуживания</h3>${past.map(visitCard).join("") || '<p class="muted">Завершённых визитов пока нет.</p>'}`;
    paint();
  }
}
function visitCard(v) {
  const r = v.report;
  return `<article><div><small>№${v.id} · ${date(v.slot)} в ${v.slot.slice(11)} · Тюмень, Паровозная, 8, стр. 1</small>
    <h3>${esc(v.service)}</h3>${esc(label(v))}${r?.mileage ? " · " + esc(r.mileage) + " км" : ""}
    ${
      r
        ? `<details><summary>Работы и запчасти · ${totalCost(r.lines)}</summary>
    ${r.lines.map((l) => `<p>${esc(l.group)} · ${esc(l.title)} ${esc(l.ref)} · ${esc(l.qty)} ${esc(l.unit)} — ${money(lineTotal(l))}</p>`).join("")}
    ${r.checks.map((c) => `<p>${esc(c.area)} · ${esc(c.result)} ${esc(c.note)}</p>`).join("")}
    ${r.recommendations ? `<p>Рекомендации — ${esc(r.recommendations)}</p>${r.resolved ? `<button data-resolve="${v.id}" class="text-link">Вернуть в рекомендации</button>` : ""}` : ""}
    ${r.warranty ? "<p>Гарантия — " + esc(r.warranty) + "</p>" : ""}</details>`
        : ""
    }</div><b class="badge">${esc(v.status)}</b></article>`;
}
customElements.define("service-history", ServiceHistory);
