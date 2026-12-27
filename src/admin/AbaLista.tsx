import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Doacao, Reserva } from '../lib/types';
import { brl, dataHora, linhaStatus, mascaraTelefone, numeroPonto, soDigitos } from '../lib/format';
import { linkWhatsApp } from '../lib/mensagens';
import { baixarCsv } from '../lib/csv';

type Item =
  | { tipo: 'rifa'; dado: Reserva }
  | { tipo: 'doacao'; dado: Doacao };

const STATUS_OPCOES = ['todos', 'pendente', 'pago', 'cancelado', 'expirado'] as const;

export function AbaLista({ versao, onAtualizar, onMsg }: { versao: number; onAtualizar: () => void; onMsg: (m: string) => void }) {
  const [reservas, setReservas] = useState<Reserva[]>([]);
  const [doacoes, setDoacoes] = useState<Doacao[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [status, setStatus] = useState<(typeof STATUS_OPCOES)[number]>('todos');
  const [busca, setBusca] = useState('');
  const [editando, setEditando] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    Promise.all([
      supabase.from('reservas').select('*').order('created_at', { ascending: false }),
      supabase.from('doacoes').select('*').order('created_at', { ascending: false }),
    ]).then(([r, d]) => {
      if (!vivo) return;
      if (r.error || d.error) onMsg('Não foi possível carregar as listas.');
      setReservas((r.data ?? []) as Reserva[]);
      setDoacoes((d.data ?? []) as Doacao[]);
      setCarregando(false);
    });
    return () => {
      vivo = false;
    };
  }, [versao, onMsg]);

  const itens = useMemo<Item[]>(() => {
    const termo = busca.trim().toLowerCase();
    const digitos = soDigitos(busca);
    const lista: Item[] = [
      ...reservas.map((dado): Item => ({ tipo: 'rifa', dado })),
      ...doacoes.map((dado): Item => ({ tipo: 'doacao', dado })),
    ];
    return lista
      .filter((i) => status === 'todos' || i.dado.status === status)
      .filter((i) => {
        if (!termo) return true;
        const d = i.dado;
        const pontos = i.tipo === 'rifa' ? i.dado.numeros.map(numeroPonto).join(' ') : '';
        return (
          d.nome.toLowerCase().includes(termo) ||
          d.codigo.toLowerCase().includes(termo) ||
          (digitos.length > 0 && d.telefone.includes(digitos)) ||
          (pontos && pontos.includes(busca.trim()))
        );
      })
      .sort((a, b) => (a.dado.created_at < b.dado.created_at ? 1 : -1));
  }, [reservas, doacoes, status, busca]);

  async function mudarRifa(r: Reserva, novo: 'pendente' | 'pago' | 'cancelado') {
    const { error } = await supabase.rpc('admin_definir_status_reserva', { p_id: r.id, p_status: novo });
    if (error) return onMsg(textoErro(error.message));
    onMsg(`Reserva ${r.codigo}: ${linhaStatus(novo)}.`);
    onAtualizar();
  }

  async function mudarDoacao(d: Doacao, novo: 'pendente' | 'pago' | 'cancelado') {
    const { error } = await supabase
      .from('doacoes')
      .update({ status: novo, pago_em: novo === 'pago' ? new Date().toISOString() : null })
      .eq('id', d.id);
    if (error) return onMsg('Não foi possível atualizar a doação.');
    onMsg(`Doação ${d.codigo}: ${linhaStatus(novo)}.`);
    onAtualizar();
  }

  async function salvarEdicao(item: Item, campos: { nome: string; telefone: string; observacao: string }) {
    const tabela = item.tipo === 'rifa' ? 'reservas' : 'doacoes';
    const telefone = soDigitos(campos.telefone);
    const { error } = await supabase
      .from(tabela)
      .update({ nome: campos.nome.trim(), telefone, observacao: campos.observacao })
      .eq('id', item.dado.id);
    if (error) return onMsg('Não foi possível salvar. Confira nome e WhatsApp (com DDD).');
    setEditando(null);
    onMsg('Dados salvos.');
    onAtualizar();
  }

  function exportar() {
    const linhas: (string | number | null)[][] = [
      ['tipo', 'codigo', 'nome', 'telefone', 'pontos', 'valor', 'status', 'origem', 'forma', 'criado_em', 'pago_em', 'observacao'],
    ];
    itens.forEach(({ tipo, dado }) => {
      if (tipo === 'rifa') {
        const r = dado as Reserva;
        linhas.push(['rifa', r.codigo, r.nome, r.telefone, r.numeros.map(numeroPonto).join(' '), r.valor, linhaStatus(r.status), r.origem, r.forma_pagamento, dataHora(r.created_at), dataHora(r.pago_em), r.observacao]);
      } else {
        const d = dado as Doacao;
        linhas.push(['doacao', d.codigo, d.nome, d.telefone, '', d.valor, linhaStatus(d.status), d.origem, d.forma_pagamento, dataHora(d.created_at), dataHora(d.pago_em), d.observacao]);
      }
    });
    baixarCsv(`lista-filtrada-${new Date().toISOString().slice(0, 10)}`, linhas);
  }

  if (carregando) return <p className="text-slate-600">Carregando…</p>;

  return (
    <div className="grid gap-3">
      <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar por nome, telefone, ponto ou código"
          className="min-h-12 rounded-xl border border-slate-300 px-4 text-base"
        />
        <select value={status} onChange={(e) => setStatus(e.target.value as (typeof STATUS_OPCOES)[number])} className="min-h-12 rounded-xl border border-slate-300 px-3 text-base">
          {STATUS_OPCOES.map((s) => (
            <option key={s} value={s}>
              {s === 'todos' ? 'Todos os status' : linhaStatus(s)}
            </option>
          ))}
        </select>
        <button type="button" onClick={exportar} className="min-h-12 rounded-xl border-2 border-emerald-700 px-4 font-semibold text-emerald-800">
          CSV
        </button>
      </div>

      <p className="text-sm text-slate-600">{itens.length} registro(s)</p>

      {itens.map((item) => (
        <Cartao
          key={`${item.tipo}-${item.dado.id}`}
          item={item}
          editando={editando === item.dado.id}
          onEditar={() => setEditando(editando === item.dado.id ? null : item.dado.id)}
          onSalvar={(c) => salvarEdicao(item, c)}
          onMudar={(novo) => (item.tipo === 'rifa' ? mudarRifa(item.dado as Reserva, novo) : mudarDoacao(item.dado as Doacao, novo))}
        />
      ))}
      {itens.length === 0 && <p className="rounded-xl bg-white p-4 text-center text-slate-600 ring-1 ring-slate-200">Nada encontrado.</p>}
    </div>
  );
}

