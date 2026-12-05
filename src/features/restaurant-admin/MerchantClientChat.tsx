import { ArrowLeft, Send } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getMerchantClientChat, sendMerchantClientChat } from '../../shared/api/merchantClientChatApi';
import './MerchantClientChat.css';

export function MerchantClientChat({ orderId, clientName, onClose }: {
  orderId: string;
  clientName: string;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const feed = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);
  const locked = useRef(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const conversation = useQuery({
    queryKey: ['merchant-client-chat', orderId],
    queryFn: () => getMerchantClientChat(orderId),
    refetchInterval: 3000
  });
  const messages = conversation.data ?? [];
  const newestId = messages[messages.length - 1]?.id;

  useLayoutEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  useEffect(() => {
    const el = feed.current;
    if (el && nearBottom.current) el.scrollTop = el.scrollHeight;
  }, [newestId]);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    const body = text.trim();
    if (!body || locked.current) return;
    locked.current = true;
    setSending(true);
    setSendError('');
    try {
      await sendMerchantClientChat(orderId, body);
      nearBottom.current = true;
      setText('');
      await conversation.refetch();
    } catch {
      setSendError('Не удалось отправить сообщение. Попробуйте ещё раз.');
    } finally {
      locked.current = false;
      setSending(false);
    }
  };

  return (
    <dialog ref={dialog} className="merchant-client-chat" aria-label={'Чат с клиентом: ' + clientName}
      onCancel={event => { event.preventDefault(); onClose(); }}>
      <header>
        <button type="button" aria-label="Назад к заказу" onClick={onClose}><ArrowLeft /></button>
        <div><small>Клиент</small><strong>{clientName}</strong></div>
      </header>
      <div ref={feed} className="merchant-client-chat__feed" role="log" aria-label="Переписка"
        onScroll={event => { const el = event.currentTarget; nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }}>
        {messages.map(message => (
          <p key={message.id} data-own={message.senderRole === 'restaurant'}>
            {message.body}
            <time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</time>
          </p>
        ))}
        {conversation.isError ? <small role="alert">{conversation.error instanceof Error ? conversation.error.message : 'Не удалось загрузить переписку.'}</small>
          : !messages.length && <small>{conversation.isLoading ? 'Загрузка…' : 'Сообщений пока нет'}</small>}
      </div>
      {sendError && <small role="alert">{sendError}</small>}
      <form onSubmit={send}>
        <input aria-label="Сообщение клиенту" placeholder="Сообщение" maxLength={1000} value={text} readOnly={sending}
          onChange={event => setText(event.target.value)} />
        <button type="submit" disabled={!text.trim() || sending || !conversation.data} aria-label="Отправить"><Send /></button>
      </form>
    </dialog>
  );
}
