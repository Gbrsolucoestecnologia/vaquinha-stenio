// Testa o schema e as regras de reserva com Postgres real (PGlite).
// Uso: node scripts/test-db.ts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();

// Stubs do que o Supabase já fornece: schemas auth e storage e os papéis anon/authenticated.
await db.exec(`
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text);
  create role anon nologin;
  create role authenticated nologin;
  grant usage on schema public, auth, storage to anon, authenticated;
`);
await db.exec(readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8'));
await db.exec(`
  grant select, insert, update, delete on all tables in schema public to authenticated;
  grant select on all tables in schema public to anon;
  grant select, insert, update, delete on storage.objects to authenticated;
  grant select on storage.objects to anon;
  grant select, insert on storage.buckets to authenticated;
`);

const ADMIN = '11111111-1111-1111-1111-111111111111';
await db.exec(`insert into auth.users (id) values ('${ADMIN}')`);
await db.exec(`insert into admins (user_id) values ('${ADMIN}')`);

// Executa uma chamada como um papel (anon ou authenticated) e devolve as linhas, ou o erro.
async function como(papel: 'anon' | 'authenticated', sql: string, params: unknown[] = [], sub?: string) {
  await db.exec(`set role ${papel}`);
  if (sub) await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [sub]);
  else await db.query(`select set_config('request.jwt.claim.sub', '', false)`);
  try {
    return (await db.query(sql, params)).rows;
  } catch (e) {
    throw new Error((e as Error).message);
  } finally {
    await db.exec('reset role');
  }
}
const anon = (sql: string, params: unknown[] = []) => como('anon', sql, params);
const admin = (sql: string, params: unknown[] = []) => como('authenticated', sql, params, ADMIN);

async function erro(promessa: Promise<unknown>): Promise<string> {
  try {
    await promessa;
  } catch (e) {
    return (e as Error).message;
  }
  throw new Error('esperava erro, mas a chamada passou');
}

// ---------- 1. Reserva dos pontos escolhidos ----------
const r1 = await anon(`select reservar($1, $2, $3::int[], null) as j`, ['Maria Silva', '(85) 98765-4321', [5, 6, 7]]);
const j1 = r1[0].j as { codigo: string; total: string; numeros: number[]; expira_em: string };
assert.deepEqual(j1.numeros, [5, 6, 7]);
assert.equal(Number(j1.total), 15);
assert.ok(j1.codigo.startsWith('RIF-'));
assert.ok(j1.expira_em, 'reserva do site precisa de prazo');
console.log('ok: reserva de 3 pontos, total calculado no servidor');

// ---------- 2. Ponto já ocupado é recusado e nada fica preso ----------
const msg = await erro(anon(`select reservar($1, $2, $3::int[], null)`, ['João Souza', '85991112222', [7, 8]]));
assert.match(msg, /PONTO_INDISPONIVEL:7/);
const aindaLivre = await anon(`select situacao from board() where ponto = 8`);
assert.equal(aindaLivre[0].situacao, 'disponivel', 'ponto 8 não pode ficar preso numa reserva que falhou');
console.log('ok: ponto ocupado recusado, reserva falha não prende pontos');

// ---------- 3. Mapa público só mostra situação ----------
const mapa = await anon(`select * from board() order by ponto`);
assert.equal(mapa.length, 400);
assert.equal(mapa[4].situacao, 'reservado');
assert.equal(mapa[5].situacao, 'reservado'); // ponto 6 é da Maria
assert.equal(mapa[7].situacao, 'disponivel'); // ponto 8 ficou livre
assert.deepEqual(Object.keys(mapa[0]).sort(), ['ponto', 'situacao']);
console.log('ok: mapa público com 400 pontos, só número e situação');

// ---------- 4. Sem acesso direto do visitante ----------
// No Supabase o anon tem permissão de tabela, e quem bloqueia é o RLS: sem política, nada aparece.
assert.equal((await anon(`select nome, telefone from reservas`)).length, 0);
assert.equal((await anon(`select * from pontos`)).length, 0);
assert.equal((await anon(`select * from doacoes`)).length, 0);
console.log('ok: visitante não lê reservas, pontos nem doações (RLS)');

// ---------- 5. Validações ----------
assert.match(await erro(anon(`select reservar('A', '85999990000', '{1}'::int[], null)`)), /NOME_INVALIDO/);
assert.match(await erro(anon(`select reservar('Ana', '123', '{1}'::int[], null)`)), /TELEFONE_INVALIDO/);
assert.match(await erro(anon(`select reservar('Ana', '85999990000', '{0}'::int[], null)`)), /NUMERO_INVALIDO/);
assert.match(await erro(anon(`select reservar('Ana', '85999990000', null, 0)`)), /QUANTIDADE_INVALIDA/);
assert.match(await erro(anon(`select registrar_doacao('Ana', '85999990000', 0.5, false)`)), /VALOR_INVALIDO/);
console.log('ok: validação de nome, telefone, números e valores');

// ---------- 6. Escolha aleatória (venda manual do painel) ----------
const venda = await admin(`select admin_incluir_venda($1, $2, null, 4, 'dinheiro', 'pago', '') as j`, ['Carlos Lima', '85977776666']);
const jv = venda[0].j as { numeros: number[]; total: string; codigo: string };
assert.equal(jv.numeros.length, 4);
assert.equal(Number(jv.total), 20);
assert.ok(jv.codigo.startsWith('MAN-'));
const sorteados = jv.numeros;
assert.ok(sorteados.every((n) => n !== 5 && n !== 6 && n !== 7), 'sorteio não pode pegar pontos já reservados');
console.log('ok: venda manual com pontos aleatórios livres');