function Cartao({
  item,
  editando,
  onEditar,
  onSalvar,
  onMudar,
}: {
  item: Item;
  editando: boolean;
  onEditar: () => void;
  onSalvar: (c: { nome: string; telefone: string; observacao: string }) => void;
  onMudar: (novo: 'pendente' | 'pago' | 'cancelado') => void;
}) {
  const d = item.dado;
  const ehRifa = item.tipo === 'rifa';
  const [nome, setNome] = useState(d.nome);
  const [telefone, setTelefone] = useState(mascaraTelefone(d.telefone));
  const [observacao, setObservacao] = useState(d.observacao);
  const r = ehRifa ? (d as Reserva) : null;
  const pago = d.status === 'pago';
  const cancelado = d.status === 'cancelado' || d.status === 'expirado';

  return (
    <article className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-md px-2 py-0.5 text-xs font-bold ${ehRifa ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
          {ehRifa ? 'Rifa' : 'Doação'}
        </span>
        <span className={`rounded-md px-2 py-0.5 text-xs font-bold ${pago ? 'bg-emerald-600 text-white' : cancelado ? 'bg-slate-200 text-slate-700' : 'bg-amber-100 text-amber-800'}`}>
          {linhaStatus(d.status)}
        </span>
        {d.origem === 'manual' && <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700">Lançado no painel</span>}
        <span className="ml-auto font-mono text-xs text-slate-500">{d.codigo}</span>
      </div>

      <p className="mt-2 text-lg font-bold">{d.nome}</p>
      <p className="text-sm text-slate-600">
        {mascaraTelefone(d.telefone)} ·{' '}
        <a href={linkWhatsApp(`55${d.telefone}`, '')} target="_blank" rel="noopener noreferrer" className="font-medium text-green-700 underline">
          WhatsApp
        </a>
      </p>
      {r && <p className="mt-1 text-sm text-slate-700">Pontos: {r.numeros.map(numeroPonto).join(', ')}</p>}
      {!ehRifa && (d as Doacao).anonimo && <p className="text-xs text-slate-500">Doação anônima (o nome aparece só aqui)</p>}
      <p className="mt-1 text-base font-semibold">{brl(d.valor)}</p>
      <p className="text-xs text-slate-500">Criado em {dataHora(d.created_at)}{d.pago_em ? ` · pago em ${dataHora(d.pago_em)}` : ''}</p>
      {d.observacao && <p className="mt-1 text-sm text-slate-600">Obs.: {d.observacao}</p>}

      {editando && (
        <div className="mt-3 grid gap-2 rounded-xl bg-slate-50 p-3">
          <input value={nome} onChange={(e) => setNome(e.target.value)} className="min-h-11 rounded-lg border border-slate-300 px-3" placeholder="Nome" />
          <input value={telefone} onChange={(e) => setTelefone(mascaraTelefone(e.target.value))} className="min-h-11 rounded-lg border border-slate-300 px-3" placeholder="WhatsApp" inputMode="tel" />
          <input value={observacao} onChange={(e) => setObservacao(e.target.value)} className="min-h-11 rounded-lg border border-slate-300 px-3" placeholder="Observação" />
          <button type="button" onClick={() => onSalvar({ nome, telefone, observacao })} className="min-h-11 rounded-lg bg-slate-800 font-semibold text-white">
            Salvar dados
          </button>
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {!pago && (
          <button type="button" onClick={() => onMudar('pago')} className="min-h-11 rounded-lg bg-emerald-600 px-3 text-sm font-semibold text-white">
            Confirmar pagamento
          </button>
        )}
        {pago && (
          <button type="button" onClick={() => onMudar('pendente')} className="min-h-11 rounded-lg bg-amber-500 px-3 text-sm font-semibold text-white">
            Desfazer confirmação
          </button>
        )}
        {!cancelado && (
          <button type="button" onClick={() => onMudar('cancelado')} className="min-h-11 rounded-lg border-2 border-red-600 px-3 text-sm font-semibold text-red-700">
            Cancelar{ehRifa ? ' e liberar pontos' : ''}
          </button>
        )}
        {cancelado && ehRifa && (
          <button type="button" onClick={() => onMudar('pendente')} className="min-h-11 rounded-lg border-2 border-slate-600 px-3 text-sm font-semibold text-slate-700">
            Reabrir
          </button>
        )}
        <button type="button" onClick={onEditar} className="min-h-11 rounded-lg border-2 border-slate-300 px-3 text-sm font-semibold text-slate-700">
          {editando ? 'Fechar edição' : 'Editar'}
        </button>
      </div>
    </article>
  );
}

function textoErro(msg: string): string {
  if (msg.includes('PONTOS_OCUPADOS')) return 'Não dá para reabrir: algum desses pontos já foi vendido para outra pessoa.';
  if (msg.includes('PONTO_NAO_PAGO')) return 'Esse ponto não está pago.';
  return 'Não foi possível atualizar agora.';
}
