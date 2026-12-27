import { useEffect, useState } from 'react';

const DURACAO_MS = 2800; // tempo com a introdução na tela
const SAIDA_MS = 700; // tempo do efeito de saída

// Introdução de abertura: aparece em toda visita e some sozinha. Tocar na tela pula.
export function Intro({ onFim }: { onFim: () => void }) {
  const [saindo, setSaindo] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setSaindo(true), DURACAO_MS);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!saindo) return;
    const t = setTimeout(onFim, SAIDA_MS);
    return () => clearTimeout(t);
  }, [saindo, onFim]);

  return (
    <div
      role="presentation"
      onClick={() => setSaindo(true)}
      className={`fixed inset-0 z-[60] flex cursor-pointer flex-col items-center justify-center bg-gradient-to-b from-emerald-700 to-emerald-900 px-6 text-white ${
        saindo ? 'anim-sair' : ''
      }`}
    >
      <div className="anim-surgir anim-pulsar flex h-24 w-24 items-center justify-center rounded-full bg-white/15 text-5xl" aria-hidden="true">
        ❤️
      </div>
      <p className="intro-subida mt-6 text-xs font-semibold uppercase tracking-[0.3em] text-emerald-100">Campanha solidária</p>
      <h1 className="intro-subida mt-2 text-center text-3xl font-extrabold leading-tight">
        Rifa Solidária
        <br />
        do Stenio Félix
      </h1>
      <div className="mt-8 h-1 w-48 overflow-hidden rounded-full bg-white/20">
        <div className="intro-barra h-full w-full bg-white" />
      </div>
      <p className="mt-6 text-xs text-white/70">Toque para pular</p>
    </div>
  );
}
