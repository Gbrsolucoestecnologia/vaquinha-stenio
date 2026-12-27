import { brl } from '../lib/format';
import type { Configuracoes, Totais } from '../lib/types';

export function Progresso({ totais, config }: { totais: Totais; config: Configuracoes }) {
  const meta = config.meta;
  const pct = meta && meta > 0 ? Math.min(100, (totais.arrecadado / meta) * 100) : 0;

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200" aria-label="Andamento da campanha">
      <p className="text-sm text-slate-600">Arrecadado (pagamentos confirmados)</p>
      <p className="text-3xl font-extrabold text-emerald-700">{brl(totais.arrecadado)}</p>
      <p className="text-sm text-slate-600">
        {meta ? `Meta: ${brl(meta)}` : 'Meta a definir'}
      </p>

      <div className="mt-3 h-4 w-full overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-slate-50 p-2">
          <dt className="text-xs text-slate-600">Vendidos</dt>
          <dd className="text-xl font-bold text-slate-900">{totais.pontos_vendidos}</dd>
        </div>
        <div className="rounded-xl bg-slate-50 p-2">
          <dt className="text-xs text-slate-600">Reservados</dt>
          <dd className="text-xl font-bold text-slate-900">{totais.pontos_reservados}</dd>
        </div>
        <div className="rounded-xl bg-slate-50 p-2">
          <dt className="text-xs text-slate-600">Disponíveis</dt>
          <dd className="text-xl font-bold text-slate-900">{totais.pontos_disponiveis}</dd>
        </div>
      </dl>
    </section>
  );
}
