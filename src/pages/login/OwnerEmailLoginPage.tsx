import { LockKeyhole } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { redeemOwnerLoginEmail } from '../../shared/supabase';
import './login.css';

export function OwnerEmailLoginPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = useRef(searchParams.get('token_hash') ?? '');
  const busy = useRef(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(token.current ? '' : 'Ссылка для входа недействительна.');

  const openAccount = async () => {
    if (busy.current || !token.current) return;
    busy.current = true;
    const tokenHash = token.current;
    token.current = '';
    setIsLoading(true);
    navigate('/owner-login', { replace: true });
    try {
      const target = await redeemOwnerLoginEmail(tokenHash);
      const url = new URL(import.meta.env.BASE_URL, window.location.origin);
      url.searchParams.set('entry', 'owner-email');
      url.hash = target;
      window.location.replace(url);
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : 'Не удалось войти по ссылке.');
      setIsLoading(false);
    }
  };

  return (
    <main className="login-page">
      <section className="login-page__card">
        <span><LockKeyhole aria-hidden="true" /></span>
        <h1>Вход в кабинет заведения</h1>
        <p>Подтвердите вход, чтобы воспользоваться одноразовой ссылкой из письма.</p>
        {error && <strong role="alert">{error}</strong>}
        {!error && <button type="button" onClick={() => void openAccount()} disabled={isLoading}>{isLoading ? 'Входим…' : 'Открыть кабинет'}</button>}
        <Link to="/login?method=email">Войти с паролем</Link>
      </section>
    </main>
  );
}
