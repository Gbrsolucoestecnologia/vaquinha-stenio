import { useState } from 'react';
import type { Foto } from '../lib/types';
import { urlFoto } from '../lib/supabase';

export function Galeria({ fotos, vazio }: { fotos: Foto[]; vazio: string }) {
  const [aberta, setAberta] = useState<number | null>(null);

  if (fotos.length === 0) {
    return <p className="rounded-xl bg-slate-100 p-4 text-center text-sm text-slate-500">{vazio}</p>;
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        {fotos.map((f, i) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setAberta(i)}
            className="overflow-hidden rounded-xl bg-slate-100 text-left"
            aria-label={`Ampliar foto${f.legenda ? `: ${f.legenda}` : ''}`}
          >
            <img src={urlFoto(f.caminho)} alt={f.legenda || 'Foto da campanha'} loading="lazy" className="aspect-square w-full object-cover" />
            {f.legenda && <p className="p-2 text-xs text-slate-600">{f.legenda}</p>}
          </button>
        ))}
      </div>

      {aberta !== null && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 p-4"
          onClick={() => setAberta(null)}
        >
          <img src={urlFoto(fotos[aberta].caminho)} alt={fotos[aberta].legenda || 'Foto ampliada'} className="max-h-[80vh] max-w-full rounded-lg object-contain" />
          <div className="mt-4 flex w-full max-w-md items-center justify-between text-white">
            <button
              type="button"
              className="min-h-12 min-w-12 rounded-full bg-white/20 px-4"
              onClick={(e) => {
                e.stopPropagation();
                setAberta((aberta - 1 + fotos.length) % fotos.length);
              }}
              aria-label="Foto anterior"
            >
              ‹
            </button>
            <span className="text-sm">{fotos[aberta].legenda}</span>
            <button
              type="button"
              className="min-h-12 min-w-12 rounded-full bg-white/20 px-4"
              onClick={(e) => {
                e.stopPropagation();
                setAberta((aberta + 1) % fotos.length);
              }}
              aria-label="Próxima foto"
            >
              ›
            </button>
          </div>
          <p className="mt-3 text-sm text-white/80">Toque em qualquer lugar para fechar</p>
        </div>
      )}
    </>
  );
}
