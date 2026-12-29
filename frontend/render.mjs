import { createServer } from "node:http";
import { readFileSync } from "node:fs";
const site = "https://dimaservice.ru";
const shell = readFileSync(
  new URL("./public/index.html", import.meta.url),
  "utf8",
);
const e = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const icon = (n) => '<i data-lucide="' + n + '"></i>';
const info = {
  "Диагностика автомобиля": [
    "scan-line",
    "Если загорелся индикатор на панели или появился незнакомый звук, опишите это при записи. Для проверки электроники выберите компьютерную диагностику, для стука на неровностях — осмотр ходовой.",
  ],
  "ТО и замена масла": [
    "droplets",
    "Можно записаться отдельно на замену моторного масла или выбрать ТО с воздушным и салонным фильтрами. Укажите пробег, двигатель и год выпуска автомобиля.",
  ],
  "Ремонт подвески": [
    "settings-2",
    "Здесь собраны работы со ступицами, стойками, рычагами и сайлентблоками. При записи уточните сторону и ось автомобиля. Если источник стука неизвестен, начните с диагностики ходовой.",
  ],
  "Ремонт тормозов": [
    "disc-3",
    "Выберите переднюю, заднюю или обе оси. Для каждой есть варианты замены только колодок или дисков вместе с колодками.",
  ],
  "Ремонт двигателя": [
    "cog",
    "В разделе собраны работы с приводом ГРМ, ремнями и уплотнениями двигателя. Укажите объём и код двигателя, если он известен.",
  ],
  Автоэлектрика: [
    "zap",
    "Снимаем и устанавливаем стартеры и генераторы, устраняем локальные повреждения проводки. Ремонт самих агрегатов выполняет сторонний сервис.",
  ],
  "Замена масла в КПП и трансмиссии": [
    "shuffle",
    "Укажите тип коробки передач. Для АКПП доступны два варианта частичной замены масла — с фильтром и без него. Масло в мосту и раздаточной коробке меняется отдельно.",
  ],
  "Охлаждение и отопление": [
    "thermometer-snowflake",
    "Работы с антифризом, радиаторами, помпой и отопителем салона. При записи опишите, где заметили течь или когда перестала греть печка.",
  ],
  "Ремонт топливной системы": [
    "fuel",
    "Доступны замена бензонасоса и уплотнений форсунок. Для уточнения объёма работ сообщите тип двигателя и модель автомобиля.",
  ],
  "Ремонт выхлопной системы": [
    "wind",
    "Выберите сварку выхлопной системы, замену гофры или кислородного датчика. Если есть результаты диагностики, укажите код ошибки.",
  ],
  "Ошиповка шин": [
    "circle-dot",
    "Цена рассчитывается за один шип, а время указано для одной шины. При записи сообщите количество шин. Шиномонтаж не выполняется.",
  ],
};
function line(s) {
  return `<a class="line" href="${e(s.url)}"><span>${e(s.title)}<small>≈ ${s.minutes} мин.</small></span><b>${e(s.price || "По запросу")}</b>${icon("chevron-right")}</a>`;
}
const business = {
  "@type": "AutoRepair",
  "@id": site + "/#service",
  url: site + "/",
  name: "DimaService",
  image: site + "/assets/hero.webp",
  address: {
    "@type": "PostalAddress",
    streetAddress: "ул. Паровозная, 8, стр. 1",
    addressLocality: "Тюмень",
    addressRegion: "Тюменская область",
    addressCountry: "RU",
  },
  geo: { "@type": "GeoCoordinates", latitude: 57.138448, longitude: 65.511852 },
  areaServed: "Тюмень",
  openingHours: "Mo-Su 10:00-22:00",
};
const book = (id, label) =>
  `<button data-book="${id}">${label} ${icon("arrow-right")}</button>`;
const hours = "Тюмень, ул. Паровозная, 8, стр. 1 · Ежедневно с 10:00 до 22:00";
const footer =
  "<footer>© DimaService · " +
  hours +
  ' <a href="/master">Мастер</a> <a href="/admin">Администратор</a></footer>';
