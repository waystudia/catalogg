import { supabase } from '../../shared/supabase';

export type GarAddressSuggestion = {
  object_id: string;
  kind: 'place' | 'street' | 'house';
  settlement: string;
  label: string;
  detail: string;
};

export async function searchGarAddresses(query: string, preferredSettlement: string, signal: AbortSignal) {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('suggest_gar20_address', {
    address_query: query,
    preferred_settlement: preferredSettlement
  }).abortSignal(signal);
  if (error) throw error;
  return (data ?? []) as GarAddressSuggestion[];
}
