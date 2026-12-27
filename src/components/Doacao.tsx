import { useState, type FormEvent } from 'react';
import type { Configuracoes } from '../lib/types';
import { brl, mascaraTelefone, telefoneValido } from '../lib/format';
import { erroAmigavel, registrarDoacao, type DoacaoCriada } from '../lib/api';
import { linkWhatsApp, mensagemDoacao } from '../lib/mensagens';
import { PixBox } from './PixBox';
import { Celebracao } from './Celebracao';

const VALORES = [10, 20, 50, 100];

export function Doacao({ config }: { config: Configuracoes }) {
  const [valor, setValor] = useState<number | null>(null);
  const [outro, setOutro] = useState(false);
  const [valorOutro, setValorOutro] = useState('');
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [anonimo, setAnonimo] = useState(false);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [feita, setFeita] = useState<DoacaoCriada | null>(null);

  const valorFinal = outro ? Number(valorOutro.replace(',', '.')) : valor;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro('');
    if (!valorFinal || valorFinal < 1) return setErro('Escolha um valor de R$ 1,00 ou mais.');
    if (nome.trim().length < 2) return setErro('Informe seu nome.');
    if (!telefoneValido(telefone)) return setErro('Informe um WhatsApp válido com DDD.');

    setEnviando(true);
    try {
      const criada = await registrarDoacao(nome.trim(), telefone, valorFinal, anonimo);
      setFeita(criada);
      const texto = mensagemDoacao({ nome: criada.nome, valor: criada.valor, codigo: criada.codigo });
      window.open(linkWhatsApp(config.whatsapp, texto), '_blank', 'noopener');
    } catch (err) {
      setErro(erroAmigavel(err));
    } finally {
      setEnviando(false);
    }
  }

  if (feita) {
    const texto = mensagemDoacao({ nome: feita.nome, valor: feita.valor, codigo: feita.codigo });
    return (
      <div className="grid gap-4">
        <Celebracao />
        <div className="anim-surgir rounded-2xl bg-emerald-50 p-4 text-center text-emerald-900">
          <span className="anim-pulsar inline-block text-4xl" aria-hidden="true">
            ❤️
          </span>
          <p className="mt-2 text-xl font-bold">Obrigado pela sua doação!</p>
          <p className="mt-1 text-sm">
            Código: <strong>{feita.codigo}</strong>
          </p>
        </div>
        <PixBox
          chave={config.pix_chave}
          titular={config.pix_titular}
          cidade={config.pix_cidade}
          valor={feita.valor}
          codigo={feita.codigo}
        />
        <a
          href={linkWhatsApp(config.whatsapp, texto)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-12 items-center justify-center rounded-xl bg-green-600 px-4 font-semibold text-white"
        >
          Enviar mensagem no WhatsApp
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={enviar} className="grid gap-4">
      <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
        <strong>Doação não dá ponto na rifa.</strong> Para concorrer ao relógio, compre pontos na seção da rifa.
      </p>

      <fieldset className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <legend className="mb-2 text-sm font-medium text-slate-700">Escolha o valor</legend>
        {VALORES.map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => {
              setOutro(false);
              setValor(v);
            }}
            aria-pressed={!outro && valor === v}
            className={`min-h-14 rounded-xl border-2 text-lg font-bold ${
              !outro && valor === v ? 'border-rose-600 bg-rose-600 text-white' : 'border-slate-300 bg-white text-slate-800'
            }`}
          >
            {brl(v)}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            setOutro(true);
            setValor(null);
          }}
          aria-pressed={outro}
          className={`min-h-14 rounded-xl border-2 text-lg font-bold ${
            outro ? 'border-rose-600 bg-rose-600 text-white' : 'border-slate-300 bg-white text-slate-800'
          }`}
        >
          Outro valor
        </button>
      </fieldset>

      {outro && (
        <label className="grid gap-1 text-sm font-medium text-slate-700">
          Valor em reais
          <input
            inputMode="decimal"
            placeholder="Ex.: 35"
            value={valorOutro}
            onChange={(e) => setValorOutro(e.target.value)}
            className="min-h-12 rounded-xl border border-slate-300 px-4 text-base"
          />
        </label>
      )}

      <label className="grid gap-1 text-sm font-medium text-slate-700">
        Seu nome
        <input
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          autoComplete="name"
          maxLength={80}
          className="min-h-12 rounded-xl border border-slate-300 px-4 text-base"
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
      <label className="flex min-h-11 items-center gap-2 text-base text-slate-700">
        <input type="checkbox" checked={anonimo} onChange={(e) => setAnonimo(e.target.checked)} className="h-5 w-5" />
        Quero doar como anônimo
      </label>

      {erro && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{erro}</p>}
      <button
        type="submit"
        disabled={enviando}
        className="min-h-12 rounded-xl bg-rose-600 px-4 font-bold text-white disabled:opacity-60"
      >
        {enviando ? 'Enviando…' : valorFinal && valorFinal >= 1 ? `Doar ${brl(valorFinal)}` : 'Fazer doação'}
      </button>
    </form>
  );
}
