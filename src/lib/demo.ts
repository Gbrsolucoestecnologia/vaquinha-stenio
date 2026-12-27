// Modo demonstração: usado quando o Supabase não está configurado.
// Os dados ficam só na memória desta aba; nada é salvo.
import type { Configuracoes, PontoMapa, Totais } from './types';
import { TEXTO_PADRAO } from './textos';

export const configDemo: Configuracoes = {
  id: 1,
  titulo: 'Rifa Solidária do Stenio Félix',
  resumo: TEXTO_PADRAO.resumo,
  historia: TEXTO_PADRAO.historia,
  premio_descricao: 'Prêmio da rifa: um relógio Invicta.',
  premio_modelo: '(modelo a definir)',
  meta: null,
  preco_ponto: 5,
  prazo_reserva_horas: 24,
  sorteio_descricao: '(data e forma a definir)',
  pix_chave: '05342752302',
  pix_titular: 'A DEFINIR',
  pix_cidade: 'A DEFINIR',
  whatsapp: '5585989955060',
  rifa_ativa: true,
  ganhador_numero: null,
  ganhador_publicado: false,
};

const intervalo = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

// Cartaz de vendas: os números de 1 a 250 com bolinha laranja estão vendidos.
// Estes 34 números do cartaz estão livres.
const LIVRES_NO_CARTAZ = new Set([...intervalo(213, 235), ...intervalo(237, 240), 241, 242, 244, 246, 247, 248, 249]);

// Situações fixas para a tela ser sempre a mesma.
let mapa: PontoMapa[] = Array.from({ length: 400 }, (_, i) => {
  const ponto = i + 1;
  const vendido = ponto <= 250 && !LIVRES_NO_CARTAZ.has(ponto);
  return { ponto, situacao: vendido ? 'pago' : 'disponivel' };
});

export function mapaDemo(): PontoMapa[] {
  return mapa.map((p) => ({ ...p }));
}

export function totaisDemo(): Totais {
  const pagos = mapa.filter((p) => p.situacao === 'pago').length;
  const reservados = mapa.filter((p) => p.situacao === 'reservado').length;
  return {
    arrecadado: pagos * configDemo.preco_ponto,
    meta: configDemo.meta,
    pontos_vendidos: pagos,
    pontos_reservados: reservados,
    pontos_disponiveis: mapa.length - pagos - reservados,
  };
}

export function reservarDemo(nome: string, numeros: number[]) {
  const ocupados = numeros.filter((n) => mapa[n - 1]?.situacao !== 'disponivel');
  if (ocupados.length) {
    throw new Error(`PONTO_INDISPONIVEL:${ocupados.join(',')}`);
  }
  mapa = mapa.map((p) => (numeros.includes(p.ponto) ? { ...p, situacao: 'reservado' } : p));
  const total = numeros.length * configDemo.preco_ponto;
  return {
    codigo: 'RIF-DEMO' + Math.random().toString(36).slice(2, 6).toUpperCase(),
    nome,
    numeros,
    quantidade: numeros.length,
    total,
    expira_em: new Date(Date.now() + configDemo.prazo_reserva_horas * 3600_000).toISOString(),
  };
}

export function doacaoDemo(nome: string, valor: number) {
  return {
    codigo: 'DOA-DEMO' + Math.random().toString(36).slice(2, 6).toUpperCase(),
    nome,
    valor,
  };
}
