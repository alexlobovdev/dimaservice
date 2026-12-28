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
  image: site + "/car.jpg",
  address: {
    "@type": "PostalAddress",
    addressLocality: "Тюмень",
    addressRegion: "Тюменская область",
    addressCountry: "RU",
  },
  areaServed: "Тюмень",
  openingHours: "Mo-Su 10:00-22:00",
};
const book = (id, label) =>
  `<button data-book="${id}">${label} ${icon("arrow-right")}</button>`;
const hours = "Тюмень · Ежедневно с 10:00 до 22:00";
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
      body = `<section id="diagnosis"><label>${icon("scan-line")} Диагностика автомобиля</label><h1>Не знаете,<br>что с машиной?</h1><p>Опишите, что вас беспокоит. Проверим<br> автомобиль и найдём причину.</p>${book(0, "Записаться на диагностику")}</section>
<div class="heading" id="services"><h2>Услуги автосервиса в Тюмени</h2><label class="search">${icon("search")}<input placeholder="Найти услугу" type="search"></label></div>
<div class="grid">${groups
        .map((g) => {
          const n = services.filter((s) => s.group === g.group).length;
          return `<a href="${g.group}" class="card">${icon(info[g.category]?.[0] || "wrench")}${icon("arrow-up-right")}<strong>${e(g.category)}</strong><small>${n} ${new Intl.PluralRules("ru").select(n) === "one" ? "услуга" : new Intl.PluralRules("ru").select(n) === "few" ? "услуги" : "услуг"}</small></a>`;
        })
        .join("")}</div>`;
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
    const meta = `<title>${e(title)}</title><meta name="description" content="${e(desc)}"><link rel="canonical" href="${site + path}"><meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(desc)}"><meta property="og:image" content="${site}/car.jpg"><meta property="og:url" content="${site + path}"><script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replaceAll("<", "\\u003c")}</script>`;
    send(
      shell
        .replace(/<title>.*?<\/title>/s, () => meta)
        .replace("Загрузка…", () => body + footer),
    );
  } catch {
    send("Каталог временно недоступен", "text/plain", 503);
  }
}).listen(8080);
