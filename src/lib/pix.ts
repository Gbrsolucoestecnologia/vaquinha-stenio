// Gerador de "Pix Copia e Cola" (BR Code, padrão do Banco Central).

function campo(id: string, valor: string): string {
  return id + String(valor.length).padStart(2, '0') + valor;
}

// CRC16-CCITT (polinômio 0x1021, valor inicial 0xFFFF), exigido pelo BR Code.
export function crc16(texto: string): string {
  let crc = 0xffff;
  for (let i = 0; i < texto.length; i++) {
    crc ^= texto.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

// Nome e cidade vão em ASCII maiúsculo, sem acento, com tamanho máximo do padrão.
function ascii(texto: string, max: number): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 .-]/g, '')
    .toUpperCase()
    .trim()
    .slice(0, max);
}

export interface DadosPix {
  chave: string;
  titular: string;
  cidade: string;
  valor: number;
  txid: string; // identificador da cobrança (letras e números, até 25)
}

export function gerarPixCopiaECola(dados: DadosPix): string {
  const txid = dados.txid.replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***';
  const base =
    campo('00', '01') +
    campo('26', campo('00', 'br.gov.bcb.pix') + campo('01', dados.chave.trim())) +
    campo('52', '0000') +
    campo('53', '986') +
    campo('54', dados.valor.toFixed(2)) +
    campo('58', 'BR') +
    campo('59', ascii(dados.titular, 25) || 'RECEBEDOR') +
    campo('60', ascii(dados.cidade, 15) || 'BRASIL') +
    campo('62', campo('05', txid)) +
    '6304';
  return base + crc16(base);
}
