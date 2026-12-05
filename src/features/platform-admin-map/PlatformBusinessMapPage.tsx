import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ExternalLink, MapPin, Search, Upload } from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { DeliveryMapPicker } from '../../shared/DeliveryMapPicker';
import { getAdminMapBusinesses, resolveBusinessMapLink, saveMapBusiness, type MapBusiness } from '../../shared/api/businessMapApi';
import { point, type MapPoint } from '../../../supabase/functions/_shared/businessMapLinks';
import './business-map-admin.css';
export function PlatformBusinessMapPage(){
 const query=useQuery({queryKey:['admin-map-businesses'],queryFn:getAdminMapBusinesses,staleTime:0});
 const [selected,setSelected]=useState<MapBusiness|null>(null),[search,setSearch]=useState(''),[notice,setNotice]=useState('');
 const rows=(query.data??[]).filter(r=>`${r.name} ${r.address}`.toLowerCase().includes(search.toLowerCase()));
 if(selected)return <MapBusinessEditor key={selected.catalog_id} row={selected} onCancel={()=>setSelected(null)} onSaved={()=>{setSelected(null);setNotice('Изменения карты сохранены');void query.refetch();}}/>;
 return <main className="platform-page business-map-admin"><header className="business-map-admin__heading"><div><h1>Заведения на карте</h1><p>Выберите заведение, добавьте ссылку на местоположение и проверьте точку.</p></div><a href="/nearby/index.html" target="_blank" rel="noreferrer"><ExternalLink/>Открыть карту</a></header>
 <label className="business-map-admin__search"><Search/><input aria-label="Найти заведение" placeholder="Название или адрес" value={search} onChange={e=>setSearch(e.target.value)}/></label>
 {notice&&<p role="status">{notice}</p>}
 {query.isLoading?<p role="status">Загружаем заведения…</p>:query.isError?<div role="alert">Не удалось загрузить заведения. <button onClick={()=>void query.refetch()}>Повторить</button></div>:<div className="business-map-admin__list">{rows.map(r=><button type="button" className="business-map-admin__row" key={r.catalog_id} onClick={()=>{setNotice('');setSelected(r);}}><span className="business-map-admin__logo">{r.name[0]}{r.logo_url?<img src={r.logo_url} alt="" onError={e=>{e.currentTarget.hidden=true;}}/>:null}</span><span><strong>{r.name}</strong><small>{r.address||'Адрес не указан'}</small></span><span className="business-map-admin__status">{r.status!=='published'?'Черновик':!r.is_visible?'Скрыто':r.lat===null||r.lng===null?'Нужна точка':'На карте'}</span><MapPin/></button>)}{!rows.length&&<p>Заведения не найдены. Они появляются здесь после создания каталога.</p>}</div>}
 </main>;
}
function MapBusinessEditor({row,onCancel,onSaved}:{row:MapBusiness;onCancel:()=>void;onSaved:()=>void}){
 const [url,setUrl]=useState(row.source_url),[location,setLocation]=useState<MapPoint|null>(()=>point(row.lat,row.lng,'saved'));
 const [description,setDescription]=useState(row.custom_description),[logo,setLogo]=useState(row.custom_logo_url),[file,setFile]=useState<File>(),[preview,setPreview]=useState('');
 const [visible,setVisible]=useState(row.is_visible),[confirmed,setConfirmed]=useState(true),[busy,setBusy]=useState(false),[resolving,setResolving]=useState(false),[error,setError]=useState(''),[hint,setHint]=useState('');
 const request=useRef(0);
 useEffect(()=>()=>{request.current++;},[]);
 useEffect(()=>{if(!file){setPreview('');return;}const object=URL.createObjectURL(file);setPreview(object);return()=>URL.revokeObjectURL(object);},[file]);
 const resolve=async()=>{
  const id=++request.current;setError('');setResolving(true);
  try{const p=await resolveBusinessMapLink(url);if(id!==request.current)return;setLocation(p);setConfirmed(p.accuracy==='point');setHint(p.accuracy==='center'?'В ссылке указан центр карты. Уточните точку или подтвердите её положение.':'Точка найдена. Проверьте её на карте перед сохранением.');}
  catch(e){if(id===request.current){setError(e instanceof Error?e.message:'Не удалось найти точку.');setLocation(null);}}
  finally{if(id===request.current)setResolving(false);}
 };
 const selectPoint=(p:{lat:number;lng:number})=>{request.current++;setResolving(false);setLocation({...p,accuracy:'point',source:'manual'});setConfirmed(true);setError('');setHint('Точка выбрана на карте.');setUrl(`https://wayyaam.ru/nearby/index.html?lat=${p.lat.toFixed(7)}&lng=${p.lng.toFixed(7)}`);};
 const submit=async(e:FormEvent)=>{e.preventDefault();if(busy||resolving)return;if(visible&&(!location||!confirmed)){setError('Найдите и подтвердите точку на карте.');return;}setBusy(true);setError('');try{await saveMapBusiness({catalog_id:row.catalog_id,lat:location?.lat??null,lng:location?.lng??null,source_url:url.trim(),logo_url:logo,short_description:description.trim(),is_visible:visible},file);onSaved();}catch(e){setError(e instanceof Error?e.message:'Не удалось сохранить.');}finally{setBusy(false);}};
 const fallback=location??{lat:43.3184,lng:45.6927};
 return <main className="platform-page business-map-admin"><header className="business-map-admin__heading"><button type="button" onClick={onCancel} disabled={busy}><ArrowLeft/>К списку</button><h1>{row.name}</h1></header><form onSubmit={submit} className="business-map-admin__editor"><fieldset disabled={busy}>
 <section className="business-map-admin__card"><h2>Карточка заведения</h2><div className="business-map-admin__identity"><span className="business-map-admin__logo">{row.name[0]}{preview||logo||row.catalog_logo_url?<img src={preview||logo||row.catalog_logo_url} alt="Логотип заведения"/>:null}</span><span><strong>{row.name}</strong><small>{row.address||'Адрес берётся из каталога'}</small></span></div>
 <label className="business-map-admin__upload"><Upload/>Загрузить логотип<input aria-label="Загрузить логотип" type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const f=e.target.files?.[0];if(f&&(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>3145728)){setError('Выберите PNG, JPG или WebP до 3 МБ.');return;}setError('');setFile(f);}}/></label><button type="button" className="business-map-admin__text-action" onClick={()=>{setFile(undefined);setLogo('');}}>Использовать логотип каталога</button>
 <label>Короткое описание<textarea value={description} placeholder={row.description.slice(0,280)||'Что здесь можно заказать или посмотреть'} maxLength={280} onChange={e=>setDescription(e.target.value)}/></label><small>Без отдельного описания используется описание каталога.</small>
 <label className="business-map-admin__check"><input type="checkbox" checked={visible} onChange={e=>setVisible(e.target.checked)}/>Показывать на карте</label>{row.status!=='published'&&<p className="business-map-admin__hint">Каталог ещё не опубликован. Точка станет видна после публикации.</p>}
 </section>
 <section className="business-map-admin__card"><h2>Местоположение</h2><label>Ссылка на Яндекс Карты или WayYaam<input type="url" value={url} placeholder="https://yandex.ru/maps/…" onChange={e=>{request.current++;setResolving(false);setUrl(e.target.value);setLocation(null);setConfirmed(false);setHint('');setError('');}}/></label><button type="button" onClick={()=>void resolve()} disabled={!url.trim()||resolving}>{resolving?'Ищем точку…':'Найти точку по ссылке'}</button>
 <p className="business-map-admin__hint">Вставьте ссылку на заведение или выберите точку прямо на карте ниже.</p>{hint&&<p role="status">{hint}</p>}
 <DeliveryMapPicker lat={fallback.lat} lng={fallback.lng} onChange={selectPoint} onLocate={()=>setHint('Выберите точку на карте или найдите адрес через поиск.')} onDone={()=>{selectPoint(fallback);}}/>
 {location&&<small>Точка: {location.lat.toFixed(6)}, {location.lng.toFixed(6)}</small>}{location&&!confirmed&&<label className="business-map-admin__check"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>Подтверждаю положение точки</label>}
 </section></fieldset>{error&&<p role="alert" className="business-map-admin__error">{error}</p>}<footer className="business-map-admin__actions"><button type="button" onClick={onCancel} disabled={busy}>Отмена</button><button type="submit" disabled={busy||resolving}>{busy?'Сохраняем…':'Сохранить на карте'}</button></footer></form></main>;
}
