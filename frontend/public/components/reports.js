import { showReport, statuses } from "./report-details.js";
import { api, esc, icon, paint } from "./core.js";

export function providerSettings(root, settings) {
  const form = document.createElement("form");
  root.prepend(form);
  form.className = "panel-box";
  const render = () => {
    form.innerHTML = `<h3>Внешняя история · AvtoVinCod</h3>
      <small>${settings.connected ? "Подключено" : "Отключено"}. Укажите API-токен с доступом к сводным отчётам. Проверка ключа не заказывает отчёт. Стоимость запрашивается перед каждой покупкой.</small>
      <label>API-токен<input type="password" autocomplete="off" name="token" maxlength="1000" required></label>
      <div class="actions"><button>Проверить и сохранить</button>${settings.connected ? '<button value="disconnect" class="secondary" formnovalidate>Отключить ключ админки</button>' : ""}</div><output></output>`;
  };
  render();
  form.onsubmit = async (e) => {
    e.preventDefault();
    const disconnect = e.submitter?.value === "disconnect";
    const body = disconnect
      ? { disconnect: true }
      : { token: form.elements.token.value };
    form.querySelectorAll("button").forEach((b) => (b.disabled = true));
    try {
      const response = await api("workshop/provider", body);
      settings.connected = response.connected;
      render();
      form.querySelector("output").textContent = disconnect
        ? "Ключ удалён из админки."
        : "Подключение проверено.";
    } catch (err) {
      form.querySelector("output").textContent =
        err.status === 422
          ? "Проверьте ключ и доступ к API отчётов."
          : err.message;
    } finally {
      form.querySelectorAll("button").forEach((b) => (b.disabled = false));
    }
  };
}
import {overview,vehicleHeading,historyView,photoLink,bindPhotos,engine,date} from "./vehicle-overview.js";
const specs=["model","year","plate","vin","engine","drive","gearbox","body","color"];
export function vehicleCard(root,{vehicle:car,history,plateApi,report,identifier},visit){
 const form=root.querySelector("form.vehicle");
 const header=root.querySelector(".auto-head"),nav=root.querySelector(".auto-nav"),bar=root.querySelector(".external"),overviewEl=root.querySelector(".auto-overview"),details=root.querySelector(".report-data");
 const $=sel=>root.querySelector(sel);
 root.querySelector(".auto-history").innerHTML=historyView(history);
 let active=car.id||report?"overview":"report",quote=null,busy=false,raw=null,choose,category,loading=false,problem="";
 const call=(mode,extra={})=>api("workshop/report",{identifier,mode,...extra});
 const label=()=>report?.status==="running"?"Собирается":statuses[report?.status]||"";
 function show(activePane,jump,scroll=true){
   active=activePane;
   if(jump)category=jump;
   root.querySelectorAll("[data-panel]").forEach(p=>p.hidden=p.dataset.panel!==active);
   root.querySelectorAll("[data-pane]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.pane===active)));
   bar.hidden=active==="history"||active==="edit"&&!!report;
   if(active==="report"){
     if(!report)toolbar();
     if(raw&&!choose)choose=showReport(details,raw,category);
     else if(choose&&jump)choose(jump);
   }
   if(scroll&&root.getBoundingClientRect().top<0)root.scrollIntoView({block:"start"});
 }
 function bindTabs(el){
  el.querySelectorAll("[data-pane]").forEach(b=>b.onclick=()=>show(b.dataset.pane));
  el.querySelectorAll("[data-jump]").forEach(b=>b.onclick=()=>show("report",b.dataset.jump));
 }
 function preview(){
   const b=Object.fromEntries((raw?JSON.parse(raw).blocks:[]).map(b=>[b.code,b]));
   const image=b.nomerogram?.data?.photos?.map(p=>photoLink(p?.url||p)).find(Boolean);
   header.innerHTML=vehicleHeading(car,report?.vehicle||{},visit,image);
   bindTabs(header);bindPhotos(header);
   const vin=header.querySelector("[data-vin]");
   if(vin)vin.onclick=async()=>{
     try{await navigator.clipboard.writeText(vin.dataset.vin);vin.querySelector("b").textContent="Скопировано";setTimeout(()=>vin.querySelector("b").textContent=vin.dataset.vin,1400)}
     catch{window.getSelection().selectAllChildren(vin.querySelector("b"))}
   };
   overviewEl.innerHTML=overview(car,report,b,history);
   bindTabs(overviewEl);
   if($("[data-details]"))$("[data-details]").onclick=()=>show("report");
   paint();
 }
 async function load(){
   if(loading||!report?.completeData)return;
   loading=true;problem="";
   details.innerHTML='<p class="auto-box" role="status">Загружаем сохранённый отчёт…</p>';
   try{
     const result=await call("details",{report:report.id});
     if(!root.isConnected||!details.isConnected)return;
     raw=result.raw;
     preview();
     const count=JSON.parse(raw).blocks.length;
     nav.querySelector('[data-pane="report"] span')?.remove();
     nav.querySelector('[data-pane="report"]').insertAdjacentHTML("beforeend",`<span>${count}</span>`);
     if(active==="report")choose=showReport(details,raw,category);
   }catch(err){
     details.innerHTML='<div class="auto-box"><p>Не удалось открыть отчёт.</p><button type="button" class="auto-link">Повторить</button></div>';
     details.querySelector("button").onclick=load;
   }finally{loading=false;toolbar()}
 }
 function toolbar(){
   const archive=report?.archive||[],running=report?.status==="running",created=report?.created||archive.find(r=>r.id===report?.id)?.created_at;
   const variants=report?.variants||[];
   bar.innerHTML=`<div class="auto-tools">
   <div class="auto-provider">${icon("file-text")}<div><b>${report?"Сохранённый отчёт":"История автомобиля"}${created?" · "+esc(date(created)):""}</b>
   <small>${report?esc(label()):"Сохранённых отчётов пока нет"}</small></div></div>
   ${archive.length>1?`<select data-archive aria-label="Сохранённые отчёты">${archive.map(r=>`<option value="${Number(r.id)}" ${r.id===report.id?"selected":""}>${esc(date(r.created_at))} ${esc(r.created_at.slice(11,16))} · №${Number(r.id)}</option>`).join("")}</select>`:""}
   ${report?`<button class="auto-soft" type="button" data-copy>${icon("import")} Заполнить из отчёта</button>`:""}
   ${!plateApi?"<small>Новые проверки отключены. Сохранённые отчёты доступны.</small>":running?`<button type="button" data-report>${icon("refresh-cw")} Обновить статус</button>`:!quote?`<button type="button" data-report>${icon("file-search")} Заказать отчёт</button>`:""}
   </div>
   ${variants.length>1?`<label class="auto-select">Выберите комплектацию для заполнения<select data-variant><option value="">Только общие характеристики</option>${variants.map((v,i)=>`<option value="${i}">${esc([v.title||v.model,v.gearbox,v.drive,v.engine,v.matched&&"Совпадает с регистрацией"].filter(Boolean).join(" · "))}</option>`).join("")}</select></label>`:""}
   ${plateApi&&!running&&quote?`<div class="report-confirm" role="group" aria-label="Подтверждение заказа отчёта"><div><b>${quote.fits?"Получить новый отчёт по этому автомобилю?":"Заказать отчёт сейчас нельзя"}</b><small>${quote.fits?"Запросим все доступные проверки. Сохранённые отчёты останутся в истории.":"Обратитесь к администратору сервиса."}</small></div><div class="report-confirm-actions">${quote.fits?'<button type="button" data-report>Подтвердить</button>':""}<button type="button" class="auto-plain" data-cancel-report>Отмена</button></div></div>`:""}
   <output role="status"></output>`;
   const find=s=>bar.querySelector(s);
   if(find("[data-cancel-report]"))find("[data-cancel-report]").onclick=()=>{quote=null;problem="";toolbar();find("[data-report]")?.focus({preventScroll:true})};
   if(find("[data-copy]"))find("[data-copy]").onclick=()=>{
     const variant=find("[data-variant]")?.value;
     const v={...report.vehicle,...(variant?report.variants[Number(variant)]:{})};
     const normalize=x=>String(x).toUpperCase().replace(/[\s-]/g,"").replace(/[АВЕКМНОРСТУХ]/g,l=>"ABEKMHOPCTYX"["АВЕКМНОРСТУХ".indexOf(l)]);
     if(["vin","plate"].some(k=>v[k]&&form.elements[k].value&&normalize(v[k])!==normalize(form.elements[k].value))){
       find("output").textContent="VIN или номер в карточке не совпадает с отчётом. Проверьте автомобиль.";return;
     }
     v.engine=engine(v);
     let count=0;
     for(const k of specs){
       if(!form.elements[k].value&&v[k]){form.elements[k].value=v[k];count++}
     }
     form.querySelector("[data-fill-note]").textContent=count?"Поля заполнены из отчёта. Проверьте их и сохраните карточку.":"Нет новых значений для пустых полей.";
     show("edit");
   };
   if(find("[data-archive]"))find("[data-archive]").onchange=e=>{const id=Number(e.target.value);e.target.value=report.id;request("read",{report:id})};
   if(find("[data-report]"))find("[data-report]").onclick=()=>running?request("poll",{report:report.id}):quote?.fits?request("order",{ticket:quote.ticket}):request("quote",{scope:"all"});
   bar.querySelectorAll("button,select").forEach(b=>b.disabled=busy||loading);
   find("output").textContent=problem;
   paint();
 }
 async function request(mode,params){
  if(busy||loading)return;
  busy=true;problem="Загружаем…";toolbar();
  try{
   const res=await call(mode,params);
   problem="";
   if(mode==="quote")quote=res;
   else{
    report=res;quote=null;raw=null;choose=null;category=null;
    if(mode==="order")active="overview";
    mount();
   }
  }catch(err){
   if(mode==="order"&&[402,409,422].includes(err.status))quote=null;
   problem=({402:"Заказать отчёт сейчас нельзя. Обратитесь к администратору сервиса.",404:"Отчёт недоступен.",409:"Запрос уже создавался. Нажмите «Заказать отчёт», чтобы продолжить проверку.",422:"Проверьте VIN или госномер и повторите заказ.",503:"Источник временно недоступен. Повторите запрос позже."})[err.status]||err.message;
  }finally{
   busy=false;toolbar();
   if(mode==="quote"&&quote)bar.querySelector(quote.fits?"[data-report]":"[data-cancel-report]")?.focus({preventScroll:true});
  }
 }
 function mount(){
   const n=Object.keys(report?.sections||{}).length;
   nav.innerHTML=[["overview","Обзор"],["report","Отчёт",n],["history","Визиты",history.length],["edit","Данные"]].map(([key,name,count])=>`<button type="button" data-pane="${key}">${name}${count?`<span>${count}</span>`:""}</button>`).join("");
   bindTabs(nav);preview();
   details.innerHTML=report?'<p class="auto-box">В архиве доступна только сводка.</p>':"";
   show(active,null,false);toolbar();load();
 }
 mount();
}
