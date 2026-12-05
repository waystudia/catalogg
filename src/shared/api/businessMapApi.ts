import { supabase } from '../supabase';
import { parseMapLink, type MapPoint } from '../../../supabase/functions/_shared/businessMapLinks';
export type MapBusiness = { catalog_id:string;slug:string;name:string;status:string;logo_url:string;description:string;address:string;source_url:string;lat:number|null;lng:number|null;is_visible:boolean;has_override:boolean;custom_logo_url:string;custom_description:string;catalog_logo_url:string };
export const getAdminMapBusinesses = async (): Promise<MapBusiness[]> => {
  if (!supabase) throw new Error('Сервис карты не настроен.');
  const {data,error} = await supabase.rpc('admin_map_businesses');
  if (error) throw new Error('Не удалось загрузить заведения. Повторите попытку.');
  return (data ?? []).map((r:MapBusiness)=>({...r,lat:r.lat===null?null:Number(r.lat),lng:r.lng===null?null:Number(r.lng)}));
};
export async function resolveBusinessMapLink(url:string): Promise<MapPoint> {
  const direct=parseMapLink(url);
  if (direct?.accuracy==='point') return direct;
  if (!supabase) throw new Error('Сервис карты не настроен.');
  const {data,error}=await supabase.functions.invoke('resolve-business-map-link',{body:{url}});
  if (error) {
    let message='Не удалось прочитать ссылку. Выберите точку на карте или повторите попытку.';
    try { const payload=await error.context?.json(); if(typeof payload?.error==='string')message=payload.error; } catch { /* Keep the useful fallback. */ }
    throw new Error(message);
  }
  if (data?.error) throw new Error(data.error);
  if (!data || !Number.isFinite(data.lat)||!Number.isFinite(data.lng))throw new Error('В ссылке не найдены координаты.');
  return data;
}
export async function saveMapBusiness(input:{catalog_id:string;lat:number|null;lng:number|null;source_url:string;logo_url:string;short_description:string;is_visible:boolean}, file?:File) {
  if (!supabase) throw new Error('Сервис карты не настроен.');
  let path='';let logo=input.logo_url;
  try {
    if(file){
      const extension=({'image/png':'png','image/jpeg':'jpg','image/webp':'webp'} as Record<string,string>)[file.type];
      if(!extension||file.size>3*1024*1024)throw new Error('Логотип: PNG, JPG или WebP до 3 МБ.');
      path=`${input.catalog_id}/${crypto.randomUUID()}.${extension}`;
      const {error}=await supabase.storage.from('map-business-logos').upload(path,file,{contentType:file.type,cacheControl:'31536000',upsert:false});
      if(error)throw new Error('Не удалось загрузить логотип. Проверьте соединение и повторите.');
      logo=supabase.storage.from('map-business-logos').getPublicUrl(path).data.publicUrl;
    }
    const {error}=await supabase.from('catalog_map_locations').upsert({...input,logo_url:logo},{onConflict:'catalog_id'});
    if(error)throw new Error('Не удалось сохранить точку. Проверьте данные и повторите попытку.');
  }catch(error){if(path)await supabase.storage.from('map-business-logos').remove([path]);throw error;}
}
