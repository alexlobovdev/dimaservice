import {esc,icon} from "./core.js";
import {billable,totalCost} from "./order-utils.js";

export const num=n=>Number(n).toLocaleString("ru-RU",{maximumFractionDigits:2});
export function stamp(d){
 const s=String(d??"");
 const a=s.match(/^(\d{4})-(\d\d)-(\d\d)/);
 const b=s.match(/^(\d\d)\.(\d\d)\.(\d{4})/);
 const key=a?a[0]:b?[b[3],b[2],b[1]].join("-"):"";
 const parsed=new Date(key+"T00:00:00Z");
 return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===key?key:"";
}
export function date(d){
 const key=stamp(d);
 return key?new Date(key+"T00:00:00Z").toLocaleDateString("ru-RU",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}).replace(/ г\.$/,""):String(d||"");
}
export const engine=v=>v.engine||[v.engineVolume && v.engineVolume+" см³",v.powerHp && v.powerHp+" л.с."].filter(Boolean).join(" · ");
export const facts=rows=>`<dl class="auto-facts">${rows.filter(([,x])=>x!=null&&x!=="").map(([k,x])=>`<div><dt>${esc(k)}</dt><dd>${esc(x)}</dd></div>`).join("")}</dl>`;
export const sectionTitle=(glyph,name)=>`<h3 class="auto-title">${icon(glyph)}${esc(name)}</h3>`;
export function photoLink(value){
 try{
 const url=new URL(value);
 if(url.protocol==="https:" && ["s.nomerogram.ru","api.avtovincod.ru"].includes(url.hostname)&&!url.username&&!url.password)return url.href;
 }catch{}
}
export function bindPhotos(root){
 root.querySelectorAll("img[data-car-photo]").forEach(img=>{
  const failed=()=>{img.hidden=true;img.closest(".car-image")?.classList.add("unavailable");const button=img.closest(".auto-picture button");if(button)button.hidden=true};
  img.onerror=failed;
  if(img.complete&&!img.naturalWidth)failed();
 });
}

