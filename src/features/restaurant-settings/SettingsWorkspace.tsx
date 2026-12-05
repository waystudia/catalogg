import { useId, type ReactNode } from 'react';
import './settings-workspace.css';

export type SettingsDestination = { id: string; label: string };
/** One responsive frame for both owner cabinets. Destinations retain their history-aware handlers. */
export function SettingsWorkspace({ items, active, onNavigate, children }: {
  items: SettingsDestination[];
  active: string;
  onNavigate: (id: string) => void;
  children: ReactNode;
}) {
  const id = useId();
  return <div className="settings-workspace">
    <label className="settings-workspace__select" htmlFor={id}>Раздел настроек
      <select id={id} value={active} onChange={(event) => onNavigate(event.target.value)}>
        {items.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select>
    </label>
    <nav className="settings-workspace__nav" aria-label="Настройки заведения">
      {items.map((item) => <button type="button" key={item.id} aria-label={`Раздел: ${item.label}`} aria-current={active === item.id ? 'page' : undefined}
        onClick={() => onNavigate(item.id)}>{item.label}</button>)}
    </nav>
    <div className="settings-workspace__content">{children}</div>
  </div>;
}
