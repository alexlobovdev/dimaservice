import { book, e, info, icon } from "./catalog.mjs";
function hero() {
  return `<section class="hero" id="diagnosis">
        <img class="hero-car" fetchpriority="high" src="/assets/hero.webp" alt="">
        <div class="hero-copy">
          <h1>Автосервис<br><span>в Тюмени</span></h1>
          <p>Диагностика, техобслуживание и ремонт<br> легковых автомобилей на Паровозной, 8, стр. 1</p>
          <div class="actions"><button id="hero-start">Записаться онлайн ${icon("arrow-right")}</button><a class="btn secondary" href="#services">Услуги и цены</a></div>
        </div>
      </section>
`;
}
function servicesSection(groups, services, rank) {
  const cards = [
    ["Диагностика", 0],
    ["ТО и замена масла", 1],
    ["Подвеска", 2],
    ["Тормозная система", 3],
    ["Двигатель", 4],
    ["Автоэлектрика", 5],
    ["Трансмиссия", 6],
    ["Охлаждение и отопление", 7],
    ["Топливная система", -1],
    ["Выхлопная система", 8],
    ["Ошиповка шин", -1],
  ];
  return `      <div class="heading" id="services"><h2>Услуги и цены</h2><label class="search">${icon("search")}<input placeholder="Найти услугу" aria-label="Найти услугу" type="search"></label></div>
      <div class="grid">${groups
        .map((g) => {
          const [label, position] = cards[rank(g) - 1] || [g.category, -1];
          const rows = services.filter((s) => s.group === g.group);
          const costs = rows
            .map(
              (s) => s.price?.replaceAll(" ", "").match(/^(?:от)?(\d+)/)?.[1],
            )
            .filter(Boolean);
          const min = costs.length
            ? String(Math.min(...costs)).replace(/\B(?=(\d{3})+(?!\d))/g, " ")
            : "";
          const price =
            rows.length === 1 ? rows[0].price : min ? "от " + min + " ₽" : "";
          return `<a href="${e(g.group)}" class="card"><strong>${e(label)}</strong><small>${e(price || "По запросу")}</small><span class="circle">${icon("arrow-up-right")}</span>${position >= 0 ? `<span class="part part-${position}"></span>` : icon(info[g.category]?.[0] || "wrench")}</a>`;
        })
        .join("")}
      <button class="card help" data-book="0"><strong>Что-то стучит?</strong><small>Запись по симптомам</small><span class="circle">${icon("arrow-right")}</span>${icon("stethoscope")}</button></div>
`;
}
function about() {
  return `      <section id="about"><div><h2>О сервисе</h2><p>DimaService — автосервис на Паровозной в Тюмени. От замены масла до ремонта двигателя — выбирайте работу в каталоге или опишите, что случилось с машиной.</p>
      ${book(0, "Записаться на диагностику")}</div>
      <div class="steps">${[
        [
          "calendar-days",
          "Выберите время",
          "Календарь учитывает длительность работы. Записаться можно без регистрации.",
        ],
        [
          "phone",
          "Подтвердите запись",
          "Мастер позвонит, уточнит детали и стоимость.",
        ],
        [
          "clipboard-list",
          "Следите за ремонтом",
          "Статус заявки и история визитов доступны в личном кабинете.",
        ],
      ]
        .map(
          ([i, t, p]) =>
            `<div>${icon(i)}<div><b>${t}</b><p>${p}</p></div></div>`,
        )
        .join("")}</div></section>
`;
}
function contacts() {
  // Yandex indexes the complex under house 8. Keep the building in the written address.
  const point = "65.511852,57.138448";
  const mapParams = `ll=${point}&amp;pt=${point},pm2blm&amp;z=17`;
  const map = "https://yandex.ru/maps/?" + mapParams;
  return `      <section id="contacts"><div><h2>Как нас найти</h2><p>${icon("map-pin")} Тюмень, ул. Паровозная, 8, стр. 1</p><p>${icon("clock-3")} Ежедневно с 10:00 до 22:00</p><a class="btn" href="https://yandex.ru/maps/?rtext=~57.138448,65.511852&amp;rtt=auto" target="_blank" rel="noopener">${icon("navigation")} Построить маршрут</a><a class="map-link" href="${map}" target="_blank" rel="noopener">Открыть в Яндекс Картах ↗</a></div>
      <iframe loading="lazy" title="DimaService на карте Тюмени" src="https://yandex.ru/map-widget/v1/?${mapParams}" allowfullscreen></iframe></section>`;
}
export function landing(groups, services, rank) {
  return [
    hero(),
    servicesSection(groups, services, rank),
    about(),
    contacts(),
  ].join("");
}
