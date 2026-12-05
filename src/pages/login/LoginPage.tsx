import { ArrowLeft, ChevronRight, Eye, EyeOff, MessageCircle } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { resolveUnifiedLogin } from '../../shared/api/loginRedirectApi';
import { registerClientAccount } from '../../shared/api/clientAccountApi';
import { useClientPlatformStore } from '../../features/client-platform/store';
import { useExactBack } from '../../shared/ExactBackNavigation';
import { legalDocuments } from '../../shared/legalDocuments';
import { rememberPwaResumePath } from '../../shared/pwaSession';
import '../client-platform/client-platform.css';
import './login.css';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const registration = location.pathname === '/register';
  const back = useExactBack(registration ? '/login' : '/profile');
  const saveProfile = useClientPlatformStore((state) => state.saveProfile);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreement, setAgreement] = useState(false);
  const [personalData, setPersonalData] = useState(false);
  const [advertising, setAdvertising] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const requestedPath = searchParams.get('returnTo') ?? '';
  const returnTo = requestedPath.startsWith('/') && !requestedPath.startsWith('//') && !requestedPath.includes('\\') && !/^\/(login|register)(?:[/?]|$)/.test(requestedPath) ? requestedPath : '/profile';
  const returnQuery = returnTo === '/profile' ? '' : `?returnTo=${encodeURIComponent(returnTo)}`;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsLoading(true);
    setError('');
    try {
      let targetPath: string;
      if (registration) {
        if (!agreement || !personalData) throw new Error('Примите соглашение и согласие на обработку данных.');
        const session = await registerClientAccount({ name: name.trim(), phone: identifier.trim(), password, acceptedAgreement: agreement, acceptedPersonalData: personalData, acceptedAdvertising: advertising });
        saveProfile({ name: session.name, phone: session.phone });
        window.localStorage.setItem('wayyaam:advertising-preference:1.0', advertising ? 'granted' : 'denied');
        targetPath = returnTo;
      } else {
        const redirect = await resolveUnifiedLogin(identifier, password);
        if (!redirect) throw new Error('Неверный телефон, email или пароль.');
        targetPath = redirect === '/admin' ? '/admin/clients' : redirect === '/profile' ? returnTo : redirect;
      }
      setPassword('');
      rememberPwaResumePath(targetPath);
      navigate(targetPath, { replace: true });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Не удалось войти');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="client-platform platform-theme auth-shell"><main className="platform-page auth-page">
      <header className="platform-header">
        <button className="icon-button" type="button" onClick={back} aria-label="Назад"><ArrowLeft aria-hidden="true" /></button>
        <h1>{registration ? 'Создать аккаунт' : 'Вход в аккаунт'}</h1>
        <div className="platform-header__action" aria-hidden="true" />
      </header>
      <section className="auth-page__content">
        <p>{registration ? 'Зарегистрируйтесь, чтобы сохранять адреса и следить за заказами.' : 'Введите телефон или почту и пароль'}</p>
        <form className="auth-page__form" onSubmit={submit}>
          {registration && <label><span>Имя</span><input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" placeholder="Ваше имя" minLength={2} maxLength={80} required /></label>}
          <label><span>{registration ? 'Телефон' : 'Телефон или почта'}</span><input value={identifier} onChange={(event) => setIdentifier(event.target.value)} type={registration ? 'tel' : 'text'} inputMode={registration ? 'tel' : 'text'} autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder={registration ? '+7' : 'Номер или email'} required /></label>
          <label><span>Пароль</span><span className="auth-page__password"><input value={password} onChange={(event) => setPassword(event.target.value)} type={showPassword ? 'text' : 'password'} autoComplete={registration ? 'new-password' : 'current-password'} minLength={registration ? 6 : undefined} maxLength={registration ? 72 : undefined} required /><button type="button" aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <Eye aria-hidden="true" /> : <EyeOff aria-hidden="true" />}</button></span></label>
          {registration && <div className="auth-page__consents">
            <label><input type="checkbox" checked={agreement} onChange={(event) => setAgreement(event.target.checked)} required /><span>Принимаю <a href={legalDocuments.agreement} target="_blank" rel="noreferrer">Пользовательское соглашение</a>.</span></label>
            <label><input type="checkbox" checked={personalData} onChange={(event) => setPersonalData(event.target.checked)} required /><span>Даю отдельное <a href={legalDocuments.clientConsent} target="_blank" rel="noreferrer">согласие на обработку персональных данных</a>.</span></label>
            <label><input type="checkbox" checked={advertising} onChange={(event) => setAdvertising(event.target.checked)} /><span>Хочу получать <a href={legalDocuments.advertisingConsent} target="_blank" rel="noreferrer">акции и предложения</a>. Необязательно.</span></label>
          </div>}
          {error && <p className="auth-page__error" role="alert">{error}</p>}
          <button className="wide-action auth-page__submit" type="submit" disabled={isLoading}>{isLoading ? 'Проверяем…' : registration ? 'Создать аккаунт' : 'Войти'}</button>
        </form>
        <p className="auth-page__switch">{registration ? 'Уже есть аккаунт?' : 'Нет аккаунта?'} <Link to={`${registration ? '/login' : '/register'}${returnQuery}`} onClick={() => { setPassword(''); setError(''); }}>{registration ? 'Войти' : 'Зарегистрироваться'}</Link></p>
      </section>
      <footer className="auth-page__footer"><Link to="/profile/support"><MessageCircle aria-hidden="true" /><span>Нужна помощь?<small>Напишите в поддержку</small></span><ChevronRight aria-hidden="true" /></Link></footer>
    </main></div>
  );
}
