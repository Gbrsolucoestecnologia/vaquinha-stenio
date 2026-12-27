import { useEffect, useState } from 'react';

const CORES = ['#e11d48', '#f43f5e', '#10b981', '#f59e0b', '#38bdf8', '#a855f7'];

interface Peca {
  id: number;
  x: number;
  atraso: number;
  duracao: number;
  cor: string;
  coracao: boolean;
  tamanho: number;
}

function gerarPecas(qtd: number): Peca[] {
  return Array.from({ length: qtd }, (_, id) => ({
    id,
    x: Math.random() * 100,
    atraso: Math.random() * 0.8,
    duracao: 2.6 + Math.random() * 1.8,
    cor: CORES[id % CORES.length],
    coracao: id % 3 === 0,
    tamanho: 10 + Math.random() * 14,
  }));
}

// Chuva de corações e confete que cai por cima da tela ao confirmar uma doação.
export function Celebracao({ duracaoMs = 4500 }: { duracaoMs?: number }) {
  const [pecas] = useState(() => gerarPecas(48));
  const [visivel, setVisivel] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setVisivel(false), duracaoMs);
    return () => clearTimeout(t);
  }, [duracaoMs]);

  if (!visivel) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {pecas.map((p) => (
        <span
          key={p.id}
          className="anim-cair absolute top-0 block"
          style={{
            left: `${p.x}%`,
            animationDelay: `${p.atraso}s`,
            animationDuration: `${p.duracao}s`,
            fontSize: p.coracao ? `${p.tamanho}px` : undefined,
            width: p.coracao ? undefined : `${p.tamanho * 0.5}px`,
            height: p.coracao ? undefined : `${p.tamanho * 0.9}px`,
            backgroundColor: p.coracao ? undefined : p.cor,
            color: p.coracao ? p.cor : undefined,
            borderRadius: p.coracao ? undefined : '2px',
          }}
        >
          {p.coracao ? '♥' : ''}
        </span>
      ))}
    </div>
  );
}
