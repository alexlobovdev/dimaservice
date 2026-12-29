import {esc,icon} from "./core.js";
import {date,stamp,num,graph,mileageSeries,photoLink,facts} from "./vehicle-overview.js";

export const groups=[
 ["specs","car-front","Комплектация","decode brief autopark gos2vin vin2gos"],
 ["mileage","gauge","Пробег и ТО","probeg service"],
 ["damages","triangle-alert","ДТП и повреждения","accidents accidents_rt europrotocol hidden_damage"],
 ["ownership","users","Регистрация","gibdd plate_history gibdd_archive"],
 ["legal","shield-check","Ограничения и залоги","score pledge lawsuits lizing fines_gis fines"],
 ["insurance","file-check-2","Страхование","osago osago_history"],
 ["model","scan-line","Особенности модели","pros_cons recalls"],
 ["photos","images","Фотографии","nomerogram"],
 ["market","chart-no-axes-combined","Продажи и оценка","offers price"],
 ["use","route","Использование","taxi taxi_plate sharing sharing_vin invalid_reg truck_pass rnis"],
 ["documents","files","Документы и ввоз","elpts customs customs_fts"],
 ["more","layers","Другие сведения",""]
];
const money=v=>num(v)+" ₽";
const join=parts=>parts.filter(x=>x!==null&&x!==undefined&&x!=="").join(" · ");
const yes=x=>x===true?"Да":x===false?"Нет":null;
const showUrl=url=>typeof url==="string"&&/^https:\/\//i.test(url)?`<a href="${esc(url)}" referrerpolicy="no-referrer" rel="noopener noreferrer" target="_blank">Перейти к объявлению ↗</a>`:"";
const sorted=(a,k)=>[...a].sort((x,y)=>stamp(y[k]).localeCompare(stamp(x[k])));
function event(title,meta,body){
 return `<div class="auto-event"><small>${esc(meta)}</small><strong>${esc(title)}</strong>${body||""}</div>`;
}
function flag(label,value,bad=true){
 if(typeof value!=="boolean")return "";
 return `<div class="report-flag ${value===bad?"amber":"green"}">${icon(value===bad?"circle-alert":"circle-check")}<b>${label}</b><span>${yes(value)}</span></div>`;
}
function photos(items){
 return `<div class="report-photos">${items.map((p,i)=>{
 const src=photoLink(p?.url||p);
 return src?`<a class="car-image" href="${esc(src)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer"><span>Фото ${i+1} ↗</span><img loading="lazy" data-car-photo src="${esc(src)}" referrerpolicy="no-referrer" alt="Фото ${i+1}"></a>`:"";
 }).join("")}</div>`;
}
export function insight({code,data:d,status}){
 if(!d||status!=="done")return "";
 const rows=d.records||[],r=d.record||{};
 switch(code){
 case "decode":return (d.variants||[]).map((v,i)=>{
 const e=v.engine||{},t=v.transmission||{};
 return `<div class="auto-variant"><h4>${esc(v.title||join([v.brand,v.model])||"Вариант "+(i+1))}</h4>
 ${facts([["Коробка передач",join([t.text,t.name||t.code,t.speeds&&t.speeds+" ст."])],["Привод",v.drive],["Серия двигателя",e.series],["Топливо",e.fuelText],["Объём",e.volumeCcm?num(e.volumeCcm)+" см³":e.volumeL&&e.volumeL+" л"],["Мощность",e.powerPs&&num(e.powerPs)+" л.с."],["Крутящий момент",e.torqueNm&&num(e.torqueNm)+" Н·м"],["Поколение",v.generation],["Сборка",join([v.assembly?.country,v.assembly?.city])],["Кузов",join([v.body,v.doors&&v.doors+' дв.'])]])}</div>`;
 }).join("");
 case "probeg":{
 const points=mileageSeries(rows);
 if(!points.length)return "";
 return `<div class="report-range"><div><small>Первая отметка</small><b>${num(points[0][1])} км</b></div><div><small>Последняя отметка</small><b>${num(points.at(-1)[1])} км</b></div></div>
 ${graph(points,"км")}
 <table class="car-mileage"><thead><tr><th>Техосмотр</th><th>Пробег, км</th><th>Разница</th></tr></thead><tbody>${points.map(([d,n],i)=>{
 const diff=i?n-points[i-1][1]:null;
 return `<tr><td>${esc(date(d))}</td><td>${num(n)}</td><td ${diff<0?'class="decrease"':""}>${diff===null?"—":(diff>0?"+":"")+num(diff)}</td></tr>`;
 }).reverse().join("")}</tbody></table>`;
 }
 case "service":return sorted(rows,"date").map(x=>event(x.type||"Обслуживание",join([date(x.date),x.city,x.mileage&&num(x.mileage)+" км"]),`<p>${esc(x.description)}</p>`)).join("");
 case "accidents":case "accidents_rt":case "hidden_damage":case "europrotocol":{
 const events=d.records||d.events||d.items||[];
 const s=d.summary||{};
 return facts([["ДТП",s.accidents],["За рубежом",s.accidents_abroad],["Страховые выплаты",s.insurance_payments],["Расчёты ремонта",s.repair_estimates],["Аукционы",s.salvage_auctions]])+sorted(events,"date").map(x=>event(x.type||x.title||"Происшествие",join([date(x.date),x.region,x.place]),`<p>${esc(join([x.damageState,x.damageDescription,x.description]))}</p>`)).join("");
 }
 case "gibdd":case "gibdd_archive":return facts([["Модель",r.model],["Год выпуска",r.year],["Цвет",r.color],["Категория",r.category]])+sorted(r.ownershipPeriods||[],"from").map(p=>event(date(p.from)+" — "+(date(p.to)||"по настоящее время"),p.personType)).join("");
 case "plate_history":return `<div class="report-plates">${(d.plates||[]).map(x=>`<b>${esc(x.regNumber||x)}</b>`).join("")}</div>`;
 case "score":return flag("Запрет на регистрационные действия",d.status?.restricted)+flag("Розыск",d.status?.wanted)+flag("Спецрозыск",d.status?.spec_wanted)+facts([["Тип двигателя",r.engineType],["Коробка передач",r.transmissionType],["Тип привода",r.driveUnitType],["Сторона руля",r.wheelLocation],["Номер двигателя",r.engineNum],["Экокласс",r.ecologyClass]]);
 case "taxi":case "taxi_plate":return flag("Использование в такси",d.isTaxi);
 case "sharing":case "sharing_vin":return flag("Каршеринг",d.isCarsharing);
 case "lizing":return flag("Лизинг",d.isLeasing);
 case "pledge":return facts([["Всего записей",d.found],["Действующие залоги",d.active_count]]);
 case "fines_gis":case "fines":return facts([["Не оплачено",d.unpaid],["Общая сумма",d.total_sum!=null?money(d.total_sum):null]]);
 case "autopark":return facts([["Номер двигателя",d.engineNumber],["Год",d.year]]);
 case "gos2vin":case "vin2gos":return facts([["VIN",d.vin],["Госномер",d.licensePlate||d.regNumber],["Год",d.year],["Мощность",d.enginePower]]);
 case "brief":return facts([["Марка и модель",d.response?.mark_model],["Год",d.response?.year],["Двигатель",d.response?.engine_type],["Мощность",d.response?.horsepower]]);
 case "osago":case "osago_history":return sorted(d.policies||[],"startDate").map(p=>event(p.companyName||"Полис ОСАГО",join([date(p.startDate),date(p.endDate)]),`<p>${esc(join([p.policySerial,p.policyNumber,p.isActive?"Действует":p.status]))}</p>`)).join("");
 case "nomerogram":return photos(d.photos||[]);
 case "offers":return sorted(rows,"date").map(x=>event(x.title,join([date(x.date),x.city,x.source]),`<h4>${esc(join([x.price&&money(x.price),x.mileage&&num(x.mileage)+" км",x.sold&&"Продано"]))}</h4><p>${esc(x.description)}</p>${showUrl(x.url)}`)).join("");
 case "price":{
 const p=d.price||{};
 const points=Object.entries(d.dynamics?.byMonth||{}).filter(([m,n])=>/^\d{4}-\d{2}$/.test(m)&&Number.isFinite(n)).sort(([a],[b])=>a.localeCompare(b)).map(([m,n])=>[m+"-01",n]);
 return `${p.average?`<small>Средняя цена</small><strong class="auto-reading">${money(p.average)}</strong>`:""}${facts([["Минимум",p.min&&money(p.min)],["Максимум",p.max&&money(p.max)]])}${graph(points,"₽")}`;
 }
 case "pros_cons":return facts([["Надёжность",d.reliability],["Ликвидность",d.liquidity],["Коррозия кузова",d.bodyCorrosion]])+`<div class="report-comparison">${[[d.prosList,"Сильные стороны"],[d.consList,"На что обратить внимание"]].map(([list,title])=>list?.length?`<div><b>${title}</b><ul>${list.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div>`:"").join("")}</div>`;
 default:return "";
 }
}
