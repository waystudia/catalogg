import { useId, useRef, useState, useLayoutEffect, type InputHTMLAttributes } from 'react';
import { searchPlaces } from './placeDirectory';
import './place-input.css';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'defaultValue' | 'onChange' | 'list'> & {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  places?: readonly string[];
  includeDistricts?: boolean;
};

export function PlaceInput({ value, defaultValue = '', onValueChange, places = [], includeDistricts = false, onBlur, ...inputProps }: Props) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [above, setAbove] = useState(false);
  const text = value ?? draft;
  const options = searchPlaces(text, places, includeDistricts);
  useLayoutEffect(() => {
    if (!open) return;
    const placeList = () => {
      const bounds = input.current?.getBoundingClientRect();
      if (!bounds) return;
      const below = (window.visualViewport?.height ?? window.innerHeight) - bounds.bottom;
      setAbove(below < 220 && bounds.top > below);
    };
    placeList();
    window.addEventListener('resize', placeList);
    window.visualViewport?.addEventListener('resize', placeList);
    return () => {
      window.removeEventListener('resize', placeList);
      window.visualViewport?.removeEventListener('resize', placeList);
    };
  }, [open, text]);
  const update = (next: string) => { setDraft(next); onValueChange?.(next); setActive(-1); };
  const select = (next: string) => { update(next); setOpen(false); input.current?.focus(); };

  return <span className={above ? 'place-input place-input--above' : 'place-input'}>
    <input {...inputProps} ref={input} value={text} autoComplete="off" role="combobox"
      aria-autocomplete="list" aria-expanded={open && options.length > 0} aria-controls={`${id}-list`}
      aria-activedescendant={open && active >= 0 ? `${id}-${active}` : undefined}
      placeholder={inputProps.placeholder ?? 'Начните вводить город или село'}
      onChange={(event) => { update(event.target.value); setOpen(true); }}
      onFocus={() => setOpen(true)}
      onBlur={(event) => { setOpen(false); onBlur?.(event); }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') { setOpen(false); setActive(-1); }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault(); setOpen(true);
          setActive((current) => !options.length ? -1 : current < 0
            ? (event.key === 'ArrowDown' ? 0 : options.length - 1)
            : (current + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length);
        }
        if (event.key === 'Enter' && open && active >= 0 && options[active]) {
          event.preventDefault(); select(options[active].value);
        }
      }} />
    {open && options.length > 0 && <span className="place-input__options" role="listbox" id={`${id}-list`}>
      {options.map((option, index) => <button id={`${id}-${index}`} type="button" role="option" aria-selected={active === index}
        key={option.value} onMouseDown={(event) => event.preventDefault()} onClick={() => select(option.value)}>
        <strong>{option.value}</strong><small>{option.detail}</small>
      </button>)}
    </span>}
    {open && text.trim() && options.length === 0 && <small role="status" className="place-input__note">Нет совпадений. Можно оставить введённое название.</small>}
  </span>;
}
