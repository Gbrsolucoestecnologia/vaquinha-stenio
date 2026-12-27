import { supabase, supabaseConfigurado } from './supabase';
import type { Configuracoes, Foto, PontoMapa, Totais } from './types';
import { numeroPonto } from './format';
import { configDemo, doacaoDemo, mapaDemo, reservarDemo, totaisDemo } from './demo';

// Converte a mensagem de erro do banco em texto para a pessoa.
export function erroAmigavel(e: unknown): string {
  const msg = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e);
  if (msg.startsWith('PONTO_INDISPONIVEL')) {
    const lista = msg.split(':')[1]?.split(',').filter(Boolean).map((n) => numeroPonto(Number(n))) ?? [];
    return lista.length
      ? `Estes pontos acabaram de ser reservados por outra pessoa: ${lista.join(', ')}. Escolha outros, por favor.`
      : 'Algum ponto acabou de ser reservado por outra pessoa. Escolha outro, por favor.';
  }
  if (msg.includes('MUITAS_TENTATIVAS')) return 'Muitas tentativas com este WhatsApp. Tente de novo mais tarde.';
  if (msg.includes('RIFA_INATIVA')) return 'A rifa não está aceitando reservas no momento. Você ainda pode fazer uma doação.';
  if (msg.includes('NOME_INVALIDO')) return 'Informe um nome com pelo menos 2 letras.';
  if (msg.includes('TELEFONE_INVALIDO')) return 'Informe um WhatsApp válido com DDD.';
  if (msg.includes('VALOR_INVALIDO')) return 'O valor da doação deve ser de R$ 1,00 a R$ 100.000,00.';
  if (msg.includes('NUMERO_INVALIDO')) return 'Algum número escolhido não existe na rifa.';
  if (msg.includes('SEM_PONTOS_SUFICIENTES')) return 'Não há pontos livres suficientes para esta quantidade.';
  return 'Não foi possível concluir agora. Tente de novo em instantes.';
}

export async function carregarCampanha(): Promise<{ config: Configuracoes; fotos: Foto[] }> {
  if (!supabaseConfigurado) return { config: configDemo, fotos: [] };
  const [cfg, fotos] = await Promise.all([
    supabase.from('settings').select('*').eq('id', 1).single(),
    supabase.from('fotos').select('*').order('ordem').order('created_at'),
  ]);
  if (cfg.error) throw cfg.error;
  if (fotos.error) throw fotos.error;
  return { config: cfg.data as Configuracoes, fotos: (fotos.data ?? []) as Foto[] };
}

export async function carregarMapa(): Promise<PontoMapa[]> {
  if (!supabaseConfigurado) return mapaDemo();
  const { data, error } = await supabase.rpc('board');
  if (error) throw error;
  return (data ?? []) as PontoMapa[];
}

export async function carregarTotais(): Promise<Totais> {
  if (!supabaseConfigurado) return totaisDemo();
  const { data, error } = await supabase.rpc('totais');
  if (error) throw error;
  return data as Totais;
}

export interface ReservaCriada {
  codigo: string;
  nome: string;
  numeros: number[];
  quantidade: number;
  total: number;
  expira_em: string | null;
}

export async function reservarPontos(nome: string, telefone: string, numeros: number[]): Promise<ReservaCriada> {
  if (!supabaseConfigurado) return reservarDemo(nome, numeros);
  const { data, error } = await supabase.rpc('reservar', {
    p_nome: nome,
    p_telefone: telefone,
    p_numeros: numeros,
    p_quantidade: null,
  });
  if (error) throw error;
  return data as ReservaCriada;
}

export interface DoacaoCriada {
  codigo: string;
  nome: string;
  valor: number;
}

export async function registrarDoacao(nome: string, telefone: string, valor: number, anonimo: boolean): Promise<DoacaoCriada> {
  if (!supabaseConfigurado) return doacaoDemo(nome, valor);
  const { data, error } = await supabase.rpc('registrar_doacao', {
    p_nome: nome,
    p_telefone: telefone,
    p_valor: valor,
    p_anonimo: anonimo,
  });
  if (error) throw error;
  return data as DoacaoCriada;
}