export function mileageSeries(records=[]){
 return (Array.isArray(records)?records:[]).filter(r=>r&&typeof r==="object").map(r=>[stamp(r.date_of_diagnosis),r.car_mileage==null||r.car_mileage===""?NaN:Number(String(r.car_mileage).replace(/\s/g,""))]).filter(([d,n])=>d&&Number.isFinite(n)&&n>=0).sort((a,b)=>a[0].localeCompare(b[0]));
}
export function graph(points,unit){
 if(points.length<2)return "";
 const values=points.map(p=>p[1]),min=Math.min(...values),max=Math.max(...values);
 const times=points.map(p=>Date.parse(p[0]));
 const span=times.at(-1)-times[0];
 const dots=points.map(([d,n],i)=>[10+380*(span?(times[i]-times[0])/span:i/(points.length-1)),102-85*(max===min?.5:(n-min)/(max-min)),d,n]);
 const path=dots.map(([x,y])=>x+","+y).join(" ");
 const drop=unit==="км"&&values.some((n,i)=>n<values[i-1]);
 return `<figure class="car-plot"><svg viewBox="0 0 400 116" role="img" aria-label="${esc(`Динамика от ${num(values[0])} до ${num(values.at(-1))} ${unit}`)}">
 ${[16,59,102].map(y=>`<path d="M10 ${y}H390" stroke="#dbe4f3" stroke-dasharray="4 4"/>`).join("")}
 <polygon points="10,108 ${path} 390,108" fill="#215bf5" opacity=".09"/>
 <polyline points="${path}" fill="none" stroke="#2458ee" stroke-width="3" stroke-linejoin="round"/>
 ${dots.map(([x,y,d,n],i)=>`<circle cx="${x}" cy="${y}" r="4.6" fill="${drop&&n<values[i-1]?"#de6a22":"#2458ee"}" stroke="white" stroke-width="2"><title>${esc(date(d))} · ${num(n)} ${unit}</title></circle>`).join("")}</svg>
 <figcaption><span>${esc(date(points[0][0]))}</span><span>${esc(date(points.at(-1)[0]))}</span></figcaption></figure>
 ${drop?'<p class="auto-warning">Есть снижение показаний. Сверьте записи о пробеге.</p>':""}`;
}

function badgePlate(plate){
 const match=plate?.match(/^(.{6})(\d{2,3})$/u);
 if(!match)return plate?`<strong>${esc(plate)}</strong>`:"";
 return `<span class="car-plate">${esc(match[1])}<span>${match[2]}<i>RUS</i></span></span>`;
}
export function vehicleHeading(car,v,visit,photo){
 const vin=car.vin||v.vin;
 const model=car.model||v.model||visit?.car||"Новый автомобиль";
 return `<div class="auto-identity">
 <div class="auto-picture">${icon("car-front")}${photo?`<button type="button" data-jump="photos" aria-label="Открыть фотографии автомобиля"><img data-car-photo referrerpolicy="no-referrer" src="${esc(photo)}" alt=""></button>`:""}</div>
 <div class="auto-name"><div><h3>${esc(model)}</h3>${badgePlate(car.plate||v.plate)}</div>
 <div class="auto-id">${car.year||v.year?`<span>${esc(car.year||v.year)} г.</span>`:""}${vin?`<button type="button" data-vin="${esc(vin)}" title="Скопировать VIN">VIN <b>${esc(vin)}</b> ${icon("copy")}</button>`:""}</div></div>
 <button type="button" class="auto-edit" data-pane="edit">${icon("pencil")} ${car.id?"Изменить":"Заполнить карточку"}</button></div>`;
}
export function overview(car,report,blocks,history){
 const source=report?.vehicle||{};
 const v={...source,...Object.fromEntries(Object.entries(car).filter(([,x])=>x!==null&&x!==""))};
 const records=blocks.probeg?.status==="done"?blocks.probeg.data?.records||[]:report?.sections?.probeg?.status==="done"?report.sections.probeg.rows||[]:[];
 const series=mileageSeries(records);
 const last=series.at(-1);
 const accidents=blocks.accidents?.status==="done"?blocks.accidents.data?.records:report?.sections?.accidents?.status==="done"?report.sections.accidents.rows:null;
 const ownership=blocks.gibdd?.status==="done"?blocks.gibdd.data?.record?.ownershipPeriods:report?.sections?.gibdd?.status==="done"?report.sections.gibdd.rows:null;
 const status=blocks.score?.status==="done"?blocks.score.data?.status:null;
 const policies=blocks.osago_history?.status==="done"?blocks.osago_history.data?.policies:null;
 const risk=status?.restricted||status?.wanted||status?.spec_wanted;
 const highlights=[
 ["damages","triangle-alert","ДТП в архиве",accidents?.length,accidents?.length?"amber":""],
 ["ownership","users","Периоды регистрации",ownership?.length],
 ["legal","shield-check","Ограничения и розыск",risk?"Есть отметки":status?.restricted===false&&status.wanted===false&&status.spec_wanted===false?"Не найдены":null,risk?"amber":"green"],
 ["insurance","file-check-2","ОСАГО",policies?.some(p=>p.isActive)?"Есть активный":policies?.length?"В архиве":null],
 ].filter(([, , ,value])=>value!=null);
 const available=Object.keys(blocks).length||Object.keys(report?.sections||{}).length;
 const carMileage=car.mileage!=null?num(car.mileage)+" км":null;
 const rows=[["Двигатель",engine(v)],["Коробка передач",v.gearbox],["Привод",v.drive],["Кузов",v.body],["Цвет",v.color],["Поколение",v.generation],["Пробег в сервисе",carMileage],["Модификация",v.modification]];
 const recent=history.map(h=>({h,order:h.work_order&&JSON.parse(h.work_order)})).find(x=>x.order?.recommendations);
 return `${highlights.length?`<div class="auto-indicators">${highlights.map(([id,glyph,k,x,tone])=>`<button type="button" data-jump="${id}" class="${tone||""}"><span>${icon(glyph)}</span><span><small>${k}</small><strong>${esc(x)}</strong></span>${icon("chevron-right")}</button>`).join("")}</div>`:""}
 <div class="auto-columns">
 <section class="auto-box">${sectionTitle("settings-2","Характеристики")}
 ${rows.some(r=>r[1])?facts(rows):'<p class="auto-sub">Заполните характеристики вручную или перенесите их из отчёта.</p>'}
 ${report?'<small class="auto-sub">Пустые поля дополнены данными AvtoVinCod для просмотра.</small>':""}
 ${available?`<button class="auto-link" type="button" data-details>Открыть отчёт · ${available} ${icon("arrow-right")}</button>`:""}
 </section>
 <section class="auto-box">${sectionTitle("gauge","Пробег по техосмотрам")}
 ${last?`<strong class="auto-reading">${num(last[1])} км</strong><small>Последняя отметка · ${esc(date(last[0]))}</small>${graph(series,"км")}<button type="button" class="auto-link" data-jump="mileage">Все отметки · ${records.length} ${icon("arrow-right")}</button>`:`<p class="auto-sub">В отчёте нет показаний одометра с датой осмотра.</p>${carMileage?`<strong class="auto-reading">${carMileage}</strong><small>В карточке сервиса</small>`:""}`}
 </section>
 </div>
 ${recent?`<section class="auto-box">${sectionTitle("clipboard-check","Рекомендации мастера")}<p>${esc(recent.order.recommendations)}</p><small>${esc([recent.order.priority,date(recent.order.dueDate),recent.order.dueMileage&&num(recent.order.dueMileage)+" км"].filter(Boolean).join(" · "))}</small></section>`:""}
 ${car.memo?`<section class="auto-box">${sectionTitle("notebook-pen","Заметки мастера")}<p>${esc(car.memo)}</p></section>`:""}`;
}
export function historyView(history){
 return `<section class="auto-box history">${sectionTitle("wrench","История обслуживания")}
 ${history.map(h=>{
  const order=h.work_order&&JSON.parse(h.work_order);
  return `<div class="auto-event"><small>${esc(date(h.slot))} · ${esc(h.slot.slice(11,16))} · №${h.id} · ${esc(h.status)}</small>
  <strong>${esc(h.service)}</strong><p>${esc(h.name)} · ${esc(h.phone)}</p>${esc(h.note)}
  ${order?`<p>${billable(order.lines).map(l=>esc(l.title)).join(", ")}</p><b>${totalCost(order.lines)}</b> ${order.mileage?num(order.mileage)+" км":""}
  ${order.recommendations?`<p>${esc(order.recommendations)}</p><small>${esc([order.priority,date(order.dueDate),order.dueMileage&&num(order.dueMileage)+" км"].filter(Boolean).join(" · "))}</small>`:""}`:""}
  </div>`;
 }).join("")||'<p class="auto-sub">Визитов в сервис ещё не было.</p>'}</section>`;
}
