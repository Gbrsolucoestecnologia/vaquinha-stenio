import { numeroPonto, valorTexto } from './format';

export function mensagemRifa(p: {
  nome: string;
  numeros: number[];
  total: number;
  codigo: string;
}): string {
  const ordenados = [...p.numeros].sort((a, b) => a - b).map(numeroPonto).join(', ');
  return [
    'Olá! Acabei de reservar pontos na *Rifa Solidária do Stenio Félix* 🙏',
    '',
    `*Nome:* ${p.nome}`,
    `*Pontos:* ${ordenados}`,
    `*Quantidade:* ${p.numeros.length}`,
    `*Total:* R$ ${valorTexto(p.total)}`,
    `*Código:* ${p.codigo}`,
    '',
    'Vou fazer o Pix e enviar o comprovante por aqui.',
  ].join('\n');
}

export function mensagemDoacao(p: { nome: string; valor: number; codigo: string }): string {
  return [
    'Olá! Quero ajudar o *Stenio Félix* com uma doação ❤️',
    '',
    `*Nome:* ${p.nome}`,
    `*Valor:* R$ ${valorTexto(p.valor)}`,
    `*Código:* ${p.codigo}`,
    '',
    'Vou fazer o Pix e enviar o comprovante por aqui.',
  ].join('\n');
}

export function linkWhatsApp(numero: string, texto: string): string {
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}
