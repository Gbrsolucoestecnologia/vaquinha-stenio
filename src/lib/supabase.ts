import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const chave = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabaseConfigurado = Boolean(url && chave);

// Sem as variáveis de ambiente, a página mostra uma mensagem em vez de quebrar.
export const supabase = createClient(
  url ?? 'https://configure-o-env.supabase.co',
  chave ?? 'configure-o-env',
);

export function urlFoto(caminho: string): string {
  return supabase.storage.from('campanha').getPublicUrl(caminho).data.publicUrl;
}
