import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { Check, Layers3, LocateFixed, MapPin, Minus, Plus, Search } from 'lucide-react';
import {
  buildMapTileGrid,
  mapPointToCoordinates,
  type DeliveryMapCoordinates,
  type DeliveryMapPoint,
  type DeliveryMapStyle
} from './deliveryMap';
import {
  searchDeliveryLocations,
  type DeliveryLocationSearchResult
} from './deliveryGeocoder';

const mapSize = 320;
const initialMapZoom = 16;
const markerLift = 4;

type DeliveryMapPickerProps = {
  lat: number;
  lng: number;
  accuracyM?: number | null;
  initialZoom?: number;
  needsPoint?: boolean;
  guideLabel?: string;
  isLocating?: boolean;
  error?: string;
  onLocate: () => void;
  onChange: (coordinates: DeliveryMapCoordinates) => void;
  onDone?: () => void;
  onSearchSelect?: (result: DeliveryLocationSearchResult) => void;
  searchLocations?: (query: string) => Promise<ReadonlyArray<DeliveryLocationSearchResult>>;
};

type MapDragStart = {
  readonly x: number;
  readonly y: number;
  readonly center: DeliveryMapCoordinates;
  readonly zoom: number;
  readonly moved: boolean;
};

export function DeliveryMapPicker({
  lat,
  lng,
  accuracyM,
  initialZoom = initialMapZoom,
  needsPoint = false,
  guideLabel,
  isLocating = false,
  error = '',
  onLocate,
  onChange,
  onDone,
  onSearchSelect,
  searchLocations = searchDeliveryLocations
}: DeliveryMapPickerProps) {
  const initialCoordinates = { lat, lng };
  const [selectedCoordinates, setSelectedCoordinates] = useState<DeliveryMapCoordinates>(initialCoordinates);
  const [center, setCenter] = useState<DeliveryMapCoordinates>(initialCoordinates);
  const [mapZoom, setMapZoom] = useState(initialZoom);
  const [mapStyle, setMapStyle] = useState<DeliveryMapStyle>('street');
  const [isDragging, setIsDragging] = useState(false);
  const [isManualSelection, setIsManualSelection] = useState(accuracyM === null || accuracyM === undefined);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<ReadonlyArray<DeliveryLocationSearchResult>>([]);
  const [searchMessage, setSearchMessage] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const shouldRecenterRef = useRef(true);
  const centerRef = useRef(center);
  const dragStartRef = useRef<MapDragStart | null>(null);
  const contacts = useRef(new Map<number, DeliveryMapPoint>());
  const pinch = useRef<{distance:number; zoom:number} | null>(null);
  const contactDistance = () => {
    const [a,b] = contacts.current.values();
    return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
  };
  const endContact = (id:number) => {
    contacts.current.delete(id);
    const wasPinching = pinch.current !== null;
    if (!contacts.current.size) pinch.current = null;
    return wasPinching;
  };
  // Ground resolution of a 256-pixel Web Mercator tile at the selected latitude.
  const metersPerPixel = 2 * Math.PI * 6378137 * Math.cos(selectedCoordinates.lat * Math.PI / 180) / (256 * 2 ** mapZoom);
  const accuracyRadius = !needsPoint && !isDragging && !isManualSelection && accuracyM != null && Number.isFinite(accuracyM) && accuracyM > 0
    ? accuracyM / metersPerPixel : 0;
  const canvasRef = useRef<HTMLDivElement>(null);
  const autoFit = useRef(false);
  useEffect(() => {
    if (!autoFit.current || accuracyM == null || !canvasRef.current || isManualSelection) return;
    const canvas=canvasRef.current;
    const available=Math.min(canvas.clientWidth,canvas.clientHeight)*0.82;
    const resolution=156543.033928 * Math.cos(lat*Math.PI/180);
    const fitZoom=Math.floor(Math.log2(available*resolution/(2*Math.max(1,accuracyM))));
    setMapZoom(Math.max(0,Math.min(17,fitZoom)));
    if (!isLocating) autoFit.current=false;
  },[accuracyM,isLocating,isManualSelection,lat,lng]);
  const tiles = useMemo(
    () => buildMapTileGrid({ center, zoom: mapZoom, mapSize, style: mapStyle }),
    [center, mapStyle, mapZoom]
  );

  useEffect(() => {
    centerRef.current = center;
  }, [center]);

  useEffect(() => {
    const coordinates = { lat, lng };
    setSelectedCoordinates(coordinates);
    if (shouldRecenterRef.current) setCenter(coordinates);
    if (accuracyM !== null && accuracyM !== undefined) setIsManualSelection(false);
  }, [accuracyM, lat, lng]);

  const pointFromEvent = (event: PointerEvent<HTMLDivElement>): DeliveryMapPoint => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: mapSize / 2 + event.clientX - rect.left - rect.width / 2,
      y: mapSize / 2 + event.clientY - rect.top - rect.height / 2 + markerLift
    };
  };

  const selectManualCoordinates = (coordinates: DeliveryMapCoordinates) => {
    autoFit.current=false;
    shouldRecenterRef.current = false;
    centerRef.current = coordinates;
    setCenter(coordinates);
    setSelectedCoordinates(coordinates);
    setIsManualSelection(true);
    onChange(coordinates);
  };

  const finishMapPointer = (event: PointerEvent<HTMLDivElement>) => {
    if (endContact(event.pointerId)) return;
    const dragStart = dragStartRef.current;
    if (!dragStart) return;
    dragStartRef.current = null;
    setIsDragging(false);

    if (dragStart.moved) {
      selectManualCoordinates(centerRef.current);
      return;
    }

    const coordinates = mapPointToCoordinates(pointFromEvent(event), centerRef.current, mapZoom, mapSize);
    selectManualCoordinates(coordinates);
  };

  const locate = () => {
    shouldRecenterRef.current = true;
    autoFit.current=true;
    setMapZoom(17);
    setIsManualSelection(false);
    onLocate();
  };

  const submitSearch = async () => {
    const query = searchQuery.trim();
    if (!query || isSearching) return;
    setIsSearching(true);
    setSearchMessage('');
    setSearchResults([]);

    try {
      const results = await searchLocations(query);
      setSearchResults(results);
      if (results.length === 0) {
        setSearchMessage('В Чеченской Республике ничего не найдено.');
      }
    } catch (searchError) {
      setSearchMessage(searchError instanceof Error ? searchError.message : 'Не удалось выполнить поиск на карте.');
    } finally {
      setIsSearching(false);
    }
  };

  const selectSearchResult = (result: DeliveryLocationSearchResult) => {
    const coordinates = { lat: result.lat, lng: result.lng };
    selectManualCoordinates(coordinates);
    setSearchQuery(result.name);
    setSearchResults([]);
    setSearchMessage('');
    onSearchSelect?.(result);
  };

  return (
    <section className="delivery-map-picker" aria-label="Карта доставки">
      <form
        className="delivery-map-picker__search"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          void submitSearch();
        }}
      >
        <Search aria-hidden="true" />
        <input
          type="search"
          aria-label="Село, город или улица в Чечне"
          placeholder="Село, город или улица"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
        />
        <button type="submit" aria-label="Найти на карте" disabled={isSearching || !searchQuery.trim()}>
          {isSearching ? 'Ищем...' : 'Найти'}
        </button>
      </form>

      {(searchResults.length > 0 || searchMessage) && (
        <div className="delivery-map-picker__search-results" aria-live="polite">
          {searchResults.map((result) => (
            <button type="button" key={result.id} onClick={() => selectSearchResult(result)}>
              <MapPin aria-hidden="true" />
              <span>{result.label}</span>
            </button>
          ))}
          {searchMessage && <p>{searchMessage}</p>}
        </div>
      )}

      <div
        ref={canvasRef}
        className={isDragging ? 'delivery-map-picker__canvas is-dragging' : 'delivery-map-picker__canvas'}
        onPointerDown={(event) => {
          if (event.target instanceof Element && event.target.closest('button')) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          contacts.current.set(event.pointerId,{x:event.clientX,y:event.clientY});
          if (contacts.current.size >= 2 || pinch.current) {
            if (!pinch.current) {
              pinch.current = {distance:contactDistance(),zoom:mapZoom};
              autoFit.current = false;
              const origin = dragStartRef.current?.center ?? centerRef.current;
              centerRef.current = origin;
              setCenter(origin);
              dragStartRef.current = null;
              setIsDragging(false);
            }
            return;
          }
          dragStartRef.current = {
            x: event.clientX,
            y: event.clientY,
            center: centerRef.current,
            zoom: mapZoom,
            moved: false
          };
          setIsDragging(true);
        }}
        onPointerMove={(event) => {
          if (!contacts.current.has(event.pointerId)) return;
          contacts.current.set(event.pointerId,{x:event.clientX,y:event.clientY});
          if (pinch.current) {
            if (contacts.current.size === 2) {
              const zoom = pinch.current.zoom + Math.log2(contactDistance()/pinch.current.distance);
              setMapZoom(Math.max(0,Math.min(22,zoom)));
            }
            return;
          }
          const dragStart = dragStartRef.current;
          if (!dragStart) return;
          const dx = event.clientX - dragStart.x;
          const dy = event.clientY - dragStart.y;
          const moved = dragStart.moved || Math.abs(dx) > 4 || Math.abs(dy) > 4;
          dragStartRef.current = { ...dragStart, moved };
          if (!moved) return;
          const nextCenter = mapPointToCoordinates(
            { x: mapSize / 2 - dx, y: mapSize / 2 - dy },
            dragStart.center,
            dragStart.zoom,
            mapSize
          );
          centerRef.current = nextCenter;
          setCenter(nextCenter);
        }}
        onPointerUp={finishMapPointer}
        onPointerCancel={(event) => {
          endContact(event.pointerId);
          dragStartRef.current = null;
          setIsDragging(false);
        }}
      >
        {tiles.map((tile) => (
          <span className="delivery-map-picker__tile" key={tile.key} style={{ width:tile.size,height:tile.size,left: `calc(50% + ${tile.x - mapSize / 2}px)`, top: `calc(50% + ${tile.y - mapSize / 2 - markerLift}px)` }}>
            <img alt="" aria-hidden="true" draggable={false} src={tile.url} />
            {tile.overlayUrls.map((url) => (
              <img className="delivery-map-picker__tile-overlay" alt="" aria-hidden="true" draggable={false} key={url} src={url} />
            ))}
          </span>
        ))}
        {accuracyRadius > 0 && <span aria-hidden="true" className="delivery-map-picker__accuracy" style={{
          top: `calc(50% - ${markerLift}px)`, width: accuracyRadius * 2, height: accuracyRadius * 2
        }} />}
        {!needsPoint && <span className="delivery-map-picker__marker" style={{ left: '50%', top: `calc(50% - ${markerLift}px)` }}>
          <svg viewBox="0 0 24 30" aria-hidden="true"><path d="M12 28S2 17 2 12a10 10 0 0 1 20 0c0 5-10 16-10 16Z" fill="#6042ed" stroke="white" strokeWidth="2"/><circle cx="12" cy="12" r="3" fill="white"/></svg>
        </span>}
        <div className="delivery-map-picker__layers" aria-label="Слой карты" onPointerDown={(event) => event.stopPropagation()}>
          <Layers3 aria-hidden="true" />
          <button type="button" aria-pressed={mapStyle === 'street'} onClick={() => setMapStyle('street')}>Схема</button>
          <button type="button" aria-pressed={mapStyle === 'satellite'} onClick={() => setMapStyle('satellite')}>Спутник</button>
        </div>
        <div className="delivery-map-picker__zoom" aria-label="Масштаб карты" onPointerDown={(event) => event.stopPropagation()}>
          <button type="button" aria-label="Приблизить карту" onClick={() => setMapZoom((zoom) => Math.min(22, zoom + 1))}><Plus /></button>
          <button type="button" aria-label="Отдалить карту" onClick={() => setMapZoom((zoom) => Math.max(0, zoom - 1))}><Minus /></button>
        </div>
        {isLocating && <div className="delivery-map-picker__gps-status" role="status">
          <span aria-hidden="true" />{accuracyM == null ? 'Ищем местоположение…' : `Уточняем · ±${accuracyM} м`}
        </div>}
        <button type="button" className="delivery-map-picker__locate" aria-label="Моё местоположение" title="Моё местоположение" disabled={isLocating} onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()} onClick={locate}><LocateFixed aria-hidden="true" /></button>
        <small className="delivery-map-picker__attribution">
          {mapStyle === 'satellite'
            ? '© Esri, Maxar, Earthstar Geographics · © OpenStreetMap contributors'
            : '© OpenStreetMap contributors'}
        </small>
      </div>

      <div className="delivery-map-picker__meta">
        <strong>{needsPoint ? guideLabel || 'Точка доставки не выбрана' : `${selectedCoordinates.lat.toFixed(7)}, ${selectedCoordinates.lng.toFixed(7)}`}</strong>
        <small>
          {needsPoint ? 'Нажмите на карту в нужном месте' : !isManualSelection && accuracyM !== null && accuracyM !== undefined
            ? `точность ${accuracyM} м`
            : 'точка выбрана вручную'}
        </small>
        {error && <p>{error}</p>}
      </div>

      {onDone && <div className="delivery-map-picker__actions">
          <button type="button" onClick={onDone} disabled={needsPoint}>
            <Check />
            Готово
          </button>
      </div>}
    </section>
  );
}
