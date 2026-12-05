export function compactStreetAddress(address: string) {
  return address.replace(/\s+ц[1iіӏ|]арах\s+урам(?=\s*(?:,|$))/giu, '').trim();
}

export async function resolveDeliveryPoint(coords:{lat:number;lng:number}) {
      const url=new URL((import.meta.env.VITE_GEOCODER_URL || 'https://nominatim.openstreetmap.org').replace(/\/$/,'')+'/reverse');
      url.search=new URLSearchParams({lat:String(coords.lat),lon:String(coords.lng),format:'jsonv2','accept-language':'ru',zoom:'18'}).toString();
      const response=await fetch(url);
      if(!response.ok) throw Error();
      const a=(await response.json()).address;
      const city=a?.village || a?.town || a?.city || a?.hamlet;
      if(!city || a['ISO3166-2-lvl4']!=='RU-CE') throw Error();
      return {settlement:city as string,address:[compactStreetAddress(a.road || a.pedestrian || ''),a.house_number && 'д. '+a.house_number].filter(Boolean).join(', '),hasHouse:Boolean(a.house_number)};
}
