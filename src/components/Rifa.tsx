import { useMemo, useState } from 'react';
import type { PontoMapa } from '../lib/types';
import { numeroPonto } from '../lib/format';

interface Props {
  mapa: PontoMapa[];
  selecionados: Set<number>;
  onChange: (novo: Set<number>) => void;
}

const estilo = {
  disponivel: 'border-emerald-500 bg-white text-emerald-800 hover:bg-emerald-50',
  selecionado: 'border-emerald-700 bg-emerald-600 text-white',
  reservado: 'border-amber-400 bg-amber-100 text-amber-800',
  pago: 'border-slate-400 bg-slate-300 text-slate-600 line-through',
} as const;

export function Rifa({ mapa, selecionados, onChange }: Props) {
  const [busca, setBusca] = useState('');
  const [soDisponiveis, setSoDisponiveis] = useState(false);
  const [quantidade, setQuantidade] = useState(1);
  const [aviso, setAviso] = useState('');

  const livres = useMemo(() => mapa.filter((p) => p.situacao === 'disponivel').map((p) => p.ponto), [mapa]);

  const visiveis = useMemo(() => {
    const termo = busca.replace(/\D/g, '');
    return mapa.filter((p) => {
      if (soDisponiveis && p.situacao !== 'disponivel') return false;
      if (termo && !String(p.ponto).padStart(3, '0').includes(termo)) return false;
      return true;
    });
  }, [mapa, busca, soDisponiveis]);

  function alternar(ponto: PontoMapa) {
    if (ponto.situacao !== 'disponivel') return;
    const novo = new Set(selecionados);
    if (novo.has(ponto.ponto)) novo.delete(ponto.ponto);
    else novo.add(ponto.ponto);
    setAviso('');
    onChange(novo);
  }

  function escolherParaMim() {
    const candidatos = livres.filter((n) => !selecionados.has(n));
    if (candidatos.length === 0) {
      setAviso('Não há mais pontos livres.');
      return;
    }
    const q = Math.max(1, Math.min(quantidade, candidatos.length));
    const embaralhados = [...candidatos].sort(() => Math.random() - 0.5).slice(0, q);
    onChange(new Set([...selecionados, ...embaralhados]));
    setAviso(
      q < quantidade
        ? `Só havia ${q} ponto(s) livre(s). Os pontos foram escolhidos para você.`
        : `${q} ponto(s) escolhido(s) para você.`,
    );
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2 text-xs sm:text-sm">
        <Legenda cor="bg-white border-emerald-500" texto="Disponível" />
        <Legenda cor="bg-emerald-600 border-emerald-700" texto="Selecionado" />
        <Legenda cor="bg-amber-100 border-amber-400" texto="Reservado" />
        <Legenda cor="bg-slate-300 border-slate-400" texto="Pago" />
      </div>

      <div className="mt-4 grid gap-3 rounded-2xl bg-slate-50 p-3">
        <input
          inputMode="numeric"
          placeholder="Buscar número (ex.: 25)"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className="min-h-12 w-full rounded-xl border border-slate-300 px-4 text-base"
        />
        <label className="flex min-h-11 items-center gap-2 text-base text-slate-700">
          <input
            type="checkbox"
            checked={soDisponiveis}
            onChange={(e) => setSoDisponiveis(e.target.checked)}
            className="h-5 w-5"
          />
          Mostrar só os disponíveis
        </label>
        <div className="flex gap-2">
          <input
            type="number"
            min={1}
            max={Math.max(1, livres.length)}
            value={quantidade}
            onChange={(e) => setQuantidade(Number(e.target.value) || 1)}
            className="min-h-12 w-24 rounded-xl border border-slate-300 px-3 text-base"
            aria-label="Quantidade de pontos"
          />
          <button
            type="button"
            onClick={escolherParaMim}
            className="min-h-12 flex-1 rounded-xl bg-amber-500 px-4 font-semibold text-white active:scale-[0.99]"
          >
            Escolher para mim
          </button>
        </div>
        {selecionados.size > 0 && (
          <button
            type="button"
            onClick={() => {
              setAviso('');
              onChange(new Set());
            }}
            className="min-h-11 text-sm font-medium text-slate-600 underline"
          >
            Limpar seleção ({selecionados.size})
          </button>
        )}
        {aviso && <p className="text-sm text-emerald-800">{aviso}</p>}
      </div>

      <div className="mt-4 grid grid-cols-8 gap-1.5 sm:grid-cols-10 md:grid-cols-14">
        {visiveis.map((p) => {
          const marcado = selecionados.has(p.ponto);
          const classe = marcado ? estilo.selecionado : estilo[p.situacao];
          return (
            <button
              key={p.ponto}
              type="button"
              onClick={() => alternar(p)}
              disabled={p.situacao !== 'disponivel'}
              aria-pressed={marcado}
              aria-label={`Ponto ${numeroPonto(p.ponto)}, ${marcado ? 'selecionado' : p.situacao}`}
              className={`min-h-10 rounded-lg border-2 text-xs font-bold tabular-nums transition sm:text-sm ${classe} ${
                p.situacao !== 'disponivel' ? 'cursor-not-allowed' : ''
              }`}
            >
              {numeroPonto(p.ponto)}
            </button>
          );
        })}
      </div>
      {visiveis.length === 0 && <p className="mt-4 text-center text-slate-600">Nenhum ponto encontrado.</p>}
    </div>
  );
}

function Legenda({ cor, texto }: { cor: string; texto: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`inline-block h-4 w-4 rounded border-2 ${cor}`} />
      {texto}
    </span>
  );
}
