import { esc, icon } from "./core.js";
import { date, stamp, num, photoLink } from "./vehicle-overview.js";

export const labels = {
  vin: "VIN", plate: "Госномер", regNumber: "Госномер", licensePlate: "Госномер", bodyNumber: "Номер кузова", chassisNumber: "Номер шасси", chassis: "Номер шасси",
  car_vin: "VIN", car_number: "Госномер", car_body: "Номер кузова", car_chassis: "Номер шасси", engineNumber: "Номер двигателя", engineNum: "Номер двигателя",
  brand: "Марка", make: "Марка", model: "Модель", mark_model: "Марка и модель", markmodel: "Марка и модель", brandModel: "Марка и модель", title: "Описание", name: "Наименование",
  year: "Год выпуска", model_year: "Год выпуска", yearFrom: "Начало выпуска", yearTo: "Окончание выпуска", generation: "Поколение", modification: "Модификация", market: "Рынок выпуска", vehicle: "Автомобиль", car: "Автомобиль",
  body: "Кузов", bodyType: "Тип кузова", bodyName: "Кузов", color: "Цвет", doors: "Дверей", category: "Категория ТС", vehicleCode: "Категория ТС по реестру", vehicleType: "Тип автомобиля",
  engine: "Двигатель", engine_type: "Тип двигателя", engineType: "Тип двигателя", series: "Серия", fuelText: "Топливо", fuel: "Топливо", fuelCode: "Обозначение топлива", engineVolume: "Объём двигателя", volumeCcm: "Объём двигателя", volumeL: "Объём двигателя", engine_vol: "Объём двигателя", volume: "Объём двигателя",
  powerHp: "Мощность", powerPs: "Мощность", enginePower: "Мощность", horsepower: "Мощность", powerKwt: "Мощность", powerKw: "Мощность", torqueNm: "Крутящий момент", emission: "Экологический стандарт", ecologyClass: "Экокласс", layout: "Компоновка двигателя", valves: "Клапанов", aspiration: "Наддув", compression: "Степень сжатия", fuelRate: "Расход топлива",
  transmission: "Коробка передач", transmissionType: "Коробка передач", transmissionTypeName: "Коробка передач", kpp: "Коробка передач", gearbox: "Коробка передач", speeds: "Число передач", code: "Обозначение", text: "Описание", drive: "Привод", driveUnitType: "Привод", wheel: "Расположение руля", wheel_type: "Расположение руля", wheelLocation: "Расположение руля",
  assembly: "Сборка", plant: "Завод-изготовитель", vendor: "Производитель", manufacturer: "Производитель", country: "Страна", region: "Регион", city: "Город", regionName: "Регион", regionCode: "Код региона", registerDate: "Дата регистрации завода", years: "Годы выпуска", start: "Начало", finish: "Окончание", current: "Выпускается сейчас",
  maxWeight: "Разрешённая максимальная масса", weightWithoutLoading: "Масса без нагрузки", weight: "Масса", passengersCount: "Пассажирских мест", hasTrailer: "Использование с прицепом",
  sts: "Свидетельство о регистрации (СТС)", pts: "Паспорт автомобиля (ПТС)", num: "Номер документа", number: "Номер", date: "Дата", from: "Начало периода", to: "Окончание периода", recordStatus: "Состояние регистрации", lastRegAction: "Последнее регистрационное действие", ownershipPeriods: "Периоды регистрации", personType: "Тип владельца", numberOfOwners: "Число владельцев",
  mileage: "Пробег", car_mileage: "Пробег", mileage_km: "Пробег", odometer: "Показание одометра", odometer_km: "Пробег", odometer_mi: "Пробег в милях", odometer_unit: "Единица одометра", date_of_diagnosis: "Дата техосмотра", date_of_validity: "Карта действует до", eaisto_number: "Номер диагностической карты", operator_number: "Оператор техосмотра", card_status: "Диагностическая карта", is_valid: "Действительность карты",
  type: "Вид события", description: "Описание", place: "Место", kind: "Вид происшествия", damageState: "Состояние автомобиля после ДТП", damagePoints: "Зоны повреждений", damageDescription: "Описание повреждений", damage: "Повреждения", vehiclesInvolved: "Участников ДТП", participants: "Участники ДТП", department: "Подразделение ГИБДД", reference: "Номер материала ДТП", injured: "Пострадавших", deaths: "Погибших", ownRole: "Роль автомобиля в ДТП", hasAccidents: "ДТП в источнике", notInArchive: "Доступность архива",
  summary: "Сводка событий", accidents: "ДТП в России", accidents_abroad: "ДТП за рубежом", insurance_payments: "Страховые выплаты", repair_estimates: "Расчёты ремонта", salvage_auctions: "Продажи битых автомобилей", abroad: "Событие за рубежом", costs: "Расчёт стоимости ремонта", paint: "Окраска", labor: "Работы", parts: "Запчасти", total: "Итого", works: "Ремонтные операции", items: "Сведения", count: "Количество",
  status: "Состояние", restricted: "Ограничения регистрации", wanted: "Розыск", spec_wanted: "Спецрозыск", restrictions: "Действующие ограничения", searches: "Записи о розыске", restriction_name: "Вид ограничения", organization_name: "Кто наложил ограничение", reasons: "Основание ограничения", enforcement_number: "Исполнительное производство", enforcement_date: "Дата производства", osp_address: "Адрес отдела приставов", search_date: "Дата объявления в розыск",
  active_count: "Действующих залогов", active: "Действующих записей", register_date: "Дата записи в реестре", start_date: "Начало залога", end_date: "Прекращение залога", pledgors: "Залогодатели", pledgees: "Залогодержатели", pledgor_hidden: "Данные залогодателя скрыты", pledgee_hidden: "Данные залогодержателя скрыты", objects: "Предметы залога", history: "История изменений", inn: "ИНН", ogrn: "ОГРН", address: "Адрес", lessee: "Лизингополучатель", lessors: "Лизингодатели", lessees: "Лизингополучатели", contract: "Договор", subject: "Предмет договора", dateStart: "Начало договора", dateEnd: "Окончание договора", plannedEnd: "Плановое окончание", stopDate: "Дата прекращения", stopReason: "Причина прекращения", isSublease: "Сублизинг", isLeasing: "Лизинг", messages: "Изменения договора",
  fines: "Постановления", unpaid: "Неоплаченных штрафов", total_sum: "Общая сумма штрафов", num_post: "Номер постановления", sum: "Сумма штрафа", date_post: "Дата постановления", division_name: "Ведомство", division_code: "Код подразделения", enable_discount: "Оплата со скидкой", date_discount: "Скидка действует до", paid: "Оплата штрафа", amount: "Сумма", discount_percent: "Скидка", sum_with_discount: "К оплате со скидкой", paid_sum: "Уже оплачено", article: "Статья КоАП", offense_name: "Нарушение", offense_date: "Дата нарушения", offense_place: "Место нарушения", coordinates: "Координаты нарушения", lat: "Широта", lon: "Долгота", valid_until: "Оплатить до", payment: "Реквизиты оплаты", payee: "Получатель", bik: "БИК", account: "Расчётный счёт", corr_account: "Корреспондентский счёт", kbk: "КБК", oktmo: "ОКТМО", purpose: "Назначение", complete: "Полнота сведений",
  policies: "Полисы ОСАГО", companyName: "Страховая компания", policySerial: "Серия полиса", policyNumber: "Номер полиса", startDate: "Начало действия", endDate: "Окончание действия", createDate: "Дата оформления", periods: "Периоды использования", purposeType: "Цель использования", driversLimited: "Ограничение по водителям", driversCount: "Допущено водителей", ownerType: "Собственник", insurantType: "Страхователь", followsToRegistration: "Следование к месту регистрации", isActive: "Действует на дату проверки",
  isTaxi: "Разрешения такси", permitNumber: "Номер разрешения такси", carLabel: "Автомобиль в разрешении", dateFrom: "Действует с", dateTo: "Действует до", dateFgisAdded: "Добавлен в реестр", isLiftingDevice: "Подъёмное устройство", isActual: "Разрешение действительно", carriers: "Перевозчики", isCarsharing: "Каршеринг", company: "Оператор каршеринга", checkedBy: "Источник проверки", source: "Источник сведений",
  reliability: "Надёжность модели", reliabilityLevel: "Оценка надёжности", liquidity: "Ликвидность модели", liquidityLevel: "Оценка ликвидности", bodyCorrosion: "Коррозионная стойкость кузова", pros: "Сильные стороны", prosList: "Сильные стороны", cons: "Что проверить при осмотре", consList: "Что проверить при осмотре", registrationMatch: "Сверка с регистрацией", full: "Точность комплектации", confirmed: "Подтверждение комплектации", decoded: "Основание характеристик", campaignCount: "Отзывных кампаний", reason: "Причина отзыва",
  displosal_fee: "Утилизационный сбор", restrictions_status: "Ограничения ЭПТС", customs_restrictions_status: "Таможенные ограничения", last_reg_action: "Последнее регистрационное действие", production: "Изготовление", recyclingFee: "Утилизационный сбор", paymentStatus: "Статус уплаты", personalUse: "Ввоз для личного пользования", customsCode: "Таможенный орган", declarationNumber: "Номер декларации", sender: "Отправитель", senderAddress: "Адрес отправителя", recipient: "Получатель", recipientAddress: "Адрес получателя", sendingCountry: "Страна отправления", manufactureCountry: "Страна производства", customsCost: "Таможенная стоимость", statisticalCostUsd: "Статистическая стоимость, USD", tnved: "Код ТН ВЭД", releaseDate: "Дата таможенного выпуска", releaseTime: "Время таможенного выпуска", recommendation: "Что ещё проверить",
  price: "Стоимость", average: "Средняя цена", min: "Минимальная цена", max: "Максимальная цена", priceDelta: "Изменение цены", oldPrice: "Предыдущая цена", currency: "Валюта", sold: "Продажа", owners: "Число владельцев", damaged: "Повреждения в объявлении", views: "Просмотров", seller: "Продавец", phone: "Сведения о продавце", countCar: "Автомобилей у продавца", countOffer: "Объявлений у продавца", isFake: "Признак недостоверного объявления", match: "Принадлежность объявления", similar: "Автомобили за похожую цену", dynamics: "Изменение цены", byMonth: "Цены по месяцам", byYear: "Цены по годам", countByMonth: "Предложений по месяцам", countByYear: "Предложений по годам", ads: "Предложения на рынке", list: "Объявления", photos: "Фотографии", images: "Изображения", image: "Фото автомобиля", url: "Ссылка", CaseUrl: "Карточка судебного дела", FileUrl: "Документ суда", RegistrationDate: "Дата регистрации дела", InstanceNumber: "Инстанция", CaseNumber: "Номер дела", FileName: "Судебный документ", InstanceLevel: "Уровень суда", Court: "Суд", Type: "Вид документа", ContentTypes: "Категории спора",
  noticeNumber: "Номер извещения о ДТП", totalPhotos: "Всего фотографий", condition: "Состояние в объявлении", contact: "Контакт продавца", specialConditions: "Особые условия", message: "Примечание", note: "Примечание", normalized: "Номер после проверки", requested: "Проверяемый номер",
  passes: "Пропуска", passNumber: "Номер пропуска", zone: "Зона действия", cancelDate: "Дата аннулирования", period: "Время действия", passType: "Вид пропуска", lastMark: "Последний навигационный сигнал", lastMarkDaysAgo: "Дней с последнего сигнала", sources: "Источники навигации", originType: "Система передачи", bnsoNumber: "Номер навигационного оборудования", records: "Записи", record: "Сведения об автомобиле", response: "Характеристики", variants: "Возможные комплектации", plates: "Прежние госномера", events: "События", checkedAt: "Дата проверки", found: "Найдено записей",
};
const technical = new Set("success query billing requestId request_id taskId task_id poll pollAfterSec maxWaitSec etaSec retryAfterSec ms testMode schema checkDigit id CaseId excluded vinResolved method docs error reason_code done page pages pageSize totalPages".split(" "));
const rootOnly = new Set("found checkedAt checked_at requestDate archival dataNote".split(" "));
const units = { engineVolume: "см³", volumeCcm: "см³", volumeL: "л", powerHp: "л.с.", powerPs: "л.с.", enginePower: "л.с.", horsepower: "л.с.", powerKwt: "кВт", powerKw: "кВт", torqueNm: "Н·м", maxWeight: "кг", weightWithoutLoading: "кг", weight: "кг", mileage: "км", car_mileage: "км", mileage_km: "км", odometer_km: "км", odometer_mi: "миль", discount_percent: "%" };
const moneyFields = new Set("average min max price oldPrice priceDelta total_sum sum sum_with_discount paid_sum customsCost".split(" "));
const enums = {
  FWD: "Передний", RWD: "Задний", AWD: "Полный", "4WD": "Полный", SDN: "Седан", HB: "Хэтчбек", WGN: "Универсал", sedan: "Седан", hatchback: "Хэтчбек", liftback: "Лифтбек", wagon: "Универсал", coupe: "Купе", convertible: "Кабриолет", suv: "Внедорожник / кроссовер", minivan: "Минивэн", van: "Фургон", pickup: "Пикап", MT: "Механическая", AT: "Автоматическая", CVT: "Вариатор", AMT: "Роботизированная", DCT: "Робот с двумя сцеплениями",
  valid: "Действительна", expired: "Срок истёк", invalid: "Недействительна", unknown: "Нет подтверждения", mileage_only: "Только отметка пробега, без диагностической карты", active: "Действует", terminated: "Прекращён", archive: "Архив проверок", registry: "Реестр", database: "Архивная база", official: "Официальные сведения", unofficial: "Неофициальные сведения", provider: "Данные источника", private: "Частное лицо", person: "Физическое лицо", individual: "Физическое лицо", legal: "Юридическое лицо", organization: "Организация", taxi: "Такси", personal: "Личное использование", commercial: "Коммерческое использование", unlimited: "Без ограничения", high: "Высокая", medium: "Средняя", low: "Низкая", day: "Дневной", night: "Ночной", allday: "Круглосуточный", km: "км", mi: "мили", RUB: "₽", USD: "USD", EUR: "EUR", petrol: "Бензин", diesel: "Дизель", electric: "Электрический", hybrid: "Гибрид", left: "Левый", right: "Правый",
  accident: "ДТП", accident_abroad: "ДТП за рубежом", insurance_payment: "Страховая выплата", repair_estimate: "Расчёт ремонта", salvage_auction: "Аукцион повреждённого автомобиля",
};
const flags = {
  restricted: ["Есть запрет на регистрационные действия", "Запретов в источнике не найдено", true], wanted: ["Автомобиль числится в розыске", "Записей о розыске не найдено", true], spec_wanted: ["Есть отметка спецрозыска", "Отметок спецрозыска не найдено", true],
  isTaxi: ["Найдены разрешения на работу в такси", "Разрешений такси не найдено", true], isCarsharing: ["Есть запись об использовании в каршеринге", "Записей о каршеринге не найдено", true], isLeasing: ["Найдены договоры лизинга", "Договоров лизинга не найдено", true],
  isActive: ["Действует на дату проверки", "Не действует на дату проверки"], isActual: ["Разрешение действительно", "Разрешение не действует"], is_valid: ["Карта действительна на дату проверки", "Карта недействительна на дату проверки", false],
  full: ["Модификация определена однозначно", "Модификацию нужно сверить с автомобилем", false], confirmed: ["Комплектация подтверждена данными автомобиля", "Подтверждения комплектации нет", false], decoded: ["Заводская расшифровка VIN", "Характеристики собраны по регистрации"], registrationMatch: ["Совпадает с данными регистрации", "Совпадение с регистрацией не подтверждено", false],
  complete: ["Получены ответы всех источников", "Часть источников не ответила — сведения неполные", false], notInArchive: ["VIN не найден в архиве — история ДТП неизвестна", "В архиве есть проверка автомобиля", true], hasAccidents: ["В источнике есть записи о ДТП", "В этом источнике записей о ДТП нет", true], damaged: ["В объявлении отмечены повреждения", "В объявлении повреждения не отмечены", true], isFake: ["Источник отметил объявление как недостоверное", "Источник не отметил объявление как недостоверное", true], paid: ["Штраф оплачен", "Штраф не оплачен", false], sold: ["Объявление о продаже закрыто", "Продажа не подтверждена"], driversLimited: ["Ограниченный список водителей", "Без ограничения числа водителей"],
};
export const fieldLabel = key => Object.hasOwn(labels, key) ? labels[key] : /^\d{4}-\d{2}$/.test(key) ? new Date(key + "-01T00:00:00Z").toLocaleDateString("ru-RU", { month: "long", year: "numeric", timeZone: "UTC" }) : /^\d{4}$/.test(key) || /[а-яё]/i.test(key) ? key : "Дополнительные сведения";
const translated = value => Object.hasOwn(enums, value) ? enums[value] : String(value);
const numeric = value => (typeof value === "number" || typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value.trim())) && Number.isFinite(Number(value));
export function safeLink(value) {
  try { const url = new URL(value); if (url.protocol === "https:" && !url.username && !url.password) return url.href; } catch {}
}
export function displayValue(key, value, context = {}) {
  if (value == null || value === "") return "Нет сведений";
  if (typeof value === "boolean") return value ? "Да" : "Нет";
  if (typeof value === "string" && stamp(value) && /date|^from$|^to$|^start$|^end$|^lastMark$|^valid_until$|^plannedEnd$|^stopDate$/i.test(key)) {
    const time = value.match(/[T ](\d{2}:\d{2}(?::\d{2})?)/)?.[1];
    return date(value) + (time && time !== "00:00:00" ? " · " + time + " (время источника)" : "");
  }
  if (numeric(value) && Object.hasOwn(units, key)) return num(value) + " " + units[key];
  if (numeric(value) && (moneyFields.has(key) || key === "amount" && context.currency || context.monetary)) return num(value) + " " + (context.currency || "₽");
  if (key === "match") return value === "vin" ? "VIN объявления совпадает" : value === "car" ? "Объявление этого автомобиля" : value === "unknown" ? "Принадлежность объявления не подтверждена" : String(value);
  if (key === "checkedBy") return translated(value);
  if (["type", "body", "bodyType", "drive", "transmission", "status", "card_status", "source", "originType", "ownerType", "insurantType", "purpose", "purposeType", "period", "reliabilityLevel", "liquidityLevel", "fuelCode", "wheelLocation", "odometer_unit", "currency"].includes(key)) return translated(value);
  return String(value);
}
function field(key, value, context) {
  if (Object.hasOwn(flags, key) && (typeof value === "boolean" || value == null || ["full", "decoded", "confirmed"].includes(key) && [0, 1].includes(value))) {
    const [positive, negative, danger] = flags[key], known = value != null, yes = !!value;
    const tone = !known || danger == null ? "neutral" : yes === danger ? "amber" : "green";
    return `<div class="report-flag ${tone}">${icon(tone === "amber" ? "circle-alert" : tone === "green" ? "circle-check" : "info")}<div><small>${esc(fieldLabel(key))}</small><b>${esc(known ? yes ? positive : negative : "Источник не сообщил результат")}</b></div></div>`;
  }
  if (value == null || value === "") return "";
  const link = typeof value === "string" ? safeLink(value) : undefined;
  const title = key === "kpp" ? context.parent === "payment" ? "КПП получателя" : "Коробка передач" : key === "series" && context.parent === "engine" ? "Серия двигателя" : context.parent === "transmission" && ["name", "code", "text"].includes(key) ? { name: "Модель коробки", code: "Заводское обозначение коробки", text: "Тип коробки" }[key] : fieldLabel(key);
  const content = link ? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">${/photo|image/i.test(key) ? "Открыть фотографию" : /url|file/i.test(key) ? title === "Ссылка" ? "Открыть источник" : esc(title) : "Открыть документ"} ↗</a>` : esc(displayValue(key, value, context));
  if (["description", "text", "damageDescription", "reason", "reasons", "bodyCorrosion", "reliability", "liquidity", "message", "condition", "specialConditions"].includes(key)) return `<div class="report-prose report-field"><span>${esc(title)}</span><p>${content}</p></div>`;
  return `<div class="report-field" data-field="${esc(key)}"><span>${esc(title)}</span><b>${content}</b></div>`;
}
function photos(values) {
  return `<div class="report-photos">${values.map((p, i) => {
    const raw = typeof p === "string" ? p : p?.url || p?.image || p?.thumb, src = photoLink(raw), link = safeLink(raw);
    const image = src ? `<a class="car-image" href="${esc(src)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer"><span>Фото ${i + 1} ↗</span><img loading="lazy" data-car-photo src="${esc(src)}" referrerpolicy="no-referrer" alt="Фотография автомобиля ${i + 1}"></a>` : link ? `<a class="report-photo-link" href="${esc(link)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">${icon("image")} Открыть фото ${i + 1} ↗</a>` : "";
    const extra = p && typeof p === "object" ? renderFields(p, { skip: new Set(["url", "image", "thumb", "width", "height", "w", "h"]), nested: true }) : "";
    return image || extra ? `<div>${image}${extra}</div>` : "";
  }).join("")}</div>`;
}
const eventDates = ["date", "date_of_diagnosis", "from", "startDate", "dateStart", "register_date", "date_post", "RegistrationDate", "releaseDate", "search_date", "enforcement_date"];
const eventTitles = { service: "Сервисное обслуживание", accidents: "Происшествие", accidents_rt: "ДТП", hidden_damage: "Событие с повреждениями", europrotocol: "ДТП по европротоколу", pledge: "Уведомление о залоге", lizing: "Договор лизинга", recalls: "Отзывная кампания", elpts: "Электронный ПТС", customs: "Таможенное оформление", customs_fts: "Таможенный выпуск", fines: "Штраф", fines_gis: "Штраф", lawsuits: "Судебный документ", offers: "Объявление о продаже", autopark: "Сведения о двигателе", probeg: "Диагностическая карта" };
function collection(key, values, context) {
  if (!values.length) return "";
  if (["photos", "images"].includes(key)) return photos(values);
  if (values.every(v => v == null || typeof v !== "object")) return `<section class="report-collection" data-field="${esc(key)}"><h4>${esc(fieldLabel(key))}</h4><ul class="report-values">${values.filter(v => v != null && v !== "").map(v => `<li>${safeLink(v) ? `<a href="${esc(safeLink(v))}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">Открыть источник ↗</a>` : esc(displayValue(key, v, context))}</li>`).join("")}</ul></section>`;
  const ordered = values.map((v, i) => ({ v, i, d: v && typeof v === "object" ? eventDates.map(k => stamp(v[k])).find(Boolean) || (/^\d{4}$/.test(String(v.year)) ? v.year + "-01-01" : "") : "" })).sort((a, b) => b.d.localeCompare(a.d) || a.i - b.i);
  return `<section class="report-collection" data-field="${esc(key)}"><h4>${esc(fieldLabel(key))}<span>${values.length}</span></h4>${ordered.map(({ v, i }) => {
    if (!v || typeof v !== "object") return field(key, v, context);
    const dateKey = eventDates.find(k => v[k]), titleKey = ["title", "companyName", "CaseNumber", "restriction_name", "kind", "type", "name", "zone"].find(k => typeof v[k] === "string" && v[k]);
    const ownership = key === "ownershipPeriods" || key === "periods";
    const title = ownership ? `${date(v.from || v.start)} — ${v.to || v.end ? date(v.to || v.end) : context.archival ? "на дату архивной проверки" : "на дату отчёта"}` : titleKey ? displayValue(titleKey, v[titleKey], context) : key === "variants" ? [v.brand, v.model].filter(Boolean).join(" ") || "Вариант комплектации " + (i + 1) : eventTitles[context.code] || fieldLabel(key);
    const timeline = ["records", "events", "policies", "passes", "history"].includes(key) || context.code === "lawsuits";
    const eventYear = key === "events" && v.year;
    const meta = ownership ? v.personType || "Период использования" : dateKey ? displayValue(dateKey, v[dateKey], context) : eventYear ? v.year + " год" : timeline ? "Дата не указана" : "";
    const skip = new Set(ownership ? ["from", "to", "start", "end", "personType"] : [dateKey, titleKey, ...(!dateKey && eventYear ? ["year"] : [])]);
    return `<div class="auto-event"><small>${esc(meta)}</small><strong>${esc(title)}</strong>${renderFields(v, { ...context, nested: true, skip, parent: key })}</div>`;
  }).join("")}</section>`;
}
export function renderFields(obj, context = {}) {
  if (obj == null) return "";
  if (typeof obj !== "object") return field("text", obj, context);
  if (Array.isArray(obj)) return collection("records", obj, context);
  return Object.entries(obj).map(([key, value]) => {
    if (context.skip?.has(key) || technical.has(key) || !context.nested && rootOnly.has(key)) return "";
    if (key.endsWith("_mask") && obj[key.slice(0, -5)]) return "";
    if (key.endsWith("_en") && obj[key.slice(0, -3)]) return "";
    if (key === "status" && typeof value === "string" && ["done", "pending", "processing", "not_found", "error"].includes(value)) return "";
    if (["pros", "cons"].includes(key) && obj[key + "List"]?.length) return "";
    if (key === "originType" && obj.type === value || key === "fuelCode" && obj.fuelText || key === "purposeType" && obj.purpose || key === "body" && obj.bodyName || key === "code" && context.parent === "transmission" && obj.name === value) return "";
    if (value == null && !flags[key] || value === "") return "";
    if (Array.isArray(value)) return collection(key, value, { ...context, skip: undefined });
    if (value && typeof value === "object") {
      if (key === "vin" && typeof value.normalized === "string") return field("vin", value.normalized, context);
      const inner = renderFields(value, { ...context, skip: undefined, nested: true, parent: key, currency: value.currency || context.currency, monetary: ["price", "costs", "byMonth", "byYear"].includes(key) });
      if (!inner) return "";
      return ["record", "response", "status", "data"].includes(key) ? inner : `<section class="report-section"><h4>${esc(fieldLabel(key))}</h4>${inner}</section>`;
    }
    const labelKey = key.endsWith("_mask") ? key.slice(0, -5) : key;
    return field(labelKey, value, { ...context, currency: obj.currency || context.currency });
  }).join("");
}
