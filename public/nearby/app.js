const el = id => document.getElementById(id);
const sim = new URLSearchParams(location.search).has('sim');
const map = L.map('map').setView([43.317,45.695],14);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
const pins=L.layerGroup().addTo(map), grid=L.layerGroup().addTo(map);
const labels={shop:'Магазин',food:'Фастфуд',driver:'Таксист',client:'Клиент'};
const icons={shop:'🛒',food:'🍔',driver:'🚕',client:'📍'};
let objects=[], origin=null, role='shop', businesses=[], history=[];
const saveKey='wayyaam-geo-simulation-v1';
function button(title,fn){const b=document.createElement('button');b.textContent=title;b.onclick=fn;el('tools').append(b);return b;}
function text(tag, value, parent){const node=document.createElement(tag);node.textContent=value;parent.append(node);return node;}
function input(label,value,max,step){const wrap=text('label',label,el('tools'));const field=document.createElement('input');Object.assign(field,{type:'number',min:0,max,step,value});wrap.append(field);return field;}
function drawGrid(){
 grid.clearLayers();if(!sim || map.getZoom()<13)return;
 const cells=h3.gridDisk(wayGeo.cell(map.getCenter()),Math.min(18,Math.ceil(Math.max(map.getSize().x,map.getSize().y)/70)*2));
 for(const cell of cells){const polygon=L.polygon(h3.cellToBoundary(cell),{color:'#437d68',weight:1,fill:false,interactive:false});if(map.getBounds().intersects(polygon.getBounds()))polygon.addTo(grid);}
}
function render(){
 if(!sim){renderBusinesses();return;}
 pins.clearLayers();el('results').replaceChildren();
 const shops=sim?objects.filter(p=>['shop','food'].includes(p.role)):businesses;
 const clients=sim?objects.filter(p=>p.role==='client'):[origin];
 const drivers=objects.filter(p=>p.role==='driver');
 for(const p of sim?objects:[...shops,...(origin?[origin]:[])]){
  if(!Number.isFinite(p.lat)||!Number.isFinite(p.lng))continue;
  const badge=document.createElement('b');badge.textContent=(icons[p.role]||'🏪')+' '+p.name;
  const marker=L.marker([p.lat,p.lng],{icon:L.divIcon({className:'pin',html:badge,iconSize:[18,18],iconAnchor:[9,9]})}).addTo(pins);
  marker.participant=p;
  if(sim)marker.on('click',()=>editParticipant(p));
 }
 if(sim&&!clients.length)text('p','Добавьте клиента, чтобы увидеть его выдачу.',el('results'));
 for(const client of clients){
  if(sim)text('h3',client.name,el('results'));
  const rows=wayGeo.ranked(client,shops,el('sort').value,Number(el('radius').value));
  if(!rows.length)text('p','Заведений в выбранном радиусе пока нет.',el('results'));
  for(const row of rows){
   const card=document.createElement('article');el('results').append(card);
   const name=text(sim?'strong':'a',row.name,card);if(!sim)name.href='/?orders=main#/'+encodeURIComponent(row.slug);
   text('small',[row.distance!==null?row.distance.toFixed(1)+' км':null,row.price!==null?'от '+row.price+' ₽':'Цена не указана',row.rating!==null?'★ '+Number(row.rating).toFixed(1)+' ('+row.reviews+')':'Нет отзывов'].filter(Boolean).join(' · '),card);
   if(sim){orderButton(card,client,row);const d=wayGeo.candidates(row,drivers)[0];text('small',d?'К точке выдачи: '+d.name+' · '+wayGeo.km(row,d).toFixed(1)+' км':'Нет водителя поблизости',card);}
  }
 }
}
if(sim){
 el('heading').textContent='Полотно симуляции'; document.title='Симуляция · WayYaam';
 try{objects=JSON.parse(localStorage.getItem(saveKey)||'[]');if(!Array.isArray(objects))objects=[];}catch{objects=[];}
 setupStudio();
}else{
 setupBusinessMap();
}
el('sort').onchange=el('radius').onchange=render;render();
