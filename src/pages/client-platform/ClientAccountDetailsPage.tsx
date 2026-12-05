import { ChevronRight, Eye, EyeOff, KeyRound } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useClientPlatformStore } from '../../features/client-platform/store';
import { restoreClientAccountSession, updateClientAccountDetails, type ClientAccountSession } from '../../shared/api/clientAccountApi';
import './account-details.css';

function PasswordField({ label, value, onChange, newPassword = false }: { label: string; value: string; onChange: (value: string) => void; newPassword?: boolean }) {
  const [visible, setVisible] = useState(false);
  return <label className="account-details__field"><span>{label}</span><span className="account-details__password"><input aria-label={label} type={visible ? 'text' : 'password'} value={value} onChange={e => onChange(e.target.value)} autoComplete={newPassword ? 'new-password' : 'current-password'} minLength={newPassword ? 8 : undefined} maxLength={newPassword ? 72 : undefined} required /><button type="button" aria-label={`${visible ? 'Скрыть' : 'Показать'}: ${label.toLowerCase()}`} onClick={() => setVisible(!visible)}>{visible ? <Eye aria-hidden="true" /> : <EyeOff aria-hidden="true" />}</button></span></label>;
}

export function ClientAccountDetailsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const mode = location.pathname.slice('/profile/account'.length).replace(/^\//, '');
  const saveProfile = useClientPlatformStore(s => s.saveProfile);
  const [session, setSession] = useState<ClientAccountSession | null>();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [repeatPassword, setRepeatPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => {
    let active = true;
    void restoreClientAccountSession().then(value => {
      if (!active) return;
      setSession(value);
      if (value) { setName(value.name); setPhone(value.phone); saveProfile({name:value.name,phone:value.phone}); }
    }).catch(() => { if (active) setSession(null); });
    return () => { active = false; };
  }, [saveProfile]);
  useEffect(() => {
    setCurrentPassword(''); setNewPassword(''); setRepeatPassword(''); setError('');
  }, [location.pathname]);
  if (!['', 'name', 'phone', 'password'].includes(mode)) return <Navigate replace to="/profile/account" />;
  if (session === undefined) return <p role="status">Загружаем личные данные…</p>;
  if (!session) return <Navigate replace to={`/login?returnTo=${encodeURIComponent(location.pathname)}`} />;
  const beginEdit = () => { setName(session.name); setPhone(session.phone); setMessage(''); };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError('');
    if (mode === 'password' && newPassword !== repeatPassword) { setError('Новые пароли не совпадают.'); return; }
    if (mode === 'password' && (newPassword.length < 8 || new TextEncoder().encode(newPassword).length > 72)) { setError('Новый пароль — от 8 символов, не более 72 байт.'); return; }
    setBusy(true);
    try {
      const updated = await updateClientAccountDetails({
        name: mode === 'name' ? name : session.name,
        phone: mode === 'phone' ? phone : session.phone,
        ...(mode === 'phone' || mode === 'password' ? { currentPassword } : {}),
        ...(mode === 'password' ? { newPassword } : {})
      });
      setSession(updated); saveProfile({ name: updated.name, phone: updated.phone });
      setName(updated.name); setPhone(updated.phone);
      setCurrentPassword(''); setNewPassword(''); setRepeatPassword('');
      setMessage(mode === 'name' ? 'Имя сохранено' : mode === 'phone' ? 'Номер телефона сохранён' : 'Пароль изменён');
      navigate('/profile/account', {replace:true});
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Не удалось сохранить. Попробуйте ещё раз.'); }
    finally { setBusy(false); }
  };
  if (!mode) return <section className="account-details account-details--overview">
    <nav className="account-details__list" aria-label="Личные данные">
      <Link to="/profile/account/name" onClick={beginEdit} aria-label="Изменить имя"><span><small>Имя</small><strong>{session.name}</strong></span><ChevronRight aria-hidden="true" /></Link>
      <Link to="/profile/account/phone" onClick={beginEdit} aria-label="Изменить номер телефона"><span><small>Телефон</small><strong>{session.phone}</strong></span><ChevronRight aria-hidden="true" /></Link>
      <Link to="/profile/account/password" onClick={beginEdit} aria-label="Изменить пароль"><KeyRound className="account-details__key" aria-hidden="true" /><span><small>Пароль</small><strong aria-hidden="true">••••••••</strong></span><ChevronRight aria-hidden="true" /></Link>
    </nav>
    <p className="account-details__hint">Нажмите на строку, чтобы изменить данные.</p>
    {message && <p className="account-details__success" role="status">{message}</p>}
  </section>;
  const unchanged = mode === 'name' ? name.trim() === session.name : mode === 'phone' ? phone === session.phone : false;
  return <section className="account-details account-details--edit"><form onSubmit={event => void save(event)} aria-label={mode === 'name' ? 'Изменить имя' : mode === 'phone' ? 'Изменить номер телефона' : 'Изменить пароль'}>
    <fieldset disabled={busy}>
      {mode === 'name' && <label className="account-details__field"><span>Имя</span><input value={name} onChange={e => setName(e.target.value)} autoComplete="name" minLength={2} maxLength={80} autoFocus required /></label>}
      {mode === 'phone' && <><label className="account-details__field"><span>Номер телефона</span><input type="tel" value={phone} onChange={e => setPhone(e.target.value)} autoComplete="tel" autoFocus required /></label><PasswordField label="Текущий пароль" value={currentPassword} onChange={setCurrentPassword}/><p className="account-details__hint">Новый номер будет использоваться для входа.</p></>}
      {mode === 'password' && <><PasswordField label="Текущий пароль" value={currentPassword} onChange={setCurrentPassword}/><PasswordField label="Новый пароль" value={newPassword} onChange={setNewPassword} newPassword/><PasswordField label="Повторите новый пароль" value={repeatPassword} onChange={setRepeatPassword} newPassword/><p className="account-details__hint">От 8 символов. Специальные знаки необязательны.</p></>}
      {error && <p className="account-details__error" role="alert">{error}</p>}
      <button className="profile-signin-button" type="submit" disabled={unchanged}>{busy ? 'Сохраняем…' : 'Сохранить'}</button>
    </fieldset>
  </form></section>;
}
