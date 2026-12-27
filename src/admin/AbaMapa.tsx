import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { linhaStatus, mascaraTelefone, numeroPonto } from '../lib/format';

interface DonoPonto {
  id: string;
  nome: string;
  telefone: string;
  codigo: string;
  status: string;
}

interface LinhaPonto {
  numero: number;
  reserva: DonoPonto | null;
}

const COR: Record<string, string> = {
  livre: 'bg-white border-emerald-400 text-emerald-800',
  pendente: 'bg-amber-100 border-amber-400 text-amber-900',
  pago: 'bg-emerald-600 border-emerald-700 text-white',
};

export function AbaMapa({ versao }: { versao: number }) {
  const [pontos, setPontos] = useState<LinhaPonto[]>([]);
  const [escolhido, setEscolhido] = useState<number | null>(null);

  useEffect(() => {
    supabase
      .from('pontos')
      .select('numero, reserva:reservas(id, nome, telefone, codigo, status)')
      .order('numero')
      .then(({ data }) => setPontos((data ?? []) as unknown as LinhaPonto[]));
  }, [versao]);

  const sel = pontos.find((p) => p.numero === escolhido);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2 text-xs sm:text-sm">
        <Legenda cor={COR.livre} texto="Livre" />
        <Legenda cor={COR.pendente} texto="Reservado" />
        <Legenda cor={COR.pago} texto="Pago" />
      </div>

      <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-10 md:grid-cols-14">
        {pontos.map((p) => {
          const st = p.reserva?.status;
          const chave = !p.reserva ? 'livre' : st === 'pago' ? 'pago' : 'pendente';
          return (
            <button
              key={p.numero}
              type="button"
              onClick={() => setEscolhido(p.numero)}
              aria-label={`Ponto ${numeroPonto(p.numero)}`}
              className={`min-h-10 rounded-lg border-2 text-xs font-bold tabular-nums sm:text-sm ${COR[chave]} ${escolhido === p.numero ? 'ring-2 ring-slate-900' : ''}`}
            >
              {numeroPonto(p.numero)}
            </button>
          );
        })}
      </div>

      <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        {sel ? (
          sel.reserva ? (
            <>
              <p className="font-bold">
                Ponto {numeroPonto(sel.numero)} · {linhaStatus(sel.reserva.status)}
              </p>
              <p className="mt-1">{sel.reserva.nome}</p>
              <p className="text-sm text-slate-600">{mascaraTelefone(sel.reserva.telefone)}</p>
              <p className="font-mono text-xs text-slate-500">{sel.reserva.codigo}</p>
            </>
          ) : (
            <p>
              Ponto {numeroPonto(sel.numero)}: <strong>livre</strong>.
            </p>
          )
        ) : (
          <p className="text-slate-600">Toque em um ponto para ver quem é o dono.</p>
        )}
      </div>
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
