import { supabase } from '../supabase';
import type { OrderConversationMessage } from './deliveryChatApi';

function chatError(message: string, fallback: string) {
  if (message.includes('chat_no_linked_client')) return new Error('Для этого заказа нет привязанного аккаунта клиента.');
  if (message.includes('chat_access_denied')) return new Error('Переписка недоступна для этого аккаунта.');
  return new Error(fallback);
}

export async function getMerchantClientChat(orderId: string, clientToken?: string): Promise<OrderConversationMessage[]> {
  if (!supabase) throw new Error('Чат временно недоступен.');
  const { data, error } = await supabase.rpc('get_merchant_client_chat', {
    target_order_id: orderId,
    client_session_token: clientToken ?? null
  });
  if (error) throw chatError(error.message, 'Не удалось открыть переписку.');
  return Array.isArray(data) ? data.flatMap((row) =>
    row && typeof row.id === 'string' && typeof row.body === 'string' &&
    (row.sender_role === 'restaurant' || row.sender_role === 'client')
      ? [{ id: row.id, body: row.body, createdAt: row.created_at, senderRole: row.sender_role }]
      : []
  ) : [];
}

export async function sendMerchantClientChat(orderId: string, body: string, clientToken?: string): Promise<void> {
  if (!supabase) throw new Error('Чат временно недоступен.');
  const { error } = await supabase.rpc('send_merchant_client_chat', {
    target_order_id: orderId,
    message_body: body.trim(),
    client_session_token: clientToken ?? null
  });
  if (error) throw chatError(error.message, 'Не удалось отправить сообщение.');
}
