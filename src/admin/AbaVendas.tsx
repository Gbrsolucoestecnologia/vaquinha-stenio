import { useState, type FormEvent, type ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { mascaraTelefone, numeroPonto, soDigitos, telefoneValido } from '../lib/format';
import { erroAmigavel } from '../lib/api';

export function AbaVendas({ onFeito, onErro }: { onFeito: (m: string) => void; onErro: (m: string) => void }) {
  return (
    <div className="grid gap-8">
      <VendaRifa onFeito={onFeito} onErro={onErro} />
      <DoacaoManual onFeito={onFeito} onErro={onErro} />
    </div>
  );
}

function VendaRifa({ onFeito, onErro }: { onFeito: (m: string) => void; onErro: (m: string) => void }) {
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [modo, setModo] = useState<'aleatorio' | 'escolher'>('aleatorio');
  const [quantidade, setQuantidade] = useState(1);
  const [numeros, setNumeros] = useState('');
  const [forma, setForma] = useState<'pix' | 'dinheiro'>('pix');
  const [status, setStatus] = useState<'pago' | 'pendente'>('pago');
  const [obs, setObs] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (nome.trim().length < 2) return onErro('Informe o nome do comprador.');
    if (!telefoneValido(telefone)) return onErro('Informe um WhatsApp válido com DDD.');

    let lista: number[] | null = null;
    if (modo === 'escolher') {
      lista = numeros
        .split(/[\s,;]+/)
        .filter(Boolean)
        .map(Number);
      if (lista.length === 0 || lista.some((n) => !Number.isInteger(n) || n < 1 || n > 400)) {
        return onErro('Digite os números de 1 a 400, separados por vírgula.');
      }
    } else if (quantidade < 1) {
      return onErro('A quantidade deve ser pelo menos 1.');
    }

    setEnviando(true);
    const { data, error } = await supabase.rpc('admin_incluir_venda', {
      p_nome: nome.trim(),
      p_telefone: soDigitos(telefone),
      p_numeros: lista,
      p_quantidade: modo === 'aleatorio' ? quantidade : null,
      p_forma: forma,
      p_status: status,
      p_observacao: obs,
    });
    setEnviando(false);
    if (error) {
      const m = error.message.match(/PONTO_INDISPONIVEL:([\d,]*)/);
      return onErro(
        m
          ? `Pontos já ocupados: ${m[1].split(',').filter(Boolean).map((n) => numeroPonto(Number(n))).join(', ')}.`
          : erroAmigavel(error),
      );
    }
    const r = data as { codigo: string; numeros: number[] };
    onFeito(`Venda lançada (${r.codigo}): pontos ${r.numeros.map(numeroPonto).join(', ')}.`);
    setNome('');
    setTelefone('');
    setNumeros('');
    setObs('');
  }

  return (
    <form onSubmit={enviar} className="grid gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
      <h2 className="text-lg font-bold">Incluir venda da rifa</h2>
      <p className="text-sm text-slate-600">Use para vendas feitas fora do site. Os pontos são marcados na hora.</p>

      <Campo rotulo="Nome do comprador">
        <input value={nome} onChange={(e) => setNome(e.target.value)} className="min-h-12 rounded-xl border border-slate-300 px-3 text-base" />
      </Campo>
      <Campo rotulo="WhatsApp com DDD">
        <input value={telefone} onChange={(e) => setTelefone(mascaraTelefone(e.target.value))} inputMode="tel" className="min-h-12 rounded-xl border border-slate-300 px-3 text-base" />
      </Campo>

      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setModo('aleatorio')} aria-pressed={modo === 'aleatorio'} className={`min-h-12 rounded-xl border-2 font-semibold ${modo === 'aleatorio' ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-slate-300'}`}>
          Pontos aleatórios
        </button>
        <button type="button" onClick={() => setModo('escolher')} aria-pressed={modo === 'escolher'} className={`min-h-12 rounded-xl border-2 font-semibold ${modo === 'escolher' ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-slate-300'}`}>
          Escolher números
        </button>
      </div>

      {modo === 'aleatorio' ? (
        <Campo rotulo="Quantidade de pontos">
          <input type="number" min={1} value={quantidade} onChange={(e) => setQuantidade(Number(e.target.value))} className="min-h-12 rounded-xl border border-slate-300 px-3 text-base" />
        </Campo>
      ) : (
        <Campo rotulo="Números (ex.: 5, 12, 40)">
          <input value={numeros} onChange={(e) => setNumeros(e.target.value)} inputMode="numeric" className="min-h-12 rounded-xl border border-slate-300 px-3 text-base" />
        </Campo>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Campo rotulo="Forma de pagamento">
          <select value={forma} onChange={(e) => setForma(e.target.value as 'pix' | 'dinheiro')} className="min-h-12 rounded-xl border border-slate-300 px-3 text-base">
            <option value="pix">Pix</option>
            <option value="dinheiro">Dinheiro</option>
          </select>
        </Campo>
        <Campo rotulo="Situação">
          <select value={status} onChange={(e) => setStatus(e.target.value as 'pago' | 'pendente')} className="min-h-12 rounded-xl border border-slate-300 px-3 text-base">
            <option value="pago">Pago</option>
            <option value="pendente">Pendente</option>
          </select>
        </Campo>
      </div>

      <Campo rotulo="Observação (opcional)">
        <input value={obs} onChange={(e) => setObs(e.target.value)} className="min-h-12 rounded-xl border border-slate-300 px-3 text-base" />
      </Campo>

      <button type="submit" disabled={enviando} className="min-h-12 rounded-xl bg-emerald-700 font-bold text-white disabled:opacity-60">
        {enviando ? 'Lançando…' : 'Lançar venda'}
      </button>
    </form>
  );
}

function DoacaoManual({ onFeito, onErro }: { onFeito: (m: string) => void; onErro: (m: string) => void }) {
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [valor, setValor] = useState('');
  const [forma, setForma] = useState<'pix' | 'dinheiro'>('pix');
  const [status, setStatus] = useState<'pago' | 'pendente'>('pago');
  const [anonimo, setAnonimo] = useState(false);
  const [obs, setObs] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const v = Number(valor.replace(',', '.'));
    if (nome.trim().length < 2) return onErro('Informe o nome do doador.');
    if (!telefoneValido(telefone)) return onErro('Informe um WhatsApp válido com DDD.');
    if (!(v >= 1)) return onErro('Informe um valor de R$ 1,00 ou mais.');

    const codigo = 'DOA-' + Math.random().toString(36).slice(2, 8).toUpperCase();
    setEnviando(true);
    const { error } = await supabase.from('doacoes').insert({
      codigo,
      nome: nome.trim(),
      telefone: soDigitos(telefone),
      valor: Math.round(v * 100) / 100,
      anonimo,
      status,
      origem: 'manual',
      forma_pagamento: forma,
      observacao: obs,
      pago_em: status === 'pago' ? new Date().toISOString() : null,
    });
    setEnviando(false);
    if (error) return onErro('Não foi possível lançar a doação.');
    onFeito(`Doação lançada (${codigo}).`);
    setNome('');
    setTelefone('');
    setValor('');
    setObs('');
    setAnonimo(false);
  }

  return (
    <form onSubmit={enviar} className="grid gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
      <h2 className="text-lg font-bold">Incluir doação</h2>
      <p className="text-sm text-slate-600">Doação lançada aqui não gera ponto na rifa.</p>

      <Campo rotulo="Nome do doador">
        <input value={nome} onChange={(e) => setNome(e.target.value)} className="min-h-12 rounded-xl border border-slate-300 px-3 text-base" />
      </Campo>
      <Campo rotulo="WhatsApp com DDD">
        <input value={telefone} onChange={(e) => setTelefone(mascaraTelefone(e.target.value))} inputMode="tel" className="min-h-12 rounded-xl border border-slate-300 px-3 text-base" />
      </Campo>
      <Campo rotulo="Valor (R$)">
        <input value={valor} onChange={(e) => setValor(e.target.value)} inputMode="decimal" placeholder="Ex.: 50" className="min-h-12 rounded-xl border border-slate-300 px-3 text-base" />
      </Campo>
      <div className="grid grid-cols-2 gap-2">
        <Campo rotulo="Forma">
          <select value={forma} onChange={(e) => setForma(e.target.value as 'pix' | 'dinheiro')} className="min-h-12 rounded-xl border border-slate-300 px-3 text-base">
            <option value="pix">Pix</option>
            <option value="dinheiro">Dinheiro</option>
          </select>
        </Campo>
        <Campo rotulo="Situação">
          <select value={status} onChange={(e) => setStatus(e.target.value as 'pago' | 'pendente')} className="min-h-12 rounded-xl border border-slate-300 px-3 text-base">
            <option value="pago">Pago</option>
            <option value="pendente">Pendente</option>
          </select>
        </Campo>
      </div>
      <label className="flex min-h-11 items-center gap-2 text-base">
        <input type="checkbox" checked={anonimo} onChange={(e) => setAnonimo(e.target.checked)} className="h-5 w-5" />
        Doação anônima
      </label>
      <Campo rotulo="Observação (opcional)">
        <input value={obs} onChange={(e) => setObs(e.target.value)} className="min-h-12 rounded-xl border border-slate-300 px-3 text-base" />
      </Campo>
      <button type="submit" disabled={enviando} className="min-h-12 rounded-xl bg-rose-600 font-bold text-white disabled:opacity-60">
        {enviando ? 'Lançando…' : 'Lançar doação'}
      </button>
    </form>
  );
}

function Campo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <label className="grid gap-1 text-sm font-medium text-slate-700">
      {rotulo}
      {children}
    </label>
  );
}
