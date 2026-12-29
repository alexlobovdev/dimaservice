import { esc, icon, paint } from "./core.js";
import { groups, insight, reportTitle, reportGuidance } from "./report-insights.js";
import { renderFields } from "./report-fields.js";
import { bindPhotos, date } from "./vehicle-overview.js";

export const statuses = {
  done: "Проверено", running: "Проверяем", queued: "В очереди", waiting: "Ожидаем сведения", not_found: "Сведений нет", skipped: "Не проверялось", failed: "Не удалось проверить", cancelled: "Проверка отменена",
};
const reasons = {
  NO_IDENTIFIER: "Не хватило VIN, госномера или данных документов.", NOT_CONNECTED: "Этот источник не подключён к отчётам сервиса.", UNKNOWN_BLOCK: "Источник больше не поддерживается.", BAD_BY: "Источник не принимает указанный номер.", COST_LIMIT: "Проверка не вошла в согласованную стоимость отчёта.", REQUIRED_FAILED: "Не удалось получить сведения, необходимые для этой проверки.", NOT_NEEDED: "Эти сведения уже получены другой проверкой.", CANCELLED: "Проверка отменена до завершения.",
};
function state(block) {
  if (block.status !== "done") return statuses[block.status] || "Нет подтверждённого результата";
  const d = block.data || {};
  if (d.success === 0) return "Источник не ответил";
  if (d.found === 0 || d.found === false) return "Сведений нет";
  const records = [d.records, d.policies, d.events, d.plates, d.variants, d.items, d.passes, d.record?.ownershipPeriods].find(Array.isArray);
  return records?.length ? "Записей: " + records.length : "Есть сведения";
}
function note(block) {
  const text = block.reason || block.error?.message || block.note;
  return reasons[block.reason_code] || (typeof text === "string" && /[а-яё]/i.test(text) ? text : block.status === "failed" || block.data?.success === 0 ? "Источник временно недоступен. Это не отрицательный результат проверки." : "");
}
export function showReport(root, raw, initial) {
  const { blocks = [] } = JSON.parse(raw);
  const grouped = groups.map(([id, glyph, title, codes]) => ({ id, glyph, title, codes: codes.split(" "), items: [] }));
  blocks.forEach((b, i) => (grouped.find(g => g.codes.includes(b.code)) || grouped.at(-1)).items.push(i));
  const menu = grouped.filter(g => g.items.length), cache = new Map(), search = new Map();
  let group = menu.find(g => g.id === initial) || menu[0];
  function contentFor(i) {
    if (cache.has(i)) return cache.get(i);
    const b = blocks[i];
    let content = "";
    try { content = insight(b); } catch { /* A new schema still has a field view. */ content = renderFields(b.data || {}, { code: b.code }); }
    cache.set(i, content);
    return content;
  }
  function searchText(i) {
    if (!search.has(i)) {
      const template = document.createElement("template");
      template.innerHTML = contentFor(i);
      search.set(i, [reportTitle(blocks[i]), state(blocks[i]), note(blocks[i]), template.content.textContent].join(" ").toLowerCase());
    }
    return search.get(i);
  }
  root.innerHTML = `<div class="report-toolbar"><label class="report-filter">${icon("search")}<input type="search" placeholder="Найти сведения" aria-label="Поиск по отчёту" data-filter></label><select aria-label="Раздел отчёта" data-category>${menu.map(g => `<option value="${g.id}">${g.title} · ${g.items.length}</option>`).join("")}</select><div class="report-groups">${menu.map(g => `<button type="button" data-group="${g.id}">${icon(g.glyph)}${g.title}<span>${g.items.length}</span></button>`).join("")}</div></div>
    <div class="report-content"><div class="report-list"></div><details class="report-meta"><summary>Служебные данные отчёта</summary><p>Исходный ответ сохранён для поддержки. Все сведения об автомобиле показаны выше; здесь — также параметры запросов, внутренние коды и расчёты поставщика.</p><pre></pre></details></div>`;
  const list = root.querySelector(".report-list"), filter = root.querySelector("[data-filter]"), select = root.querySelector("[data-category]"), meta = root.querySelector(".report-meta");
  meta.ontoggle = () => { if (meta.open) meta.querySelector("pre").textContent = raw; };
  function render() {
    const q = filter.value.trim().toLowerCase(), items = q ? blocks.flatMap((b, i) => searchText(i).includes(q) ? [i] : []) : group?.items || [];
    root.querySelectorAll("[data-group]").forEach(b => b.setAttribute("aria-pressed", String(!q && b.dataset.group === group?.id)));
    select.value = group?.id || "";
    list.innerHTML = `<div class="report-list-heading"><h3>${q ? "Результаты поиска" : group?.title || "Нет проверок"}</h3><small>${q ? "Найдено разделов: " + items.length : "Проверок в разделе: " + items.length}</small></div>${items.map(i => {
      const b = blocks[i], d = b.data || {}, content = contentFor(i), message = note(b), failed = b.status === "failed" || d.success === 0;
      return `<details class="report-block" data-index="${i}" open><summary><span>${esc(reportTitle(b))}</span><span class="report-state ${failed ? "amber" : ""}">${esc(state(b))}</span>${icon("chevron-down")}</summary><div class="report-body"><p class="report-context">${esc(reportGuidance(b.code))}</p>${message ? `<p class="report-notice ${failed ? "amber" : ""}">${esc(message)}</p>` : ""}${content || (!message ? `<p class="auto-sub">${b.status === "done" || b.status === "not_found" ? "Подробных записей в этом источнике нет." : esc(statuses[b.status] || "Нет подтверждённого результата")}</p>` : "")}${d.checkedAt || d.checked_at ? `<small class="report-checked">${d.archival ? "Архивные сведения на " : "Источник проверен "}${esc(date(d.checkedAt || d.checked_at))}</small>` : ""}${d.dataNote ? `<p class="report-source-note">${esc(d.dataNote)}</p>` : ""}</div></details>`;
    }).join("")}${!items.length ? '<div class="report-empty"><h4>Ничего не найдено</h4><p>Попробуйте название узла, дату, госномер или часть описания.</p></div>' : ""}`;
    if (q) list.querySelectorAll(".report-field, .auto-event > strong, .report-values li, .report-flag").forEach(el => { if (el.textContent.toLowerCase().includes(q)) el.classList.add("matched-field"); });
    bindPhotos(list);
    paint();
  }
  function choose(id) {
    group = menu.find(g => g.id === id) || menu[0];
    filter.value = "";
    render();
    if (root.getBoundingClientRect().top < 0) root.scrollIntoView({ block: "start" });
  }
  select.onchange = () => choose(select.value);
  root.querySelectorAll("[data-group]").forEach(b => b.onclick = () => choose(b.dataset.group));
  filter.oninput = render;
  filter.onkeydown = e => { if (e.key === "Enter") e.preventDefault(); };
  render();
  return choose;
}
