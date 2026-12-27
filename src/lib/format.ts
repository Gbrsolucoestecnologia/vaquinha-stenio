export function brl(valor: number): string {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

// Valor sem o prefixo "R$", para as mensagens (ex.: 15,00).
export function valorTexto(valor: number): string {
  return valor.toFixed(2).replace('.', ',');
}

export function numeroPonto(n: number): string {
  return String(n).padStart(3, '0');
}

export function soDigitos(texto: string): string {
  return texto.replace(/\D/g, '');
}

export function mascaraTelefone(texto: string): string {
  const d = soDigitos(texto).slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export function telefoneValido(texto: string): boolean {
  return /^[1-9][0-9]{9,10}$/.test(soDigitos(texto));
}

export function dataHora(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

export function linhaStatus(status: string): string {
  const mapa: Record<string, string> = {
    pendente: 'Pendente',
    pago: 'Pago',
    cancelado: 'Cancelado',
    expirado: 'Expirado',
  };
  return mapa[status] ?? status;
}
