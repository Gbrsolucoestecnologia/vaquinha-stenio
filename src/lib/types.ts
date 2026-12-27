export type SituacaoPonto = 'disponivel' | 'reservado' | 'pago';

export interface Configuracoes {
  id: number;
  titulo: string;
  resumo: string;
  historia: string;
  premio_descricao: string;
  premio_modelo: string;
  meta: number | null;
  preco_ponto: number;
  prazo_reserva_horas: number;
  sorteio_descricao: string;
  pix_chave: string;
  pix_titular: string;
  pix_cidade: string;
  whatsapp: string;
  rifa_ativa: boolean;
  ganhador_numero: number | null;
  ganhador_publicado: boolean;
}

export interface Foto {
  id: string;
  tipo: 'capa' | 'moto' | 'relogio';
  caminho: string;
  legenda: string;
  ordem: number;
}

export interface PontoMapa {
  ponto: number;
  situacao: SituacaoPonto;
}

export interface Totais {
  arrecadado: number;
  meta: number | null;
  pontos_vendidos: number;
  pontos_reservados: number;
  pontos_disponiveis: number;
}

export type StatusPagamento = 'pendente' | 'pago' | 'cancelado' | 'expirado';

export interface Reserva {
  id: string;
  codigo: string;
  nome: string;
  telefone: string;
  numeros: number[];
  quantidade: number;
  valor: number;
  status: StatusPagamento;
  origem: 'site' | 'manual';
  forma_pagamento: 'pix' | 'dinheiro' | null;
  observacao: string;
  expira_em: string | null;
  pago_em: string | null;
  created_at: string;
}

export interface Doacao {
  id: string;
  codigo: string;
  nome: string;
  telefone: string;
  anonimo: boolean;
  valor: number;
  status: 'pendente' | 'pago' | 'cancelado';
  origem: 'site' | 'manual';
  forma_pagamento: 'pix' | 'dinheiro' | null;
  observacao: string;
  pago_em: string | null;
  created_at: string;
}

export interface ResumoAdmin {
  arrecadado: number;
  meta: number | null;
  falta_meta: number | null;
  rifa_pago: number;
  rifa_pendente: number;
  doacoes_pago: number;
  doacoes_pendente: number;
  pontos_pagos: number;
  pontos_reservados: number;
  pontos_livres: number;
}
