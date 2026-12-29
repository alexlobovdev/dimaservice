import { book, e, info, icon, line } from "./server/catalog.mjs";
import { landing } from "./server/landing.mjs";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
const site = "https://dimaservice.ru";
const shell = readFileSync(
  new URL("./public/index.html", import.meta.url),
  "utf8",
);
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
      body = landing(groups, services, rank);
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
