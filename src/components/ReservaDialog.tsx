import { useState, type FormEvent, type ReactNode } from 'react';
import type { Configuracoes } from '../lib/types';
import { brl, mascaraTelefone, numeroPonto, telefoneValido, dataHora } from '../lib/format';
import { erroAmigavel, reservarPontos, type ReservaCriada } from '../lib/api';
import { linkWhatsApp, mensagemRifa } from '../lib/mensagens';
import { PixBox } from './PixBox';

interface Props {
  numeros: number[];
  config: Configuracoes;
  onFechar: (concluida: boolean) => void;
  onConflito: (ocupados: number[]) => void;
}

export function ReservaDialog({ numeros, config, onFechar, onConflito }: Props) {
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [reserva, setReserva] = useState<ReservaCriada | null>(null);

  const ordenados = [...numeros].sort((a, b) => a - b);
  const total = ordenados.length * config.preco_ponto;

  async function confirmar(e: FormEvent) {
    e.preventDefault();
    setErro('');
    if (nome.trim().length < 2) return setErro('Informe seu nome.');
    if (!telefoneValido(telefone)) return setErro('Informe um WhatsApp válido com DDD.');

    setEnviando(true);
    try {
      const criada = await reservarPontos(nome.trim(), telefone, ordenados);
      setReserva(criada);
      // Salvou no banco; agora abre o WhatsApp com a mensagem pronta.
      const texto = mensagemRifa({ nome: criada.nome, numeros: criada.numeros, total: criada.total, codigo: criada.codigo });
      window.open(linkWhatsApp(config.whatsapp, texto), '_blank', 'noopener');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const m = msg.match(/PONTO_INDISPONIVEL:([\d,]*)/);
      if (m) {
        const ocupados = m[1].split(',').filter(Boolean).map(Number);
        onConflito(ocupados);
      }
      setErro(erroAmigavel(err));
    } finally {
      setEnviando(false);
    }
  }

  if (reserva) {
    const texto = mensagemRifa({ nome: reserva.nome, numeros: reserva.numeros, total: reserva.total, codigo: reserva.codigo });
    return (
      <Casca titulo="Reserva feita!" onFechar={() => onFechar(true)}>
        <p className="text-slate-700">
          Código: <strong className="tracking-wider">{reserva.codigo}</strong>
        </p>
        <p className="mt-1 text-sm text-slate-600">
          Faça o Pix até <strong>{dataHora(reserva.expira_em)}</strong>. Depois da data, os pontos voltam a ficar livres se o pagamento não
          for confirmado.
        </p>
        <div className="mt-4">
          <PixBox
            chave={config.pix_chave}
            titular={config.pix_titular}
            cidade={config.pix_cidade}
            valor={reserva.total}
            codigo={reserva.codigo}
          />
        </div>
        <a
          href={linkWhatsApp(config.whatsapp, texto)}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 flex min-h-12 w-full items-center justify-center rounded-xl bg-green-600 px-4 font-semibold text-white"
        >
          Enviar mensagem no WhatsApp
        </a>
        <p className="mt-2 text-center text-xs text-slate-500">
          Se o WhatsApp não abrir sozinho, use o botão acima. Depois do pagamento, envie o comprovante por lá.
        </p>
      </Casca>
    );
  }

  return (
    <Casca titulo="Confirmar sua reserva" onFechar={() => onFechar(false)}>
      <div className="rounded-xl bg-slate-50 p-3 text-sm">
        <p className="font-semibold text-slate-800">
          {ordenados.length} ponto(s): {ordenados.map(numeroPonto).join(', ')}
        </p>
        <p className="mt-1 text-slate-600">
          {ordenados.length} × {brl(config.preco_ponto)} = <strong className="text-slate-900">{brl(total)}</strong>
        </p>
      </div>

      <form onSubmit={confirmar} className="mt-4 grid gap-3">
        <label className="grid gap-1 text-sm font-medium text-slate-700">
          Seu nome
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            autoComplete="name"
            className="min-h-12 rounded-xl border border-slate-300 px-4 text-base"
            maxLength={80}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium text-slate-700">
          WhatsApp com DDD
          <input
            value={telefone}
            onChange={(e) => setTelefone(mascaraTelefone(e.target.value))}
            inputMode="tel"
            autoComplete="tel"
            placeholder="(85) 99999-9999"
            className="min-h-12 rounded-xl border border-slate-300 px-4 text-base"
          />
        </label>
        {erro && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{erro}</p>}
        <button
          type="submit"
          disabled={enviando}
          className="min-h-12 rounded-xl bg-emerald-600 px-4 font-bold text-white disabled:opacity-60"
        >
          {enviando ? 'Reservando…' : 'Confirmar reserva'}
        </button>
      </form>
    </Casca>
  );
}

function Casca({ titulo, onFechar, children }: { titulo: string; onFechar: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 sm:max-w-md sm:rounded-3xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-900">{titulo}</h2>
          <button type="button" onClick={onFechar} className="min-h-11 min-w-11 text-2xl text-slate-500" aria-label="Fechar">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