// ---------- 7. Pagamento confirmado aparece nos totais ----------
const idReserva = (await admin(`select id from reservas where codigo = $1`, [j1.codigo]))[0].id;
await admin(`select admin_definir_status_reserva($1, 'pago')`, [idReserva]);
let totais = (await anon(`select totais() as t`))[0].t as { arrecadado: string; pontos_vendidos: number; pontos_reservados: number };
assert.equal(Number(totais.arrecadado), 35, 'R$ 15 (reserva confirmada) + R$ 20 (venda manual)');
assert.equal(totais.pontos_vendidos, 7);
assert.equal(totais.pontos_reservados, 0);
console.log('ok: pagamento confirmado entra no total arrecadado');

// ---------- 8. Doação: não dá ponto e só conta quando paga ----------
const doacao = await anon(`select registrar_doacao($1, $2, 50, true) as j`, ['Ana Paula', '85988887777']);
assert.equal(Number((doacao[0].j as { valor: string }).valor), 50);
const pendentes = await anon(`select totais() as t`);
assert.equal(Number((pendentes[0].t as { arrecadado: string }).arrecadado), 35, 'doação pendente não entra no arrecadado');
await admin(`update doacoes set status = 'pago', pago_em = now() where codigo = (select codigo from doacoes limit 1)`);
totais = (await anon(`select totais() as t`))[0].t as { arrecadado: string };
assert.equal(Number(totais.arrecadado), 85, 'doação paga entra no arrecadado');
// 3 pontos da reserva paga + 4 da venda manual = 7 ocupados; doação não ocupa ponto
const pontosLivres = await admin(`select count(*)::int as n from pontos where reserva_id is null`);
assert.equal(pontosLivres[0].n, 393);
console.log('ok: doação não ocupa ponto na rifa');

// ---------- 9. Expiração libera os pontos ----------
await db.exec(`update reservas set expira_em = now() - interval '1 minute' where codigo = '${j1.codigo}' and status = 'pendente'`);
// j1 está paga: a expiração não deve mexer nela
const pagaAindaTem = await anon(`select situacao from board() where ponto = 5`);
assert.equal(pagaAindaTem[0].situacao, 'pago', 'reserva paga nunca expira');

const r2 = await anon(`select reservar($1, $2, $3::int[], null) as j`, ['Pedro Alves', '85966665555', [100, 101]]);
const j2 = r2[0].j as { codigo: string };
await db.exec(`update reservas set expira_em = now() - interval '1 minute' where codigo = '${j2.codigo}'`);
const liberado = await anon(`select situacao from board() where ponto = 100`);
assert.equal(liberado[0].situacao, 'disponivel', 'reserva vencida libera os pontos');
console.log('ok: reserva paga não expira; reserva vencida libera pontos');

// ---------- 10. Cancelar libera e reabrir exige pontos livres ----------
const idR2 = (await admin(`select id from reservas where codigo = $1`, [j2.codigo]))[0].id;
assert.equal((await admin(`select status from reservas where id = $1`, [idR2]))[0].status, 'expirado');
await admin(`select admin_definir_status_reserva($1, 'pendente')`, [idR2]);
const reabertaSemPontos = await admin(`select situacao from board() where ponto = 100`);
assert.equal(reabertaSemPontos[0].situacao, 'reservado', 'reabrir devolve os mesmos pontos');
await admin(`select admin_definir_status_reserva($1, 'cancelado')`, [idR2]);
const soltou = await anon(`select situacao from board() where ponto = 101`);
assert.equal(soltou[0].situacao, 'disponivel');

// outra pessoa pega o 100; reabrir a reserva cancelada tem que falhar
await anon(`select reservar($1, $2, $3::int[], null)`, ['Lucia Nunes', '85955554444', [100]]);
const reabrir = await erro(admin(`select admin_definir_status_reserva($1, 'pendente')`, [idR2]));
assert.match(reabrir, /PONTOS_OCUPADOS/);
console.log('ok: cancelar libera pontos; reabrir falha se já foram vendidos');

// ---------- 11. Sorteio só aceita ponto pago ----------
await admin(`select admin_sortear(5)`); // ponto 5 é de reserva paga
const ganhador = await admin(`select ganhador_numero from settings where id = 1`);
assert.equal(ganhador[0].ganhador_numero, 5);
assert.match(await erro(admin(`select admin_sortear(100)`)), /PONTO_NAO_PAGO/, 'ponto 100 está pendente');
assert.match(await erro(admin(`select admin_sortear(399)`)), /PONTO_NAO_PAGO/, 'ponto 399 está livre');
console.log('ok: sorteio aceita só ponto pago');

// ---------- 12. Painel só para administradores ----------
assert.match(await erro(anon(`select admin_resumo()`)), /permission denied/);
assert.match(await erro(como('authenticated', `select admin_resumo()`, [], '22222222-2222-2222-2222-222222222222')), /NAO_AUTORIZADO/);
console.log('ok: painel recusa quem não é administrador');

const resumo = await admin(`select admin_resumo() as r`);
console.log('\nResumo do painel:', JSON.stringify(resumo[0].r));
console.log('\nTodos os testes de banco passaram.');
await db.close();
