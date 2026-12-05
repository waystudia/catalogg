import { useCallback, useEffect, useRef, useState } from 'react';
import { searchDeliveryLocations } from '../../shared/deliveryGeocoder';

type Point = { lat: number; lng: number };
type MapGuide = { center?: Point; zoom: number; label: string };

const normalize = (value: string) => value.toLowerCase().replace(/ё/g, 'е')
  .replace(/[^а-яa-z0-9]+/g, ' ').trim();

const streetName = (value: string) => normalize(value)
  .replace(/(?:^|\s)(ул|улица|пер|переулок|пр|кт|т|проспект|шоссе|бульвар|пл|площадь)(?=\s|$)/g, ' ')
  .replace(/\s+/g, ' ').trim();

const settlementName = (value: string) => normalize(value)
  .replace(/^(?:г|с|ст|п|город|село|станица|поселок)\s+/, '');

export function useDeliveryHousePoint() {
  const request = useRef(0);
  const [pointMessage, setPointMessage] = useState('');
  const [mapGuide, setMapGuide] = useState<MapGuide | null>(null);
  const cancelPointLookup = useCallback(() => {
    request.current += 1;
    setPointMessage('');
    setMapGuide(null);
  }, []);
  useEffect(() => () => { request.current += 1; }, []);

  const locateHouse = useCallback(async (settlement: string, detail: string, onPoint: (point: Point) => void) => {
    const version = ++request.current;
    const parts = detail.split(',').map(part => part.trim());
    const house = parts[parts.length - 1]?.match(/^д\.\s*(.+)$/i)?.[1];
    const street = house ? parts.slice(0, -1).join(', ') : detail;
    setPointMessage('');
    setMapGuide(null);
    if (!settlement) return;
    setPointMessage('Ищем дом на карте…');
    try {
      const results = street && house ? await searchDeliveryLocations(`${settlement}, ${streetName(street)}, ${house}`) : [];
      if (request.current !== version) return;
      const matching = results.filter(result => {
        const [number, road, ...area] = result.label.split(',').map(part => part.trim());
        return normalize(number ?? '') === normalize(house ?? '') &&
          streetName(road ?? '') === streetName(street) &&
          area.some(part => settlementName(part) === settlementName(settlement));
      });
      const points = new Map(matching.map(result => [`${result.lat.toFixed(5)},${result.lng.toFixed(5)}`, result]));
      if (points.size === 1) {
        const point = matching[0];
        onPoint({ lat: Number(point.lat.toFixed(7)), lng: Number(point.lng.toFixed(7)) });
        setPointMessage('Точка установлена. Её можно уточнить на карте.');
        return;
      }

      const streetResults = street ? await searchDeliveryLocations(`${settlement}, ${streetName(street)}`) : [];
      if (request.current !== version) return;
      const streetMatches = streetResults.filter(result => {
        const [road, ...area] = result.label.split(',').map(part => part.trim());
        return streetName(road ?? '') === streetName(street) &&
          area.some(part => settlementName(part) === settlementName(settlement));
      });
      if (streetMatches.length === 1) {
        setMapGuide({
          center: { lat: streetMatches[0].lat, lng: streetMatches[0].lng },
          zoom: 16,
          label: `${settlement}, ${street}`
        });
        setPointMessage('Точную точку дома не нашли. Поставьте её на улице.');
        return;
      }

      const settlements = await searchDeliveryLocations(settlement);
      if (request.current !== version) return;
      const locality = settlements.filter(result =>
        settlementName(result.label.split(',')[0]) === settlementName(settlement));
      setMapGuide({
        center: locality.length === 1 ? { lat: locality[0].lat, lng: locality[0].lng } : undefined,
        zoom: 14,
        label: locality.length === 1 ? settlement : ''
      });
      setPointMessage('Точную точку дома не нашли. Укажите её на карте.');
    } catch {
      if (request.current === version) {
        setMapGuide({ zoom: 14, label: '' });
        setPointMessage('Не удалось найти точку. Укажите её на карте.');
      }
    }
  }, []);

  return { locateHouse, cancelPointLookup, pointMessage, mapGuide };
}
