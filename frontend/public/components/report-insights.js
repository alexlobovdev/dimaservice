import { esc } from "./core.js";
import { date, stamp, num, graph, mileageSeries } from "./vehicle-overview.js";
import { renderFields } from "./report-fields.js";

export const groups = [
  ["specs", "car-front", "Комплектация", "decode brief autopark gos2vin vin2gos"],
  ["mileage", "gauge", "Пробег и ТО", "probeg service"],
  ["damages", "triangle-alert", "ДТП и повреждения", "accidents accidents_rt europrotocol hidden_damage"],
  ["ownership", "users", "Регистрация", "gibdd plate_history gibdd_archive"],
  ["legal", "shield-check", "Ограничения и залоги", "score pledge lawsuits lizing fines_gis fines enforcement"],
  ["insurance", "file-check-2", "Страхование", "osago osago_history"],
  ["model", "scan-line", "Особенности модели", "pros_cons recalls"],
  ["photos", "images", "Фотографии", "nomerogram"],
  ["market", "chart-no-axes-combined", "Продажи и оценка", "offers price"],
  ["use", "route", "Использование", "taxi taxi_plate sharing sharing_vin invalid_reg truck_pass rnis ktg_permit"],
  ["documents", "files", "Документы и ввоз", "elpts customs customs_fts"],
  ["more", "layers", "Другие сведения", ""],
];
export const titles = {
  decode: "Заводская комплектация", brief: "Основные характеристики", autopark: "Номер и сведения о двигателе", gos2vin: "Данные по госномеру", vin2gos: "Регистрационный номер по VIN",
  probeg: "Техосмотры и показания пробега", service: "История сервисных работ", accidents: "ДТП в архиве", accidents_rt: "ДТП по данным ГИБДД", europrotocol: "ДТП по европротоколу", hidden_damage: "Повреждения, страховые выплаты и ремонт",
  gibdd: "Регистрация и владельцы", gibdd_archive: "Архив регистрации", plate_history: "История госномеров", score: "Ограничения и розыск", pledge: "Залоги автомобиля", lawsuits: "Арбитражные судебные дела", lizing: "Договоры лизинга", fines: "Штрафы ГИБДД", fines_gis: "Штрафы по данным ГИС ГМП", enforcement: "Исполнительные производства",
  osago: "Полисы ОСАГО", osago_history: "История страхования ОСАГО", pros_cons: "Сильные и слабые стороны модели", recalls: "Отзывные кампании производителя", nomerogram: "Фотографии автомобиля", offers: "История объявлений о продаже", price: "Стоимость автомобиля на рынке",
  taxi: "Разрешения на работу в такси", taxi_plate: "Такси — проверка по госномеру", sharing: "Использование в каршеринге", sharing_vin: "Каршеринг — архив по VIN", invalid_reg: "Разрешение на льготную парковку", truck_pass: "Грузовые пропуска", rnis: "Навигационный учёт РНИС", ktg_permit: "Разрешение на негабаритный груз", elpts: "Электронный ПТС", customs: "История ввоза и растаможки", customs_fts: "Таможенный выпуск и утильсбор",
};
export const guidance = {
  decode: "Сверьте двигатель, коробку и привод с автомобилем. Если вариантов несколько, VIN не позволяет выбрать комплектацию однозначно.",
  brief: "Краткие характеристики из регистрационных источников. Используйте для сверки с машиной, а не вместо осмотра.",
  autopark: "Сверьте номер двигателя на агрегате с регистрационными сведениями. Несколько записей могут отличаться.",
  gos2vin: "Проверьте, что VIN, кузов и данные СТС относятся к автомобилю перед вами.", vin2gos: "Номер и регистрационные сведения на дату получения отчёта.",
  probeg: "Сравните историю показаний с одометром. Снижение пробега — повод проверить записи, а не доказательство скрутки.",
  service: "История известных источнику работ. Отсутствие записи не означает, что обслуживание не проводилось.",
  accidents: "Архивные сведения, не проверка в реальном времени. Сверьте зоны повреждений с кузовом и результатами осмотра.",
  accidents_rt: "ДТП, оформленные ГИБДД. Повреждения без оформления в этой базе могут отсутствовать.",
  europrotocol: "Случаи, оформленные без сотрудников ГИБДД. По полису и дате можно сверить событие с другими записями.",
  hidden_damage: "Проверьте указанные зоны кузова, состав ремонта и заменённые детали. События разных источников могут относиться к одному повреждению.",
  gibdd: "Это периоды регистрации, а не гарантированное число разных владельцев. Открытый период указан на дату отчёта.",
  gibdd_archive: "Архивный снимок регистрации. Последний период открыт на дату архивной проверки, а не обязательно сегодня.",
  plate_history: "Прежние госномера от последнего к первому. Источник не сообщает даты их смены.",
  score: "При отметке ограничения или розыска изучите основание и организацию. Состояние указано на дату проверки.",
  pledge: "Действующий и прекращённый залог — разные результаты. Ниже показаны сроки, стороны и изменения уведомлений.",
  lawsuits: "Упоминание автомобиля в деле само по себе не означает запрет. Проверьте содержание судебного документа.",
  lizing: "Сверьте действующие договоры, сроки и сведения о прекращении. История лизинга не равна текущему обременению.",
  fines: "Постановления, суммы и сроки оплаты на дату проверки. Скидка зависит от даты и условий постановления.",
  fines_gis: "Если ответ неполный, часть штрафов может отсутствовать. Срок скидки и срок оплаты показаны отдельно.",
  osago: "Статус полиса относится к дате проверки. Сверьте автомобиль, страховую компанию и срок действия.",
  osago_history: "Назначение «такси», тип собственника и периоды использования помогают понять историю эксплуатации. Пропуск в истории не доказывает отсутствие страховки.",
  pros_cons: "Справочная характеристика модели, не диагноз этого автомобиля. Используйте слабые стороны как план осмотра; оценки не переводятся в выдуманные баллы.",
  recalls: "Проверьте, подпадает ли автомобиль под кампанию и устранён ли дефект у дилера. Запись об отзыве не подтверждает выполнение ремонта.",
  nomerogram: "Фотографии из открытых объявлений. Сверьте кузов, комплектацию и госномер: снимок не заменяет осмотр.",
  offers: "Сопоставьте даты, цены, пробег и описание повреждений. Если принадлежность объявления не подтверждена, не считайте его историей этой машины.",
  price: "Ориентир по объявлениям похожих автомобилей, не стоимость ремонта и не подтверждённая цена сделки.",
  taxi: "Наличие разрешения — свидетельство регистрации в реестре такси, а не подтверждение фактического режима эксплуатации.",
  taxi_plate: "Проверка разрешений по госномеру. Сверьте VIN и даты в найденной записи.",
  sharing: "Запись об использовании в каршеринге — повод внимательно проверить износ салона, тормозов и подвески.",
  sharing_vin: "Архивная проверка по VIN. Отсутствие записи в архиве не исключает использование в каршеринге.",
  invalid_reg: "Включение автомобиля в реестр разрешает парковку на специальных местах; это не характеристика его технического состояния.",
  truck_pass: "Для каждого пропуска сверяйте зону, время суток, срок и аннулирование. Статус относится к дате проверки.",
  rnis: "Последний сигнал навигации не является текущим местоположением автомобиля.",
  elpts: "Сверьте статус ЭПТС, утилизационный сбор и таможенные ограничения с документами автомобиля.",
  customs: "Отсутствие сведений о ввозе не доказывает отсутствие растаможки. Для российской сборки таможенных записей может не быть.",
  customs_fts: "Дата выпуска и сведения об утильсборе получены из таможенного источника. Статус сбора показан отдельно от выпуска.",
};
export function insight({ code, data, status }) {
  if (!data || !["done", "not_found"].includes(status) || data.success === 0) return "";
  let chart = "";
  if (code === "probeg") {
    const points = mileageSeries(Array.isArray(data.records) ? data.records : []);
    if (points.length) {
      chart = `<div class="report-range"><div><small>Первая отметка</small><b>${num(points[0][1])} км</b></div><div><small>Последняя отметка</small><b>${num(points.at(-1)[1])} км</b></div></div>${graph(points, "км")}`;
      const records = data.records.filter(r => mileageSeries([r]).length).sort((a, b) => stamp(a.date_of_diagnosis).localeCompare(stamp(b.date_of_diagnosis)));
      const rows = records.map((r, i) => {
        const diff = i ? points[i][1] - points[i - 1][1] : null;
        const extra = renderFields(r, { code, nested: true, skip: new Set(["date_of_diagnosis", "car_mileage"]) });
        return `<tr><td>${esc(date(points[i][0]))}</td><td>${num(points[i][1])}</td><td ${diff < 0 ? 'class="decrease"' : ""}>${diff === null ? "—" : (diff > 0 ? "+" : "") + num(diff)}</td></tr>${extra ? `<tr class="report-diagnostic"><td colspan="3">${extra}</td></tr>` : ""}`;
      }).reverse().join("");
      const other = data.records.filter(r => !mileageSeries([r]).length);
      return `${chart}<table class="car-mileage"><thead><tr><th>Техосмотр</th><th>Пробег, км</th><th>Изменение</th></tr></thead><tbody>${rows}</tbody></table>${renderFields(data, { code, skip: new Set(["records"]) })}${other.length ? renderFields({ records: other }, { code }) : ""}`;
    }
  }
  if (code === "price") {
    const points = Object.entries(data.dynamics?.byMonth || {}).filter(([m, n]) => /^\d{4}-\d{2}$/.test(m) && n !== null && n !== "" && Number.isFinite(Number(n))).sort(([a], [b]) => a.localeCompare(b)).map(([m, n]) => [m + "-01", Number(n)]);
    chart = graph(points, "₽");
  }
  const content = renderFields(data, { code, archival: data.archival === true });
  const registry = code === "invalid_reg" ? `<div class="report-notice">${data.found ? "Автомобиль включён в реестр льготной парковки" : "Записи в реестре льготной парковки не найдено"}</div>` : "";
  return `${chart}${registry}${content}`;
}
export const reportTitle = block => Object.hasOwn(titles, block.code) ? titles[block.code] : /[а-яё]/i.test(block.name || "") ? block.name : "Дополнительная проверка";
export const reportGuidance = code => Object.hasOwn(guidance, code) ? guidance[code] : "Сведения источника на дату проверки. Сопоставьте их с автомобилем и документами.";