createServer(async (req, res) => {
  function send(body, type = "text/html", status = 200) {
    res.writeHead(status, { "Content-Type": type + "; charset=utf-8" });
    res.end(body);
  }
  try {
    const path = new URL(req.url, site).pathname;
    const { services } = await (
      await fetch(
        (process.env.CATALOG || "http://frontend/api/catalog") + "?list=1",
        { signal: AbortSignal.timeout(4000) },
      )
    ).json();
    const groups = [...new Map(services.map((s) => [s.group, s])).values()];
    const rank = (s) => Object.keys(info).indexOf(s.category) + 1 || 100;
    groups.sort((a, b) => rank(a) - rank(b));
    if (path === "/sitemap.xml")
      return send(
        '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
          ["/", ...groups.map((g) => g.group), ...services.map((s) => s.url)]
            .map((url) => "<url><loc>" + site + e(url) + "</loc></url>")
            .join("") +
          "</urlset>",
        "application/xml",
      );
    let title = "Автосервис в Тюмени — диагностика, ТО и ремонт | DimaService",
      desc =
        "Стоимость и длительность работ в DimaService. Запишитесь на диагностику по симптомам или выберите услугу. " +
        hours,
      body = "";
    const graph = [business];
    const crumbs = [["Автосервис", "/"]];
    const item = services.find((s) => s.url === path),
      group = item || groups.find((g) => g.group === path);
    if (path === "/") {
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
      // Yandex indexes the complex under house 8. Keep the building in the written address.
      const point = "65.511852,57.138448";
      const mapParams = `ll=${point}&amp;pt=${point},pm2blm&amp;z=17`;
      const map = "https://yandex.ru/maps/?" + mapParams;
      body = `<section class="hero" id="diagnosis">
        <img class="hero-car" fetchpriority="high" src="/assets/hero.webp" alt="">
        <div class="hero-copy">
          <h1>Автосервис<br><span>в Тюмени</span></h1>
          <p>Диагностика, техобслуживание и ремонт<br> легковых автомобилей на Паровозной, 8, стр. 1</p>
          <div class="actions"><button id="hero-start">Записаться онлайн ${icon("arrow-right")}</button><a class="btn secondary" href="#services">Услуги и цены</a></div>
        </div>
      </section>
      <div class="heading" id="services"><h2>Услуги и цены</h2><label class="search">${icon("search")}<input placeholder="Найти услугу" aria-label="Найти услугу" type="search"></label></div>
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
      <section id="about"><div><h2>О сервисе</h2><p>DimaService — автосервис на Паровозной в Тюмени. От замены масла до ремонта двигателя — выбирайте работу в каталоге или опишите, что случилось с машиной.</p>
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
      <section id="contacts"><div><h2>Как нас найти</h2><p>${icon("map-pin")} Тюмень, ул. Паровозная, 8, стр. 1</p><p>${icon("clock-3")} Ежедневно с 10:00 до 22:00</p><a class="btn" href="https://yandex.ru/maps/?rtext=~57.138448,65.511852&amp;rtt=auto" target="_blank" rel="noopener">${icon("navigation")} Построить маршрут</a><a class="map-link" href="${map}" target="_blank" rel="noopener">Открыть в Яндекс Картах ↗</a></div>
      <iframe loading="lazy" title="DimaService на карте Тюмени" src="https://yandex.ru/map-widget/v1/?${mapParams}" allowfullscreen></iframe></section>`;
    } else if (group) {
      const list = services.filter(
        (s) => s.group === group.group && s.id !== item?.id,
      );
      const name = item?.title || group.category;
      title =
        name +
        " в Тюмени — " +
        (item?.price || "цены и запись") +
        " | DimaService";
      const about =
        info[group.category]?.[1] ||
        "Выберите работу или запишитесь на диагностику по симптомам.";
      const price = item?.price || "По запросу";
      desc = item
        ? name +
          " в Тюмени. Стоимость работы — " +
          price +
          ". Ориентировочное время — " +
          item.minutes +
          " мин. " +
          (item.details || hours)
        : name + " в Тюмени. " + about;
      crumbs.push([group.category, group.group]);
      if (item) {
        crumbs.push([name, path]);
        graph.push({
          "@type": "Service",
          name,
          url: site + path,
          description: desc,
          serviceType: group.category,
          provider: { "@id": business["@id"] },
          areaServed: "Тюмень",
        });
      }
      body = `<div class="crumb">${crumbs
        .slice(0, -1)
        .map(([n, u]) => '<a href="' + u + '">' + e(n) + "</a>")
        .join(" / ")} /</div>
<div class="detail"><small>${hours}</small><h1>${e(name)} в Тюмени</h1>${item ? `<h2>${e(price)} · ≈ ${item.minutes} мин.</h2><p>${e(item.details)} Стоимость работы ориентировочная. Мастер уточнит цену и подтвердит время после заявки.</p>${book(item.id, "Записаться на услугу")}` : "<p>" + e(about) + "</p>" + (group.category === "Диагностика автомобиля" ? book(0, "Записаться по симптомам") : "")}</div>
${list.length ? "<h3>" + (item ? "Другие работы" : "Цены и время работы") + "</h3>" + list.map(line).join("") : ""}<aside>Не уверены, что выбрать? ${book(0, "Записаться на диагностику")}</aside>`;
      graph.push({
        "@type": "BreadcrumbList",
        itemListElement: crumbs.map(([name, u], i) => ({
          "@type": "ListItem",
          position: i + 1,
          name,
          item: site + u,
        })),
      });
    } else
      return send(
        '<h1>Страница не найдена</h1><a href="/">К услугам</a>',
        "text/html",
        404,
      );
    const meta = `<title>${e(title)}</title><meta name="description" content="${e(desc)}"><link rel="canonical" href="${site + path}"><meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(desc)}"><meta property="og:image" content="${site}/assets/hero.webp"><meta property="og:url" content="${site + path}"><script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replaceAll("<", "\\u003c")}</script>`;
    send(
      shell
        .replace(/<title>.*?<\/title>/s, () => meta)
        .replace("Загрузка…", () => body + footer),
    );
  } catch {
    send("Каталог временно недоступен", "text/plain", 503);
  }
}).listen(8080);
