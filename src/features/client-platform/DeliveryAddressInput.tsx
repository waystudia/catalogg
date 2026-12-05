import { useEffect, useRef, useState } from 'react';
import { searchGarAddresses, type GarAddressSuggestion } from './garAddressSearch';

export function DeliveryAddressInput({
  value, settlement, onChange, onPick
}: {
  value: string;
  settlement: string;
  onChange: (address: string) => void;
  onPick: (result: GarAddressSuggestion) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<GarAddressSuggestion[]>([]);
  useEffect(() => {
    const term = query.trim().replace(/пр-т\s+/gi, 'пр-кт ');
    if (term.length < 3) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const scope = settlement.trim();
        const scopedTerm = scope && !term.toLowerCase().includes(scope.toLowerCase()) ? `${scope}, ${term}` : term;
        let results = await searchGarAddresses(scopedTerm, scope, controller.signal);
        if (!results.length && scopedTerm !== term && !controller.signal.aborted) {
          results = await searchGarAddresses(term, scope, controller.signal);
        }
        if (!controller.signal.aborted) setSuggestions(results.filter(result => result.kind !== 'place'));
      } catch {
        if (!controller.signal.aborted) setSuggestions([]);
      }
    }, 650);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, settlement]);
  const close = () => {
    setQuery('');
    setSuggestions([]);
  };
  return (
    <div className="delivery-address-suggest">
      <input
        ref={inputRef}
        aria-label="Адрес"
        value={value}
        placeholder="Улица, дом, квартира"
        autoComplete="off"
        required
        onChange={event => {
          onChange(event.target.value);
          setSuggestions([]);
          setQuery(event.target.value);
        }}
        onKeyDown={event => {
          if (event.key === 'Escape') close();
        }}
      />
      {query === value && suggestions.length > 0 && (
        <ul aria-label="Подсказки адреса">
          {suggestions.map(result => (
            <li key={result.object_id}>
              <button type="button" onClick={() => {
                onPick(result);
                close();
                inputRef.current?.focus({ preventScroll: true });
                requestAnimationFrame(() => {
                  const input = inputRef.current;
                  if (input === document.activeElement) input?.setSelectionRange(input.value.length, input.value.length);
                });
              }}>{result.settlement}, {result.detail}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function readCatalogDeliveryAddress(filters: string) {
  const params = new URLSearchParams(filters);
  const settlement = params.get('place')?.trim();
  const address = params.get('address')?.trim() || '';
  const lat = Number(params.get('lat')), lng = Number(params.get('lng'));
  const point = params.has('lat') && params.has('lng') && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat)<=90 && Math.abs(lng)<=180 ? {lat,lng} : null;
  return settlement ? { settlement, address, point, key: JSON.stringify(point ? [settlement,address,lat,lng] : [settlement,address]) } : null;
}
