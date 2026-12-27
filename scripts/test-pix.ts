import assert from 'node:assert/strict';
import { crc16, gerarPixCopiaECola } from '../src/lib/pix.ts';

// Vetor de teste padrão do CRC16-CCITT-FALSE.
assert.equal(crc16('123456789'), '29B1');

const payload = gerarPixCopiaECola({
  chave: '05342752302',
  titular: 'Titular Teste',
  cidade: 'Fortaleza',
  valor: 5,
  txid: 'RIF12345',
});

// O CRC final deve bater com o restante do código.
const semCrc = payload.slice(0, -4);
assert.equal(payload.slice(-4), crc16(semCrc));
assert.ok(semCrc.endsWith('6304'));

// Campos principais no lugar certo.
assert.ok(payload.startsWith('000201'));
assert.ok(payload.includes('0014br.gov.bcb.pix'));
assert.ok(payload.includes('0111' + '05342752302'));
assert.ok(payload.includes('5404' + '5.00'));
assert.ok(payload.includes('5802BR'));
assert.ok(payload.includes('6009FORTALEZA'));
assert.ok(payload.includes('0508RIF12345'));

// Valor com centavos e outro txid.
const outro = gerarPixCopiaECola({ chave: '05342752302', titular: 'Ç Ã', cidade: 'São Paulo', valor: 12.5, txid: 'DOA-ab' });
assert.ok(outro.includes('540512.50'));
assert.ok(outro.includes('5903C A'));
assert.equal(outro.slice(-4), crc16(outro.slice(0, -4)));

console.log('Pix e CRC16: todos os testes passaram');
