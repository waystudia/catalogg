/* Public business map. DOM is built with textContent, never business-supplied HTML. */
const businessMarkers = new Map();
let businessSearch = '', selectedBusiness = '', businessRequest = 0, businessLoading = true;
function businessLogo(row, className = '') {
 const box=document.createElement('span');box.className='business-logo '+className;box.textContent=row.name.trim().charAt(0).toUpperCase()||'W';
 const value=typeof row.logo_url==='string'?row.logo_url:'';
 if (/^https:\/\//i.test(value)||/^\/(?!\/)/.test(value)||/^data:image\/(png|jpeg|webp);base64,/i.test(value)) {
  const img=document.createElement('img');img.alt='';img.src=value;img.loading='lazy';img.referrerPolicy='no-referrer';img.onerror=()=>img.remove();box.append(img);
 }
 return box;
}
function businessOpenLink(row) { return '/?orders=main#/'+encodeURIComponent(row.slug); }
function sharedBusinessLink(row) {
 const url=new URL('/nearby/index.html',location.origin);url.searchParams.set('business',row.slug);url.searchParams.set('lat',row.lat);url.searchParams.set('lng',row.lng);return url.href;
}
async function copyMapLink(value) {
 try { await navigator.clipboard.writeText(value);el('status').textContent='Ссылка на точку скопирована.'; }
 catch { el('status').replaceChildren();text('span','Скопируйте ссылку: ',el('status'));const field=text('input','',el('status'));field.value=value;field.readOnly=true;field.select(); }
}
function businessInfo(row) {
 const card=document.createElement('article');card.className='business-info';
 const heading=document.createElement('div');heading.className='business-info__heading';heading.append(businessLogo(row));text('strong',row.name,heading);card.append(heading);
 if(row.address)text('p',row.address,card).className='business-info__address';
 if(row.description)text('p',row.description,card).className='business-info__description';
 const summary=[row.price!==null?'от '+Number(row.price).toLocaleString('ru-RU')+' ₽':null,row.rating!==null?'★ '+Number(row.rating).toFixed(1)+' · '+row.reviews+' отзывов':null].filter(Boolean).join(' · ');
 if(summary)text('small',summary,card);
 const actions=document.createElement('div');actions.className='business-info__actions';card.append(actions);
 const open=text('a','Открыть',actions);open.href=businessOpenLink(row);open.className='business-info__open';
 const share=text('button','Ссылка',actions);share.setAttribute('aria-label','Скопировать ссылку');share.type='button';share.className='business-info__share';share.onclick=()=>copyMapLink(sharedBusinessLink(row));
 L.DomEvent.disableClickPropagation(card);return card;
}
function focusBusiness(row) {
 selectedBusiness=row.slug;
 const marker=businessMarkers.get(row.slug);if(!marker)return;
 map.setView([row.lat,row.lng],Math.max(map.getZoom(),15));marker.openPopup();
 for(const card of document.querySelectorAll('[data-business-slug]'))card.classList.toggle('is-selected',card.dataset.businessSlug===row.slug);
}
function renderBusinesses() {
 pins.clearLayers();businessMarkers.clear();el('results').replaceChildren();
 const matches=businesses.filter(row=>`${row.name} ${row.address}`.toLowerCase().includes(businessSearch.toLowerCase()));
 const rows=wayGeo.ranked(origin,matches,el('sort').value,Number(el('radius').value));
 if(origin)L.circleMarker([origin.lat,origin.lng],{radius:7,color:'#fff',weight:3,fillColor:'#5b3fff',fillOpacity:1}).bindTooltip('Точка поиска').addTo(pins);
 for(const row of rows){
  const marker=L.marker([row.lat,row.lng],{title:row.name,alt:row.name,icon:L.divIcon({className:'business-map-pin',html:businessLogo(row),iconSize:[44,44],iconAnchor:[22,44],popupAnchor:[0,-44]})}).addTo(pins);
  const popupWidth=Math.max(180,Math.min(248,map.getSize().x-64));
  marker.bindPopup(businessInfo(row),{maxWidth:popupWidth,minWidth:popupWidth,className:'business-map-popup',autoPanPaddingTopLeft:[16,16],autoPanPaddingBottomRight:[16,16]});
  marker.on('click',()=>{selectedBusiness=row.slug;for(const card of document.querySelectorAll('[data-business-slug]'))card.classList.toggle('is-selected',card.dataset.businessSlug===row.slug);});
  businessMarkers.set(row.slug,marker);
  const card=document.createElement('article');card.className='business-result';card.dataset.businessSlug=row.slug;card.classList.toggle('is-selected',selectedBusiness===row.slug);
  const select=document.createElement('button');select.type='button';select.className='business-result__select';select.setAttribute('aria-label','Показать на карте: '+row.name);select.append(businessLogo(row));
  const info=document.createElement('span');text('strong',row.name,info);if(row.address)text('small',row.address,info);
  const meta=[row.distance!==null?row.distance.toFixed(1)+' км':null,row.price!==null?'от '+Number(row.price).toLocaleString('ru-RU')+' ₽':null,row.rating!==null?'★ '+Number(row.rating).toFixed(1):null].filter(Boolean);
  if(meta.length)text('small',meta.join(' · '),info);select.append(info);select.onclick=()=>{focusBusiness(row);el('map').scrollIntoView({block:'nearest',behavior:'smooth'});};card.append(select);
  const link=text('a','Открыть',card);link.href=businessOpenLink(row);link.className='business-result__open';el('results').append(card);
 }
 if(!rows.length)text('p',businessLoading?'Загружаем заведения…':businessSearch?'По этому запросу заведений нет. Измените название или радиус.':'Заведений в выбранном радиусе пока нет.',el('results'));
}
async function loadBusinesses() {
 const id=++businessRequest;businessLoading=true;el('status').textContent='Загружаем заведения…';const abort=new AbortController();const timeout=setTimeout(()=>abort.abort(),15000);
 try {
  const response=await fetch('/api/rest/v1/rpc/nearby_businesses',{method:'POST',headers:{apikey:window.WAY_PUBLIC_KEY,'Content-Type':'application/json'},body:'{}',signal:abort.signal});
  if(!response.ok)throw Error();const rows=await response.json();if(id!==businessRequest)return;
  if(!Array.isArray(rows))throw Error();
  businesses=rows.filter(r=>typeof r.slug==='string'&&typeof r.name==='string'&&Number.isFinite(r.lat)&&Math.abs(r.lat)<=90&&Number.isFinite(r.lng)&&Math.abs(r.lng)<=180).map(r=>({...r,address:typeof r.address==='string'?r.address:'',description:typeof r.description==='string'?r.description.slice(0,280):'',price:r.price===null?null:Number(r.price),rating:r.rating===null?null:Number(r.rating),reviews:Number(r.reviews)||0}));
  businessLoading=false;renderBusinesses();
  const params=new URLSearchParams(location.search),requested=params.get('business'),found=businesses.find(b=>b.slug===requested);
  if(found)focusBusiness(found);else if(!origin&&businesses.length)map.fitBounds(businesses.map(p=>[p.lat,p.lng]),{padding:[40,45],maxZoom:14});
  el('status').textContent=requested&&!found?'Заведение пока недоступно на карте.':businesses.length?'Нажмите на логотип, чтобы открыть карточку заведения.':'Точек пока нет. Они появятся после добавления заведений.';
 }catch{if(id!==businessRequest)return;businessLoading=false;el('status').replaceChildren();text('span','Не удалось загрузить заведения. ',el('status'));const retry=text('button','Повторить',el('status'));retry.type='button';retry.onclick=loadBusinesses;}finally{clearTimeout(timeout);}
}
function setupBusinessMap() {
 document.body.classList.add('business-map');map.zoomControl.setPosition('bottomleft');
 el('heading').textContent='Заведения на карте';document.title='Заведения на карте · WayYaam';
 const search=document.createElement('input');search.id='public-business-search';search.type='search';search.placeholder='Название или адрес';search.setAttribute('aria-label','Найти заведение');search.oninput=()=>{businessSearch=search.value;renderBusinesses();};el('tools').append(search);
 const locate=p=>{origin={lat:p.lat,lng:p.lng,name:'Точка поиска',role:'client'};map.setView([p.lat,p.lng],14);el('status').textContent='Расстояния по прямой от выбранной точки.';share.disabled=false;renderBusinesses();};
 const gps=button('Моё местоположение',()=>{if(!navigator.geolocation){el('status').textContent='Геолокация недоступна. Выберите точку на карте.';return;}gps.disabled=true;navigator.geolocation.getCurrentPosition(p=>{gps.disabled=false;locate({lat:p.coords.latitude,lng:p.coords.longitude});},()=>{gps.disabled=false;el('status').textContent='Не удалось определить местоположение. Выберите точку на карте.';},{timeout:12000,maximumAge:30000,enableHighAccuracy:true});});
 const share=button('Ссылка на точку',()=>{if(!origin)return;const u=new URL('/nearby/index.html',location.origin);u.searchParams.set('lat',origin.lat.toFixed(7));u.searchParams.set('lng',origin.lng.toFixed(7));copyMapLink(u.href);});share.disabled=true;
 map.on('click',e=>locate(e.latlng));
 const p=new URLSearchParams(location.search),lat=p.get('lat'),lng=p.get('lng');
 if(!p.has('business')&&lat!==null&&lng!==null&&lat!==''&&lng!==''&&Number.isFinite(Number(lat))&&Math.abs(Number(lat))<=90&&Number.isFinite(Number(lng))&&Math.abs(Number(lng))<=180)locate({lat:Number(lat),lng:Number(lng)});
 void loadBusinesses();
}
