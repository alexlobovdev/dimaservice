import { esc,icon,paint } from "./core.js";
import {groups,insight} from "./report-insights.js";
import {bindPhotos} from "./vehicle-overview.js";
const labels = {
  checkedAt:"Дата проверки", engineNumber:"Номер двигателя", chassisNumber:"Номер шасси", num:"Номер", policyNumber:"Номер полиса", policySerial:"Серия",companyName:"Страховая компания",startDate:"Начало действия",endDate:"Окончание",periods:"Периоды",policies:"Полисы",isActive:"Действует",active:"Действующие",photos:"Фотографии",prosList:"Сильные стороны",consList:"Особенности",driveUnitType:"Тип привода",transmissionType:"Коробка передач",isCarsharing:"Использование в каршеринге",totalPhotos:"Количество фото",plant:"Завод", restrictions:"Ограничения",searches:"Розыск",fines:"Штрафы",total_sum:"Общая сумма",unpaid:"Неоплаченные",lastRegAction:"Последнее действие", recordStatus:"Состояние регистрации",card_status:"Статус карты",eaisto_number:"Карта ЕАИСТО",car_number:"Госномер",is_valid:"Действительна",car_vin:"VIN", operator_number:"Номер оператора",car_body:"Кузов", car_chassis:"Шасси", numberOfOwners:"Владельцы",years:"Годы выпуска",vendor:"Производитель",transmissionTypeName:"Коробка передач", requested:"В запросе",normalized:"Нормализовано",reliability:"Надёжность",liquidity:"Ликвидность", response:"Ответ", match:"Совпадение",source:"Источник",dateTime:"Дата и время",sold:"Продано",similar:"Похожие автомобили",dynamics:"Динамика",ads:"Объявления",byMonth:"По месяцам",byYear:"По годам",
  success: "Запрос выполнен",
  query: "Запрос",
  status: "Статус",
  reason: "Причина",
  reason_code: "Код причины",
  name: "Название",
  title: "Наименование",
  text: "Описание",
  date: "Дата",
  place: "Место",
  region: "Регион",
  type: "Тип",
  found: "Найдено",
  records: "Записи",
  record: "Карточка",
  number: "Номер",
  from: "С",
  to: "По",
  data: "Данные",
  code: "Код",
  cost: "Стоимость",
  charged: "Списано, ₽",
  price: "Цена",
  description: "Описание",
  year: "Год",
  model: "Модель",
  brand: "Марка",
  color: "Цвет",
  ownershipPeriods: "Периоды регистрации",
  personType: "Тип владельца",
  vin: "VIN",
  plate: "Госномер",
  licensePlate: "Госномер",
  regNumber: "Госномер",
  bodyNumber: "Номер кузова",
  sts: "СТС",
  pts: "ПТС",
  engineVolume: "Объём двигателя, см³",
  powerHp: "Мощность, л.с.",
  powerKwt: "Мощность, кВт",
  maxWeight: "Максимальная масса",
  weightWithoutLoading: "Масса без нагрузки",
  car_mileage: "Пробег, км",
  mileage: "Пробег, км",
  date_of_diagnosis: "Дата осмотра",
  date_of_validity: "Действует до",
  damagePoints: "Места повреждений",
  damageState: "Состояние",
  damageDescription: "Повреждения",
  drive: "Привод",
  transmission: "Коробка передач",
  speeds: "Число передач",
  body: "Кузов",
  engine: "Двигатель",
  series: "Серия",
  fuelText: "Топливо",
  volumeL: "Объём, л",
  volumeCcm: "Объём, см³",
  powerPs: "Мощность, л.с.",
  torqueNm: "Крутящий момент, Н·м",
  variants: "Варианты комплектации",
  modification: "Модификация",
  generation: "Поколение",
  registrationMatch: "Совпадает с регистрацией",
  market: "Рынок",
  assembly: "Сборка",
  city: "Город",
  country: "Страна",
  doors: "Двери",
  isTaxi: "Использование в такси",

  images: "Изображения",
  error: "Ошибка",
  identifiers: "Идентификаторы",
  progress: "Готовность",
  created_at: "Создан",
  finished_at: "Завершён",
};
const label = (k) => (Object.hasOwn(labels, k) ? labels[k] : k);
function value(x) {
  if (x === null) return "—";
  if (typeof x === "boolean") return x ? "Да" : "Нет";
  if (typeof x === "string" && /^https:\/\//i.test(x))
    return `<a target="_blank" rel="noopener noreferrer" href="${esc(x)}">Открыть ссылку ↗</a>`;
  return esc(x);
}
function properties(obj, expanded = false) {
  return (
    Object.entries(obj)
      .map(([key, x]) => {
        const title = Array.isArray(obj)
          ? "№ " + (Number(key) + 1)
          : label(key);
        if (x && typeof x === "object") {
          const hint = Array.isArray(x)
            ? x.length
            : [x.title, x.date, x.name].find((v) => typeof v === "string");
          return `<details ${expanded ? "open" : ""}><summary>${esc(title)}${hint != null ? " · " + esc(hint) : ""}</summary>${properties(x, expanded)}</details>`;
        }
        return `<div class="report-field"><span>${esc(title)}</span><b>${value(x)}</b></div>`;
      })
      .join("") || "<small>Нет записей</small>"
  );
}
export const statuses = {
  done: "Готово",
  running: "В работе",
  queued: "В очереди",
  waiting: "Ожидание",
  not_found: "Сведений нет",
  skipped: "Пропущено",
  failed: "Ошибка",
  cancelled: "Отменено",
};
const titles={
 decode:"Расшифровка VIN",gibdd:"Периоды регистрации",gibdd_archive:"Архив регистрации",service:"Сервисные работы",probeg:"Техосмотры и пробег",accidents:"ДТП в архиве",accidents_rt:"ДТП по данным ГИБДД",hidden_damage:"Скрытые повреждения",score:"Ограничения и розыск",osago_history:"История ОСАГО",nomerogram:"Фотографии",offers:"Объявления о продаже",price:"Рыночная оценка",pros_cons:"Особенности модели",brief:"Основные данные",gos2vin:"VIN по госномеру",vin2gos:"Номер по VIN",autopark:"Номер двигателя"
};
function section(block,index,open,query){
 const {code,name,status,data,...meta}=block;
 const title=titles[code]||name||code;
 const total=data?.found??data?.totalPhotos??data?.record?.ownershipPeriods?.length;
 const note=meta.reason||meta.error?.message;
 const message=status!=="done"?statuses[status]||status:total===0||total===false?"Нет записей":typeof total==="number"?`Найдено · ${total}`:statuses[status]||status;
 const summary=`<summary><span>${esc(title)}</span><span class="report-state ${status==="failed"?"amber":status==="done"&&total!==0&&total!==false?"green":""}">${esc(message)}</span>${icon("chevron-down")}</summary>`;
 return `<details class="report-block" data-index="${index}" ${open?"open":""}>${summary}<div class="report-body">${note?`<p class="auto-sub">${esc(note)}</p>`:""}</div></details>`;
}
function searchText(data){
 if(data===null||typeof data!=="object")return String(data??"");
 return Object.entries(data).map(([k,x])=>[k,label(k),searchText(x)].join(" ")).join(" ");
}
export function showReport(root,raw,initial){
 const {blocks,...meta}=JSON.parse(raw);
 const index=blocks.map(b=>[titles[b.code],searchText(b)].join(" ").toLowerCase());
 const grouped=groups.map(([id,glyph,title,codes])=>({id,glyph,title,codes:codes.split(" "),items:[]}));
 blocks.forEach((b,i)=>(grouped.find(g=>g.codes.includes(b.code))||grouped.at(-1)).items.push(i));
 const menu=grouped.filter(g=>g.items.length);
 let group=menu.find(g=>g.id===initial)||menu[0];
 root.innerHTML=`<div class="report-toolbar"><label class="report-filter">${icon("search")}<input type="search" placeholder="Поиск по всему отчёту" aria-label="Поиск по отчёту" data-filter></label>
 <select aria-label="Раздел отчёта" data-category>${menu.map(g=>`<option value="${g.id}">${g.title} · ${g.items.length}</option>`).join("")}</select>
 <div class="report-groups">${menu.map(g=>`<button type="button" data-group="${g.id}">${icon(g.glyph)}${g.title}<span>${g.items.length}</span></button>`).join("")}</div>
 </div><div class="report-content"><div class="report-list"></div>
 <details class="report-meta"><summary>Данные запроса и исходный ответ</summary><div></div></details></div>`;
 const list=root.querySelector(".report-list"),filter=root.querySelector("[data-filter]"),select=root.querySelector("[data-category]");
 const metaEl=root.querySelector(".report-meta");
 metaEl.ontoggle=()=>{
   if(!metaEl.open||metaEl.querySelector("pre"))return;
   metaEl.querySelector("div").innerHTML=properties(meta)+"<pre></pre>";
   metaEl.querySelector("pre").textContent=raw;
 };
 function render(){
 const q=filter.value.trim().toLowerCase();
 const items=q?index.flatMap((s,i)=>s.includes(q)?[i]:[]):group?.items||[];
 root.querySelectorAll("[data-group]").forEach(b=>b.setAttribute("aria-pressed",String(!q&&b.dataset.group===group?.id)));
 select.value=group?.id||"";
 list.innerHTML=`<h3>${q?"Найдено разделов · "+items.length:group?.title||"Нет проверок"}</h3>`+items.map(i=>section(blocks[i],i,true,q)).join("");
 list.querySelectorAll(".report-block").forEach(el=>{
 const b=blocks[Number(el.dataset.index)];
 const body=el.querySelector(".report-body");
 function expand(){
 if(!el.open||body.dataset.ready)return;
 body.dataset.ready=1;
 let content="";
 try{content=insight(b)}catch{ /* A new schema still has a field view. */ }
 const data=b.data||{};
 const extras=Object.fromEntries(Object.entries(b).filter(([k])=>k!=="data"));
 const found=content.replace(/<[^>]+>/g,"").trim()||content.includes("<img");
 const fields=properties(data,!found||!!q);
 body.insertAdjacentHTML("beforeend",`${content}
 ${!found&&!b.reason&&!b.error&&b.status!=="done"?`<p class="auto-sub">${esc(statuses[b.status]||b.status)}</p>`:""}
 ${Object.keys(data).length?`<details class="report-extra" ${(!found&&b.status==="done"&&data.found!==0)||q?"open":""}><summary>Все поля проверки</summary>${fields}</details>`:""}
 <details class="report-extra"><summary>Об источнике</summary>${properties(extras)}</details>`);
 if(q){
 body.querySelectorAll(".report-field").forEach(row=>{
 if(!row.textContent.toLowerCase().includes(q))return;
 row.classList.add("matched-field");
 for(let p=row.parentElement;p&&p!==body;p=p.parentElement)if(p.tagName==="DETAILS")p.open=true;
 });
 }
 bindPhotos(body);paint();
 }
 el.ontoggle=expand;expand();
 });
 paint();
 }
 function choose(id){
 group=menu.find(g=>g.id===id)||menu[0];
 filter.value="";render();
 if(root.getBoundingClientRect().top<0)root.scrollIntoView({block:"start"});
 }
 select.onchange=()=>choose(select.value);
 root.querySelectorAll("[data-group]").forEach(b=>b.onclick=()=>choose(b.dataset.group));
 filter.oninput=render;
 filter.onkeydown=e=>{if(e.key==="Enter")e.preventDefault()};
 render();
 return choose;
}
