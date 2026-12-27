import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Configuracoes, Doacao, ResumoAdmin, Reserva } from '../lib/types';
import { brl, dataHora, linhaStatus, numeroPonto } from '../lib/format';
import { baixarCsv } from '../lib/csv';

export function AbaResumo({ versao, onErro }: { versao: number; onErro: (m: string) => void }) {
  const [r, setR] = useState<ResumoAdmin | null>(null);
  const [cfg, setCfg] = useState<Configuracoes | null>(null);

  useEffect(() => {
    Promise.all([supabase.rpc('admin_resumo'), supabase.from('settings').select('*').eq('id', 1).single()]).then(([res, set]) => {
      if (res.error) onErro('Não foi possível carregar o resumo.');
      else setR(res.data as ResumoAdmin);
      if (set.data) setCfg(set.data as Configuracoes);
    });
  }, [versao, onErro]);

  async function exportarTudo() {
    const [rs, ds] = await Promise.all([
      supabase.from('reservas').select('*').order('created_at'),
      supabase.from('doacoes').select('*').order('created_at'),
    ]);
    if (rs.error || ds.error) return onErro('Não foi possível exportar.');
    const linhas: (string | number | null)[][] = [
      ['tipo', 'codigo', 'nome', 'telefone', 'pontos', 'quantidade', 'valor', 'status', 'origem', 'forma', 'anonimo', 'criado_em', 'pago_em', 'observacao'],
    ];
    (rs.data as Reserva[]).forEach((x) =>
      linhas.push(['rifa', x.codigo, x.nome, x.telefone, x.numeros.map(numeroPonto).join(' '), x.quantidade, x.valor, linhaStatus(x.status), x.origem, x.forma_pagamento, '', dataHora(x.created_at), dataHora(x.pago_em), x.observacao]),
    );
    (ds.data as Doacao[]).forEach((x) =>
      linhas.push(['doacao', x.codigo, x.nome, x.telefone, '', '', x.valor, linhaStatus(x.status), x.origem, x.forma_pagamento, x.anonimo ? 'sim' : 'não', dataHora(x.created_at), dataHora(x.pago_em), x.observacao]),
    );
    baixarCsv(`rifa-e-doacoes-${new Date().toISOString().slice(0, 10)}`, linhas);
  }

  const pendencias: string[] = [];
  if (cfg) {
    if (cfg.meta === null) pendencias.push('Meta da campanha');
    if (cfg.premio_modelo.includes('DEFINIR')) pendencias.push('Modelo do relógio');
    if (cfg.sorteio_descricao.includes('DEFINIR')) pendencias.push('Data e forma do sorteio');
    if (cfg.pix_titular.includes('DEFINIR')) pendencias.push('Nome do titular do Pix');
    if (cfg.pix_cidade.includes('DEFINIR')) pendencias.push('Cidade do titular do Pix');
  }

  if (!r) return <p className="text-slate-600">Carregando resumo…</p>;

  return (
    <div className="grid gap-4">
      {pendencias.length > 0 && (
        <div className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">Falta preencher (aba Configurar):</p>
          <ul className="mt-1 list-disc pl-5">
            {pendencias.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Card titulo="Total confirmado" valor={brl(r.arrecadado)} destaque />
        <Card titulo="Falta para a meta" valor={r.falta_meta === null ? 'Meta a definir' : brl(r.falta_meta)} />
        <Card titulo="Rifa (pagos)" valor={brl(r.rifa_pago)} />
        <Card titulo="Rifa (pendentes)" valor={brl(r.rifa_pendente)} />
        <Card titulo="Doações (pagas)" valor={brl(r.doacoes_pago)} />
        <Card titulo="Doações (pendentes)" valor={brl(r.doacoes_pendente)} />
        <Card titulo="Pontos pagos" valor={String(r.pontos_pagos)} />
        <Card titulo="Pontos reservados" valor={String(r.pontos_reservados)} />
        <Card titulo="Pontos livres" valor={String(r.pontos_livres)} />
        <Card titulo="Meta" valor={r.meta === null ? 'A definir' : brl(r.meta)} />
      </div>

      <button type="button" onClick={exportarTudo} className="min-h-12 rounded-xl border-2 border-emerald-700 font-semibold text-emerald-800">
        Exportar tudo em CSV
      </button>
    </div>
  );
}

function Card({ titulo, valor, destaque }: { titulo: string; valor: string; destaque?: boolean }) {
  return (
    <div className={`rounded-2xl p-4 ring-1 ${destaque ? 'bg-emerald-700 text-white ring-emerald-700' : 'bg-white ring-slate-200'}`}>
      <p className={`text-xs ${destaque ? 'text-emerald-100' : 'text-slate-600'}`}>{titulo}</p>
      <p className="mt-1 text-lg font-bold">{valor}</p>
    </div>
  );
}
