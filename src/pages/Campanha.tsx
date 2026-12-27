import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { supabaseConfigurado, urlFoto } from '../lib/supabase';
import { carregarCampanha, carregarMapa, carregarTotais } from '../lib/api';
import type { Configuracoes, Foto, PontoMapa, Totais } from '../lib/types';
import { brl, numeroPonto } from '../lib/format';
import { linkWhatsApp } from '../lib/mensagens';
import { Progresso } from '../components/Progresso';
import { Galeria } from '../components/Galeria';
import { Rifa } from '../components/Rifa';
import { ReservaDialog } from '../components/ReservaDialog';
import { Doacao } from '../components/Doacao';
import { Intro } from '../components/Intro';
import { TEXTO_PADRAO } from '../lib/textos';

// Introdução a cada visita. Quem prefere menos movimento no celular não a vê.
export default function Campanha() {
  const [intro, setIntro] = useState(
    () => !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  );
  const terminarIntro = useCallback(() => setIntro(false), []);

  return (
    <>
      {intro && <Intro onFim={terminarIntro} />}
      <CampanhaConteudo />
    </>
  );
}

function CampanhaConteudo() {
  const [config, setConfig] = useState<Configuracoes | null>(null);
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [mapa, setMapa] = useState<PontoMapa[]>([]);
  const [totais, setTotais] = useState<Totais | null>(null);
  const [erro, setErro] = useState('');
  const [selecionados, setSelecionados] = useState<Set<number>>(new Set());
  const [aberto, setAberto] = useState(false);
  const [aviso, setAviso] = useState('');

  const recarregar = useCallback(async () => {
    try {
      const [c, m, t] = await Promise.all([carregarCampanha(), carregarMapa(), carregarTotais()]);
      setConfig(c.config);
      setFotos(c.fotos);
      setMapa(m);
      setTotais(t);
      setErro('');
    } catch {
      setErro('Não foi possível carregar a campanha agora. Tente de novo em instantes.');
    }
  }, []);

  useEffect(() => {
    recarregar();
    const timer = setInterval(recarregar, 60_000);
    window.addEventListener('focus', recarregar);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', recarregar);
    };
  }, [recarregar]);

  // Pontos escolhidos que já não estão livres são tirados da seleção.
  useEffect(() => {
    if (!mapa.length) return;
    setSelecionados((atual) => {
      const livres = new Set(mapa.filter((p) => p.situacao === 'disponivel').map((p) => p.ponto));
      const novo = new Set([...atual].filter((n) => livres.has(n)));
      return novo.size === atual.size ? atual : novo;
    });
  }, [mapa]);

  const fotosCapa = useMemo(() => fotos.filter((f) => f.tipo === 'capa'), [fotos]);
  const fotosMoto = useMemo(() => fotos.filter((f) => f.tipo === 'moto'), [fotos]);
  const fotosRelogio = useMemo(() => fotos.filter((f) => f.tipo === 'relogio'), [fotos]);

  if (!config || !totais) {
    return (
      <Moldura>
        {erro ? (
          <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">
            {erro}
          </p>
        ) : (
          <p className="text-center text-slate-600">Carregando…</p>
        )}
      </Moldura>
    );
  }

  const rifaAtiva = config.rifa_ativa;
  const capa = fotosCapa[0];
  const compartilhar = async () => {
    const dados = { title: config.titulo, text: config.resumo || TEXTO_PADRAO.resumo, url: window.location.href };
    try {
      if (navigator.share) await navigator.share(dados);
      else {
        await navigator.clipboard.writeText(window.location.href);
        setAviso('Link copiado!');
      }
    } catch {
      /* usuário cancelou */
    }
  };

  const total = selecionados.size * config.preco_ponto;
  const ordem = [...selecionados].sort((a, b) => a - b);
  const pontoVencedor = config.ganhador_publicado && config.ganhador_numero ? config.ganhador_numero : null;

  return (
    <div className="min-h-dvh bg-slate-50 pb-32 text-slate-900">
      {!supabaseConfigurado && (
        <div className="bg-amber-100 px-4 py-2 text-center text-xs font-medium text-amber-900">
          Modo demonstração: dados de exemplo, nada é salvo.
        </div>
      )}
      {/* Topo */}
      <header className="bg-emerald-700 text-white">
        <div className="mx-auto max-w-xl px-4 pb-8 pt-6">
          {capa ? (
            <img src={urlFoto(capa.caminho)} alt={config.titulo} className="aspect-[4/3] w-full rounded-2xl object-cover shadow-lg" />
          ) : (
            <div className="flex aspect-[4/3] w-full items-center justify-center rounded-2xl bg-emerald-800/60 text-center text-lg font-semibold">
              Foto da campanha em breve
            </div>
          )}
          <h1 className="mt-5 text-3xl font-extrabold leading-tight">{config.titulo}</h1>
          <p className="mt-2 text-base text-emerald-50">{config.resumo || TEXTO_PADRAO.resumo}</p>
          <div className="mt-5 grid gap-3">
            {rifaAtiva && (
              <a href="#rifa" className="flex min-h-14 items-center justify-center rounded-xl bg-white px-4 text-lg font-bold text-emerald-800 shadow">
                Comprar pontos da rifa
              </a>
            )}
            <a href="#doacao" className="flex min-h-14 items-center justify-center rounded-xl bg-rose-500 px-4 text-lg font-bold text-white shadow">
              Fazer uma doação
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-xl gap-8 px-4 py-6">
        <Progresso totais={totais} config={config} />

        {pontoVencedor && (
          <section className="rounded-2xl bg-amber-100 p-4 text-center">
            <p className="text-sm text-amber-900">Resultado do sorteio</p>
            <p className="text-2xl font-extrabold text-amber-900">Ponto vencedor: {numeroPonto(pontoVencedor)}</p>
          </section>
        )}

        {/* História e fotos da moto */}
        <section aria-labelledby="historia">
          <h2 id="historia" className="text-2xl font-bold">A história</h2>
          <div className="mt-2 grid gap-3 text-base leading-relaxed text-slate-700">
            {(config.historia || TEXTO_PADRAO.historia).split(/\n\s*\n/).map((paragrafo, i) => (
              <p key={i}>{paragrafo}</p>
            ))}
          </div>
          <div className="mt-4">
            <Galeria fotos={fotosMoto} vazio="As fotos da moto serão publicadas aqui." />
          </div>
        </section>

        {/* Prêmio */}
        <section aria-labelledby="premio">
          <h2 id="premio" className="text-2xl font-bold">O prêmio</h2>
          <p className="mt-2 text-base leading-relaxed text-slate-700">
            Relógio <strong>Invicta {config.premio_modelo}</strong>.{' '}
            {config.premio_descricao}
          </p>
          <div className="mt-4">
            <Galeria fotos={fotosRelogio} vazio="As fotos do relógio serão publicadas aqui." />
          </div>
        </section>

        {/* Rifa */}
        {rifaAtiva ? (
          <section id="rifa" aria-labelledby="rifa-titulo" className="scroll-mt-4">
            <h2 id="rifa-titulo" className="text-2xl font-bold">Rifa</h2>
            <p className="mt-2 text-base text-slate-700">
              São 400 pontos, de 001 a 400. Cada ponto custa <strong>{brl(config.preco_ponto)}</strong>. Toque nos números
              disponíveis para escolher.
            </p>
            <div className="mt-4">
              <Rifa mapa={mapa} selecionados={selecionados} onChange={setSelecionados} />
            </div>
          </section>
        ) : (
          <section className="rounded-2xl bg-slate-100 p-4 text-slate-700">
            A rifa está encerrada. Você ainda pode ajudar com uma doação abaixo.
          </section>
        )}

        {/* Doação */}
        <section id="doacao" aria-labelledby="doacao-titulo" className="scroll-mt-4">
          <h2 id="doacao-titulo" className="text-2xl font-bold">Doação</h2>
          <p className="mt-2 text-base text-slate-700">Ajude com qualquer valor. Depois de escolher, a chave Pix aparece na tela.</p>
          <div className="mt-4">
            <Doacao config={config} />
          </div>
        </section>

        {/* Como funciona */}
        <section aria-labelledby="como">
          <h2 id="como" className="text-2xl font-bold">Como funciona</h2>
          <ol className="mt-3 grid gap-3">
            <Passo n={1} texto={rifaAtiva ? 'Escolha seus pontos na rifa ou faça uma doação.' : 'Faça uma doação pelo valor que puder.'} />
            <Passo n={2} texto={`Confirme e pague pelo Pix. Reservas não pagas expiram em ${config.prazo_reserva_horas} horas e os pontos voltam a ficar livres.`} />
            <Passo n={3} texto="Envie o comprovante pelo WhatsApp. O pagamento é confirmado pelo organizador." />
          </ol>

          <h3 className="mt-6 text-lg font-bold">Regras do sorteio</h3>
          <ul className="mt-2 grid list-disc gap-1 pl-5 text-base text-slate-700">
            <li>Sorteio: {config.sorteio_descricao}</li>
            <li>Só concorrem os pontos com pagamento confirmado.</li>
            <li>Doações não dão pontos na rifa.</li>
            <li>O ponto vencedor será publicado nesta página.</li>
          </ul>
        </section>

        {/* Rodapé */}
        <footer className="grid gap-3 border-t border-slate-200 pt-6">
          <a
            href={linkWhatsApp(config.whatsapp, 'Olá! Tenho uma dúvida sobre a Rifa Solidária do Stenio Félix.')}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-12 items-center justify-center rounded-xl bg-green-600 px-4 font-semibold text-white"
          >
            Falar no WhatsApp
          </a>
          <button type="button" onClick={compartilhar} className="min-h-12 rounded-xl border-2 border-emerald-700 px-4 font-semibold text-emerald-800">
            Compartilhar a campanha
          </button>
          {aviso && <p className="text-center text-sm text-emerald-800">{aviso}</p>}
        </footer>
      </main>

      {/* Barra fixa da rifa */}
      {rifaAtiva && selecionados.size > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 p-3 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] backdrop-blur">
          <div className="mx-auto flex max-w-xl items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm text-slate-600" title={ordem.map(numeroPonto).join(', ')}>
                {selecionados.size} ponto(s): {ordem.slice(0, 6).map(numeroPonto).join(', ')}
                {ordem.length > 6 ? '…' : ''}
              </p>
              <p className="text-lg font-bold">{brl(total)}</p>
            </div>
            <button
              type="button"
              onClick={() => setAberto(true)}
              className="min-h-12 rounded-xl bg-emerald-600 px-6 font-bold text-white"
            >
              Reservar
            </button>
          </div>
        </div>
      )}

      {aberto && (
        <ReservaDialog
          numeros={[...selecionados]}
          config={config}
          onConflito={(ocupados) =>
            setSelecionados((atual) => new Set([...atual].filter((n) => !ocupados.includes(n))))
          }
          onFechar={(concluida) => {
            setAberto(false);
            if (concluida) setSelecionados(new Set());
            recarregar();
          }}
        />
      )}
    </div>
  );
}

function Moldura({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}

function Passo({ n, texto }: { n: number; texto: string }) {
  return (
    <li className="flex gap-3 rounded-xl bg-white p-3 ring-1 ring-slate-200">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-600 font-bold text-white">{n}</span>
      <span className="text-base text-slate-700">{texto}</span>
    </li>
  );
}
