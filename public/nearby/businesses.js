let businessKind='';
/* Public business map. Business text is inserted with textContent, never HTML. */
const businessMarkers = new Map();
let businessSearch = '', selectedBusiness = '', businessRequest = 0;
let businessLoading = true, businessError = false, sheetCollapsed = false, restoredMapView = null, devicePosition = null;
const mapViewKey='wayyaam:business-map-view:v1';
function businessLogo(row, className = '') {
 const box=document.createElement('span');box.className='business-logo '+className;box.textContent=row.name.trim().charAt(0).toUpperCase()||'W';
 const value=typeof row.logo_url==='string'?row.logo_url:'';
 if (/^https:\/\//i.test(value)||/^\/(?!\/)/.test(value)||/^data:image\/(png|jpeg|webp);base64,/i.test(value)) {
  const img=document.createElement('img');img.alt='';img.src=value;img.loading='lazy';img.referrerPolicy='no-referrer';img.onerror=()=>img.remove();box.append(img);
 }
 return box;
}
function businessOpenLink(row) {
 return '/?orders=main#/'+encodeURIComponent(row.slug); }
function sharedBusinessLink(row) {
 const url=new URL('/nearby/index.html',location.origin);url.searchParams.set('business',row.slug);url.searchParams.set('lat',row.lat);url.searchParams.set('lng',row.lng);return url.href;
}
function validMapPoint(value) {
 return value && Number.isFinite(value.lat) && Math.abs(value.lat)<=90 && Number.isFinite(value.lng) && Math.abs(value.lng)<=180;
}
function rememberBusinessMapView() {
 if(!el('sort')||!el('radius'))return;
 try{const c=map.getCenter();sessionStorage.setItem(mapViewKey,JSON.stringify({search:businessSearch,selected:selectedBusiness,sort:el('sort').value,radius:el('radius').value,center:{lat:c.lat,lng:c.lng},zoom:map.getZoom(),origin:origin?{lat:origin.lat,lng:origin.lng,source:origin.source||'manual'}:null,devicePosition,collapsed:sheetCollapsed}));}catch{/* Storage can be unavailable in private browsing. */}
}
function restoreBusinessMapView() {
 if(location.search)return;
 try{
  const value=JSON.parse(sessionStorage.getItem(mapViewKey)||'null');if(!value||typeof value!=='object')return;
  businessSearch=typeof value.search==='string'?value.search.slice(0,200):'';
  selectedBusiness=typeof value.selected==='string'?value.selected.slice(0,200):'';
  if(['near','price','rating'].includes(value.sort))el('sort').value=value.sort;
  if(['0','1','3','10','30'].includes(value.radius))el('radius').value=value.radius;
  if(validMapPoint(value.devicePosition)&&Number.isFinite(value.devicePosition.accuracyM)&&value.devicePosition.accuracyM>=0&&Number.isFinite(value.devicePosition.timestamp))devicePosition=value.devicePosition;
  if(validMapPoint(value.origin))origin={...value.origin,source:value.origin.source==='gps'&&devicePosition?'gps':'manual',name:'Точка поиска',role:'client'};
  if(validMapPoint(value.center)&&Number.isInteger(value.zoom)&&value.zoom>=1&&value.zoom<=19)restoredMapView={center:value.center,zoom:value.zoom};
  sheetCollapsed=value.collapsed===true;document.body.classList.toggle('is-sheet-collapsed',sheetCollapsed);
 }catch{/* Ignore invalid or inaccessible local view state. */}
}
function mapIcon(name) {
 const paths={back:['m12 19-7-7 7-7','M5 12h14'],filter:['M4 7h9m4 0h3M4 17h3m4 0h9','M13 4v6M7 14v6'],locate:['M12 2v3m0 14v3M2 12h3m14 0h3','M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0','M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0'],plus:['M12 5v14M5 12h14'],minus:['M5 12h14'],search:['M21 21l-5-5','M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0'],close:['m6 6 12 12M6 18 18 6']};
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 for(const [key,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'2','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(key,value);
 for(const d of paths[name]||[]){const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',d);svg.append(path);}return svg;
}
function mapAction(parent,label,icon,handle) {
 const control=document.createElement('button');control.type='button';control.className='map-icon-button';control.setAttribute('aria-label',label);control.title=label;control.append(mapIcon(icon));control.onclick=handle;parent.append(control);return control;
}
async function copyMapLink(value) {
 try { await navigator.clipboard.writeText(value);el('status').textContent='Ссылка скопирована.'; }
 catch { el('status').replaceChildren();text('span','Скопируйте ссылку: ',el('status'));const field=text('input','',el('status'));field.value=value;field.readOnly=true;field.select(); }
}
function updateSelectedMarkers() {
 for(const [slug,marker] of businessMarkers)marker.getElement()?.classList.toggle('is-selected',slug===selectedBusiness);
}
function setSheetCollapsed(value) {
 sheetCollapsed=value;document.body.classList.toggle('is-sheet-collapsed',value);
 const handle=el('business-sheet-handle');
 if(handle){handle.setAttribute('aria-expanded',String(!value));handle.setAttribute('aria-label',value?'Развернуть карточку':'Свернуть карточку');}
 requestAnimationFrame(()=>map.invalidateSize({pan:false}));
}
function renderBusinessSheet(row) {
 const sheet=el('business-sheet');sheet.replaceChildren();
 if(!row){
  sheetCollapsed=false;document.body.classList.remove('is-sheet-collapsed');sheet.classList.add('is-empty');
  const message=businessLoading?'Загружаем заведения…':businessError?'Не удалось загрузить заведения.':businessSearch?'По этому запросу заведений нет.':'В выбранном радиусе заведений пока нет.';
  text('strong',message,sheet);
  if(businessError){const retry=text('button','Повторить',sheet);retry.type='button';retry.onclick=loadBusinesses;}
  else if(!businessLoading&&(businessSearch||Number(el('radius').value))){const reset=text('button','Сбросить поиск и фильтры',sheet);reset.type='button';reset.onclick=()=>{businessSearch='';el('public-business-search').value='';el('radius').value='0';renderBusinesses();fitBusinessMarkers();};}
  requestAnimationFrame(()=>map.invalidateSize({pan:false}));return;
 }
 sheet.classList.remove('is-empty');
 const handle=document.createElement('button');handle.type='button';handle.id='business-sheet-handle';handle.className='business-sheet__handle';handle.setAttribute('aria-label',sheetCollapsed?'Развернуть карточку':'Свернуть карточку');handle.setAttribute('aria-expanded',String(!sheetCollapsed));
 const grip=document.createElement('span');grip.setAttribute('aria-hidden','true');handle.append(grip);sheet.append(handle);
 let startY=null,dragged=false;
 handle.onpointerdown=e=>{startY=e.clientY;dragged=false;handle.setPointerCapture(e.pointerId);};
 handle.onpointerup=e=>{if(startY!==null&&Math.abs(e.clientY-startY)>24){dragged=true;setSheetCollapsed(e.clientY>startY);}startY=null;};
 handle.onpointercancel=()=>{startY=null;};
 handle.onclick=()=>{if(!dragged)setSheetCollapsed(!sheetCollapsed);dragged=false;};
 const heading=document.createElement('div');heading.className='business-sheet__heading';heading.append(businessLogo(row));
 const identity=document.createElement('div');text('h2',row.name,identity);if(row.testMode)text('small','Тестовый',identity);if(row.address)text('p',row.address,identity);heading.append(identity);sheet.append(heading);
 if(row.description)text('p',row.description,sheet).className='business-sheet__description';
 const open=text('a','Открыть заведение',sheet);open.href=businessOpenLink(row);open.className='business-sheet__open';open.addEventListener('click',rememberBusinessMapView);
 requestAnimationFrame(()=>map.invalidateSize({pan:false}));
}
function focusBusiness(row,pan=true) {
 selectedBusiness=row.slug;setSheetCollapsed(false);renderBusinessSheet(row);updateSelectedMarkers();
 map.invalidateSize({pan:false});if(pan){map.setView([row.lat,row.lng],Math.max(map.getZoom(),15));map.panBy([28,30],{animate:false});}
}
function fitBusinessMarkers() {
 const points=[...businessMarkers.values()].map(marker=>marker.getLatLng());
 if(points.length){map.invalidateSize({pan:false});map.fitBounds(points,{paddingTopLeft:[32,86],paddingBottomRight:[Math.min(158,map.getSize().x/2),28],maxZoom:15});}
}
function renderBusinesses() {
 pins.clearLayers();businessMarkers.clear();
 const matches=businesses.filter(row=>(!businessKind || row.type===businessKind) && `${row.name} ${row.address} ${row.subtype||''}`.toLowerCase().includes(businessSearch.toLowerCase()));
 const rows=wayGeo.ranked(origin,matches,el('sort').value,Number(el('radius').value));
 if(devicePosition){
  const stale=Date.now()-devicePosition.timestamp>60000;
  const note=(stale?'Последняя геолокация':'Положение по данным браузера')+' · погрешность '+wayMapLocation.accuracyText(devicePosition.accuracyM);
  L.circle([devicePosition.lat,devicePosition.lng],{radius:Math.max(1,devicePosition.accuracyM),color:'#238bff',weight:1,fillColor:'#238bff',fillOpacity:stale?.05:.10,interactive:false}).addTo(pins);
  L.circleMarker([devicePosition.lat,devicePosition.lng],{radius:7,color:'#fff',weight:3,fillColor:'#238bff',fillOpacity:stale?.55:1}).bindTooltip(note).addTo(pins);
 }
 if(origin&&origin.source!=='gps')L.marker([origin.lat,origin.lng],{title:'Точка поиска выбрана вручную',icon:L.divIcon({className:'map-search-origin',html:mapIcon('locate'),iconSize:[30,30],iconAnchor:[15,15]})}).bindTooltip('Точка поиска выбрана вручную').addTo(pins);
 for(const row of rows){
  const label=document.createElement('div');label.className='business-marker-label';label.append(businessLogo(row));const caption=text('span',row.name,label);
  if(row.testMode){const badge=text('small','Тестовый',caption);badge.className='business-test-label';}
  const marker=L.marker([row.lat,row.lng],{title:row.name,alt:row.name,icon:L.divIcon({className:'business-map-pin',html:label,iconSize:[150,44],iconAnchor:[22,22]})}).addTo(pins);
  marker.on('click',()=>{
    if(row.testMode){selectedBusiness=row.slug;rememberBusinessMapView();location.assign(businessOpenLink(row));}
    else focusBusiness(row);
  });businessMarkers.set(row.slug,marker);
 }
 const selected=rows.find(row=>row.slug===selectedBusiness)||rows[0];selectedBusiness=selected?.slug||'';renderBusinessSheet(selected);updateSelectedMarkers();
}
async function loadBusinesses() {
 const id=++businessRequest;businessLoading=true;businessError=false;renderBusinesses();
 const abort=new AbortController();const timeout=setTimeout(()=>abort.abort(),15000);
 try {
  const response=await fetch('/api/rest/v1/rpc/nearby_businesses',{method:'POST',headers:{apikey:window.WAY_PUBLIC_KEY,'Content-Type':'application/json'},body:'{}',signal:abort.signal});
  if(!response.ok)throw Error();const rows=await response.json();if(id!==businessRequest)return;if(!Array.isArray(rows))throw Error();
  businesses=rows.filter(r=>typeof r.slug==='string'&&typeof r.name==='string'&&Number.isFinite(r.lat)&&Math.abs(r.lat)<=90&&Number.isFinite(r.lng)&&Math.abs(r.lng)<=180).map(r=>({...r,address:typeof r.address==='string'?r.address:'',description:typeof r.description==='string'?r.description.slice(0,280):'',price:r.price===null?null:Number(r.price),rating:r.rating===null?null:Number(r.rating),reviews:Number(r.reviews)||0}));
  if(businesses.length){
   const query=new URLSearchParams({select:'slug,business_type',slug:'in.('+businesses.map(r=>r.slug).join(',')+')'});
   try {
    const result=await fetch('/api/rest/v1/catalogs?'+query,{headers:{apikey:window.WAY_PUBLIC_KEY},signal:abort.signal});
    if(result.ok){
     const types=new Map((await result.json()).map(r=>[r.slug,r.business_type]));
     for(const row of businesses){
      const type=types.get(row.slug);
      row.type=type==='pharmacy'?'pharmacy':['grocery','shop','store','retail','supermarket'].includes(type)?'grocery':['restaurant','cafe','coffee_shop','confectionery','bakery','fast_food'].includes(type)?'restaurant':type;
     }
    }
   } catch {}
  }
  try {
   const catalogResponse=await fetch('/nearby/demo/places.json',{signal:abort.signal});
   if(catalogResponse.ok){
    const places=await catalogResponse.json();
    if(id!==businessRequest)return;
    const demos=places.map(place=>({...place,testMode:true,logo_url:place.logo,description:place.subtype,price:null,rating:null,reviews:0}));
    businesses.push(...demos);
   }
  } catch { /* Live businesses remain available when the demo directory is offline. */ }
  if(id!==businessRequest)return;
  businessLoading=false;
  const requested=new URLSearchParams(location.search).get('business'),found=businesses.find(b=>b.slug===requested);
  if(found)selectedBusiness=found.slug;renderBusinesses();
  if(found)focusBusiness(found);else if(restoredMapView){map.invalidateSize({pan:false});map.setView([restoredMapView.center.lat,restoredMapView.center.lng],restoredMapView.zoom,{animate:false});}else if(!origin){const initial=businesses.find(row=>row.slug===selectedBusiness);if(initial)focusBusiness(initial);else fitBusinessMarkers();}
  el('status').textContent=requested&&!found?'Заведение пока недоступно на карте.':'';
 }catch{if(id!==businessRequest)return;businessLoading=false;businessError=true;renderBusinesses();}finally{clearTimeout(timeout);}
}
function setupBusinessMap() {
 document.body.classList.add('business-map','business-map--sheet');map.zoomControl.remove();map.attributionControl.setPrefix(false);map.attributionControl.setPosition('bottomleft');
 const header=document.querySelector('body>header');header.replaceChildren();
 const back=document.createElement('a');back.className='map-back-button';back.href='/?orders=main#/';back.setAttribute('aria-label','Назад');back.append(mapIcon('back'));header.append(back);text('h1','На карте',header);const spacer=document.createElement('span');spacer.className='map-header-spacer';spacer.setAttribute('aria-hidden','true');header.append(spacer);document.title='На карте · WayYaam';
 const main=document.querySelector('body>main'),stage=main.querySelector('section'),aside=main.querySelector('aside');stage.className='map-stage';
 const dialog=document.createElement('dialog');dialog.id='map-filters';dialog.className='map-filters';dialog.setAttribute('aria-label','Фильтры карты');
 const dialogHeader=document.createElement('header');text('h2','Фильтры',dialogHeader);mapAction(dialogHeader,'Закрыть фильтры','close',()=>dialog.close());dialog.append(dialogHeader);
 for(const label of [...aside.querySelectorAll(':scope>label')])dialog.append(label);
 const radius=dialog.querySelector('#radius');radius.closest('label').replaceChildren(document.createTextNode('Радиус, км'),radius);
 for(const select of dialog.querySelectorAll('select')){
  const label=select.closest('label');const group=document.createElement('fieldset');group.className='map-filter-options';const legend=text('legend',select.id==='radius'?'Расстояние':'Сначала показать',group);
  for(const option of select.options){const choice=document.createElement('label');const input=document.createElement('input');input.type='radio';input.name='map-choice-'+select.id;input.value=option.value;input.checked=option.selected;input.onchange=()=>{select.value=input.value;select.dispatchEvent(new Event('change',{bubbles:true}));};choice.append(input);text('span',option.textContent+(select.id==='radius'&&option.value&&option.textContent!=='Любой'?' км':''),choice);group.append(choice);}
  label.hidden=true;label.after(group);
 }
 const kinds=document.createElement('fieldset');kinds.className='map-filter-options';text('legend','Тип заведения',kinds);
 for(const [value,title] of [['','Все'],['restaurant','Общепит'],['grocery','Магазины'],['pharmacy','Аптеки']]){
  const label=document.createElement('label'),input=document.createElement('input');
  input.type='radio';input.name='business-kind';input.value=value;input.checked=value===businessKind;
  input.onchange=()=>{businessKind=value;renderBusinesses();fitBusinessMarkers();};
  label.append(input);text('span',title,label);kinds.append(label);
 }
 dialog.querySelector('.map-filter-options').before(kinds);
 text('p','Расстояние от выбранной точки на карте',dialog).className='map-filters__hint';
 const sharePoint=text('button','Скопировать ссылку на точку',dialog);sharePoint.type='button';sharePoint.className='map-filters__share';sharePoint.disabled=!origin;sharePoint.onclick=()=>{if(origin){const u=new URL('/nearby/index.html',location.origin);u.searchParams.set('lat',origin.lat.toFixed(7));u.searchParams.set('lng',origin.lng.toFixed(7));void copyMapLink(u.href);dialog.close();}};
 const shareBusiness=text('button','Скопировать ссылку на заведение',dialog);shareBusiness.type='button';shareBusiness.className='map-filters__share';shareBusiness.onclick=()=>{const row=businesses.find(b=>b.slug===selectedBusiness);if(row){void copyMapLink(sharedBusinessLink(row));dialog.close();}};
 const links=document.createElement('details');links.className='map-filter-links';text('summary','Поделиться',links);links.append(sharePoint,shareBusiness);dialog.append(links);
 const apply=text('button','Готово',dialog);apply.type='button';apply.className='map-filters__apply';apply.onclick=()=>{dialog.close();renderBusinesses();};
 dialog.onclick=e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}};
 aside.remove();document.body.append(dialog);
 const sheet=document.createElement('section');sheet.id='business-sheet';sheet.className='business-sheet';sheet.setAttribute('aria-label','Выбранное заведение');sheet.setAttribute('aria-live','polite');main.append(sheet);
 const toolbar=el('tools');toolbar.replaceChildren();toolbar.className='map-search-toolbar';
 const searchWrap=document.createElement('label');searchWrap.className='map-search-field';searchWrap.append(mapIcon('search'));
 restoreBusinessMapView();sharePoint.disabled=!origin;
 const search=document.createElement('input');search.id='public-business-search';search.type='search';search.placeholder='Название или адрес';search.setAttribute('aria-label','Найти заведение');search.value=businessSearch;search.oninput=()=>{businessSearch=search.value;renderBusinesses();fitBusinessMarkers();};searchWrap.append(search);toolbar.append(searchWrap);
 mapAction(toolbar,'Фильтры','filter',()=>{shareBusiness.disabled=!selectedBusiness;dialog.showModal();});
 const controls=document.createElement('div');controls.className='map-floating-controls';stage.append(controls);
 let acquisition=null,geoGeneration=0;
 const stopLocation=()=>{geoGeneration++;acquisition?.cancel();acquisition=null;gps.disabled=false;gps.removeAttribute('aria-busy');gps.classList.remove('is-locating');};
 const manualPoint=p=>{stopLocation();origin={lat:p.lat,lng:p.lng,source:'manual',name:'Точка поиска',role:'client'};sharePoint.disabled=false;el('status').textContent='Точка поиска выбрана вручную.';renderBusinesses();};
 const showAccuracy=(fix,pending=false)=>{
  el('status').replaceChildren();text('span',(pending?'Уточняем положение. ':'')+'Погрешность браузера: '+wayMapLocation.accuracyText(fix.accuracyM)+'.',el('status'));
  const adjust=text('button','Уточнить на карте',el('status'));adjust.type='button';adjust.onclick=()=>{stopLocation();el('status').textContent='Нажмите на карте на своё положение. Фиолетовая метка станет точкой поиска.';};
 };
 const gps=mapAction(controls,'Моё местоположение','locate',async()=>{
  stopLocation();const generation=++geoGeneration;gps.disabled=true;gps.setAttribute('aria-busy','true');gps.classList.add('is-locating');el('status').textContent='Определяем положение и уточняем точность…';
  acquisition=wayMapLocation.acquire(navigator.geolocation,{onUpdate:fix=>{
   if(generation!==geoGeneration)return;
   devicePosition=fix;origin={...fix,source:'gps',name:'Точка поиска',role:'client'};sharePoint.disabled=false;renderBusinesses();
   if(fix.accuracyM>1000)map.fitBounds(L.circle([fix.lat,fix.lng],{radius:fix.accuracyM}).getBounds(),{maxZoom:14,padding:[30,70]});
   else map.setView([fix.lat,fix.lng],16);
   showAccuracy(fix,true);
  }});
  const result=await acquisition.promise;if(generation!==geoGeneration)return;
  acquisition=null;gps.disabled=false;gps.removeAttribute('aria-busy');gps.classList.remove('is-locating');
  if(result.point)showAccuracy(result.point);
  else{
   el('status').replaceChildren();text('span',result.error?.code===1?'Доступ к геолокации закрыт. Можно выбрать точку вручную.':'Не удалось определить положение. Можно выбрать точку вручную.',el('status'));
   const adjust=text('button','Выбрать на карте',el('status'));adjust.type='button';adjust.onclick=()=>{el('status').textContent='Нажмите на карте, чтобы указать точку поиска.';};
  }
 });
 mapAction(controls,'Приблизить карту','plus',()=>map.zoomIn());mapAction(controls,'Отдалить карту','minus',()=>map.zoomOut());
 map.on('click',e=>manualPoint(e.latlng));
 const p=new URLSearchParams(location.search),lat=p.get('lat'),lng=p.get('lng');
 if(!p.has('business')&&lat!==null&&lng!==null&&lat!==''&&lng!==''&&Number.isFinite(Number(lat))&&Math.abs(Number(lat))<=90&&Number.isFinite(Number(lng))&&Math.abs(Number(lng))<=180){manualPoint({lat:Number(lat),lng:Number(lng)});map.setView([Number(lat),Number(lng)],14);}
 window.addEventListener('pagehide',rememberBusinessMapView);window.addEventListener('pagehide',stopLocation);
 map.invalidateSize({pan:false});void loadBusinesses();
}
