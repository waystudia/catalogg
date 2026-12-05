const byId = id => document.getElementById(id);
function element(tag,text) {
  const node=document.createElement(tag);
  if(text) node.textContent=text;
  return node;
}
function link(text,url) {
  const node=element('a',text);
  node.href=url;
  return node;
}
function logo(place) {
  const box=element('span',place.name.charAt(0));
  box.className='logo';
  if(place.logo){
    const image=element('img');
    image.alt='';
    image.onload=()=>box.replaceChildren(image);
    image.src=place.logo;
  }
  return box;
}
async function load(file){
  const response=await fetch(file);
  if(!response.ok) throw Error(file);
  return response.json();
}
try {
  const [places,templates]=await Promise.all([load('places.json'),load('templates.json')]);
  const slug=new URLSearchParams(location.search).get('catalog');
  if(slug){
    byId('directory').hidden=true;
    const p=places.find(row=>row.slug===slug);
    if(!p) throw Error('catalog');
    byId('title').textContent=p.name;
    document.title=p.name+' · Тестовый каталог WayYaam';
    const card=byId('catalog');
    card.hidden=false;
    card.append(link('← На основную карту','/nearby/index.html?business='+encodeURIComponent(p.slug)));
    if(p.cover){
      const figure=element('figure'),cover=element('img');
      cover.src=p.cover;cover.alt=p.generatedCover?'Иллюстрация для '+p.name:'Фото из карточки '+p.name;
      figure.append(cover);
      if(p.generatedCover)figure.append(element('figcaption','Иллюстрация для тестового каталога'));
      card.append(figure);
    }
    card.append(logo(p),element('p',p.subtype),element('p',p.address));
    for(const url of (p.photos||[]).slice(1)){
      const photo=element('img');photo.src=url;photo.alt='Фото из карточки '+p.name;photo.loading='lazy';photo.className='more-photo';card.append(photo);
    }
    if(p.google && p.google!==p.source)card.append(link('Google Карты',p.google),element('br'));
    if(p.hours) card.append(element('p',p.hours));
    if(p.phone) card.append(element('p','Телефон заведения: '+p.phone));
    card.append(link(p.source.includes('google.com')?'Карточка в Google Картах':'Карточка в Яндекс Картах',p.source),element('h2',p.type==='restaurant'?'Пример меню':'Пример ассортимента'),element('p','Позиции и цены приведены для демонстрации.'));
    const list=element('ul');
    for(const [name,price] of templates[p.type]) list.append(element('li',name+' — '+price+' ₽'));
    card.append(list);
  }else{
    const map=L.map('map');
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
    const pins=L.layerGroup().addTo(map);
    for(const v of [...new Set(places.map(p=>p.village))].sort()) byId('village').add(new Option(v,v));
    function render(){
      pins.clearLayers();
      const list=byId('list');
      list.replaceChildren();
      const points=[];
      for(const p of places){
        if(byId('village').value && byId('village').value!==p.village || byId('type').value && byId('type').value!==p.type) continue;
        const coord=[p.lat,p.lng],url='?catalog='+encodeURIComponent(p.slug);
        points.push(coord);
        const popup=element('div');
        popup.append(element('strong',p.name),element('p',p.address),link('Открыть тестовый каталог',url));
        L.circleMarker(coord,{radius:8,weight:2,color:'#fff',fillColor:p.type==='restaurant'?'#ad4625':'#6241ae',fillOpacity:1}).addTo(pins).bindPopup(popup);
        const row=link('',url),label=element('span');
        row.className='row';
        label.append(element('strong',p.name),element('small',p.address));
        row.append(logo(p),label);list.append(row);
      }
      if(points.length) map.fitBounds(points,{padding:[24,24],maxZoom:15});
      byId('status').textContent='Заведений на карте: '+points.length;
    }
    byId('village').onchange=byId('type').onchange=render;
    render();
  }
}catch{byId('status').textContent='Не удалось открыть каталог. Вернитесь на карту и попробуйте ещё раз.'}
