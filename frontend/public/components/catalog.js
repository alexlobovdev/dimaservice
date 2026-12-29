import { $, paint, esc, api, icon } from "./core.js";
export function matches(service, query) {
  const normalize = (value) => value.toLowerCase().replaceAll("ё", "е");
  const source = normalize([service.title, service.category].join(" "));
  const synonyms = {
    ходов: "подвеск",
    диагностик: "проверка",
    охлажден: "печка",
    масла: "масло",
    автоэлектр: "электрика",
    ошипов: "шипы",
    грм: "газораспределение",
    кпп: "коробка",
  };
  const extras = Object.entries(synonyms)
    .filter(([root]) => source.includes(root))
    .map(([, word]) => word);
  const text = [source, ...extras].join(" ");
  return normalize(query.trim())
    .split(/\s+/)
    .every((w) => {
      const stem = w.length > 3 ? w.replace(/[аеиоуыэюяьй]+$/, "") : w;
      return w === "то" ? /(^| )то( |$)/.test(source) : text.includes(stem);
    });
}
export function mountCatalog() {
  paint();
  if (!$(".grid")) return;
  if ($("#hero-start")) $("#hero-start").onclick = () => $("#start").click();
  const initial = $(".grid").innerHTML;
  const search = $(".search input");
  let list;
  const normalize = (s) => s.toLowerCase().replaceAll("ё", "е");
  search.oninput = async () => {
    list ??= api("catalog?list=1");
    let result;
    try {
      result = await list;
    } catch {
      list = null;
      $(".grid").innerHTML = initial;
      search.setCustomValidity("Поиск недоступен. Выберите раздел ниже.");
      search.reportValidity();
      return;
    }
    search.setCustomValidity("");
    const q = normalize(search.value.trim());
    $(".grid").innerHTML = q
      ? '<div class="results">' +
        (result.services
          .filter((s) => matches(s, q))
          .map(
            (s) =>
              '<a class="line" href="' +
              esc(s.url) +
              '"><span>' +
              esc(s.title) +
              "<small>" +
              s.minutes +
              " мин.</small></span><b>" +
              esc(s.price || "По запросу") +
              "</b>" +
              icon("chevron-right") +
              "</a>",
          )
          .join("") || "Услуга не найдена") +
        "</div>"
      : initial;
    paint();
  };
}
