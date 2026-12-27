import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { supabase, urlFoto } from '../lib/supabase';
import type { Configuracoes, Foto } from '../lib/types';
import { numeroPonto, soDigitos } from '../lib/format';

export function AbaConfig({ onMsg }: { onMsg: (m: string) => void }) {
  const [cfg, setCfg] = useState<Configuracoes | null>(null);
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [salvando, setSalvando] = useState(false);

  async function carregar() {
    const [c, f] = await Promise.all([
      supabase.from('settings').select('*').eq('id', 1).single(),
      supabase.from('fotos').select('*').order('ordem').order('created_at'),
    ]);
    if (c.data) setCfg(c.data as Configuracoes);
    if (f.data) setFotos(f.data as Foto[]);
  }

  useEffect(() => {
    carregar();
    // carregar é estável o suficiente para rodar só na montagem
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!cfg) return <p className="text-slate-600">Carregando configurações…</p>;

  function set<K extends keyof Configuracoes>(chave: K, valor: Configuracoes[K]) {
    setCfg((atual) => (atual ? { ...atual, [chave]: valor } : atual));
  }

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setSalvando(true);
    const { id: _id, ganhador_numero: _g, ganhador_publicado: _p, ...campos } = cfg!;
    const { error } = await supabase.from('settings').update({ ...campos, pix_chave: soDigitos(cfg!.pix_chave), whatsapp: soDigitos(cfg!.whatsapp) }).eq('id', 1);
    setSalvando(false);
    onMsg(error ? 'Não foi possível salvar. Confira os valores.' : 'Configurações salvas.');
  }

  return (
    <div className="grid gap-8">
      <form onSubmit={salvar} className="grid gap-4 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <h2 className="text-lg font-bold">Textos e campanha</h2>

        <Ligado rotulo="Rifa ativa (desligue para virar só vaquinha)">
          <input type="checkbox" checked={cfg.rifa_ativa} onChange={(e) => set('rifa_ativa', e.target.checked)} className="h-6 w-6" />
        </Ligado>

        <Texto rotulo="Título" valor={cfg.titulo} onChange={(v) => set('titulo', v)} />
        <Area rotulo="Resumo (topo da página)" valor={cfg.resumo} onChange={(v) => set('resumo', v)} />
        <Area rotulo="História" valor={cfg.historia} onChange={(v) => set('historia', v)} />
        <Texto rotulo="Modelo do relógio (Invicta …)" valor={cfg.premio_modelo} onChange={(v) => set('premio_modelo', v)} />
        <Area rotulo="Descrição do prêmio" valor={cfg.premio_descricao} onChange={(v) => set('premio_descricao', v)} />

        <h2 className="pt-2 text-lg font-bold">Meta e rifa</h2>
        <Texto
          rotulo="Meta (R$)"
          valor={cfg.meta === null ? '' : String(cfg.meta)}
          onChange={(v) => set('meta', v.trim() === '' ? null : Number(v.replace(',', '.')))}
          inputMode="decimal"
        />
        <Texto rotulo="Preço do ponto (R$)" valor={String(cfg.preco_ponto)} onChange={(v) => set('preco_ponto', Number(v.replace(',', '.')) || 0)} inputMode="decimal" />
        <Texto
          rotulo="Prazo da reserva sem pagamento (horas)"
          valor={String(cfg.prazo_reserva_horas)}
          onChange={(v) => set('prazo_reserva_horas', Number(v) || 24)}
          inputMode="numeric"
        />
        <Area rotulo="Sorteio (data e forma)" valor={cfg.sorteio_descricao} onChange={(v) => set('sorteio_descricao', v)} />

        <h2 className="pt-2 text-lg font-bold">Pagamento e contato</h2>
        <Texto rotulo="Chave Pix (CPF)" valor={cfg.pix_chave} onChange={(v) => set('pix_chave', v)} inputMode="numeric" />
        <Texto rotulo="Titular do Pix" valor={cfg.pix_titular} onChange={(v) => set('pix_titular', v)} />
        <Texto rotulo="Cidade do titular" valor={cfg.pix_cidade} onChange={(v) => set('pix_cidade', v)} />
        <Texto rotulo="WhatsApp (55 + DDD + número)" valor={cfg.whatsapp} onChange={(v) => set('whatsapp', v)} inputMode="tel" />

        <button type="submit" disabled={salvando} className="min-h-12 rounded-xl bg-emerald-700 font-bold text-white disabled:opacity-60">
          {salvando ? 'Salvando…' : 'Salvar configurações'}
        </button>
      </form>

      <Fotos fotos={fotos} onMudou={carregar} onMsg={onMsg} />
      <Sorteio cfg={cfg} onMudou={carregar} onMsg={onMsg} />
    </div>
  );
}

function Fotos({ fotos, onMudou, onMsg }: { fotos: Foto[]; onMudou: () => void; onMsg: (m: string) => void }) {
  const [tipo, setTipo] = useState<Foto['tipo']>('moto');
  const [legenda, setLegenda] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(arquivo: File) {
    setEnviando(true);
    const caminho = `${tipo}/${Date.now()}-${arquivo.name.replace(/[^A-Za-z0-9.\-_]/g, '_')}`;
    const up = await supabase.storage.from('campanha').upload(caminho, arquivo, { contentType: arquivo.type });
    if (up.error) {
      setEnviando(false);
      return onMsg('Não foi possível enviar a foto.');
    }
    const ins = await supabase.from('fotos').insert({ tipo, caminho, legenda, ordem: fotos.length });
    setEnviando(false);
    if (ins.error) return onMsg('Foto enviada, mas não foi cadastrada.');
    setLegenda('');
    onMsg('Foto adicionada.');
    onMudou();
  }

  async function apagar(f: Foto) {
    if (!window.confirm('Apagar esta foto da página?')) return;
    await supabase.storage.from('campanha').remove([f.caminho]);
    await supabase.from('fotos').delete().eq('id', f.id);
    onMsg('Foto apagada.');
    onMudou();
  }

  async function marcarCapa(f: Foto) {
    // a capa é a primeira foto do tipo "capa"; por isso ela fica com ordem 0
    await supabase.from('fotos').update({ tipo: 'capa', ordem: 0 }).eq('id', f.id);
    onMudou();
  }

  return (
    <section className="grid gap-4 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
      <h2 className="text-lg font-bold">Fotos</h2>
      <div className="grid gap-2 sm:grid-cols-[auto_1fr]">
        <select value={tipo} onChange={(e) => setTipo(e.target.value as Foto['tipo'])} className="min-h-12 rounded-xl border border-slate-300 px-3 text-base">
          <option value="moto">Moto (acidente)</option>
          <option value="relogio">Relógio (prêmio)</option>
          <option value="capa">Capa (topo)</option>
        </select>
        <input value={legenda} onChange={(e) => setLegenda(e.target.value)} placeholder="Legenda (opcional)" className="min-h-12 rounded-xl border border-slate-300 px-3 text-base" />
      </div>
      <input
        type="file"
        accept="image/*"
        disabled={enviando}
        onChange={(e) => {
          const arq = e.target.files?.[0];
          if (arq) enviar(arq);
          e.target.value = '';
        }}
        className="text-sm"
      />
      <div className="grid grid-cols-3 gap-2">
        {fotos.map((f) => (
          <div key={f.id} className="grid gap-1">
            <img src={urlFoto(f.caminho)} alt={f.legenda || f.tipo} className="aspect-square w-full rounded-lg object-cover" />
            <p className="text-xs text-slate-600">{f.tipo}</p>
            <div className="flex gap-1">
              {f.tipo !== 'capa' && (
                <button type="button" onClick={() => marcarCapa(f)} className="min-h-9 flex-1 rounded bg-slate-100 text-xs">
                  Usar de capa
                </button>
              )}
              <button type="button" onClick={() => apagar(f)} className="min-h-9 flex-1 rounded bg-red-50 text-xs text-red-700">
                Apagar
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Sorteio({ cfg, onMudou, onMsg }: { cfg: Configuracoes; onMudou: () => void; onMsg: (m: string) => void }) {
  const [numero, setNumero] = useState('');

  async function registrar() {
    const n = Number(numero);
    if (!Number.isInteger(n) || n < 1 || n > 400) return onMsg('Digite um número de 1 a 400.');
    const { error } = await supabase.rpc('admin_sortear', { p_numero: n });
    if (error) return onMsg(error.message.includes('PONTO_NAO_PAGO') ? 'Esse ponto não está pago. Só pontos pagos podem ganhar.' : 'Não foi possível registrar.');
    onMsg(`Ganhador registrado: ponto ${numeroPonto(n)}.`);
    setNumero('');
    onMudou();
  }

  async function alternarPublicacao(valor: boolean) {
    const { error } = await supabase.from('settings').update({ ganhador_publicado: valor }).eq('id', 1);
    if (error) return onMsg('Não foi possível alterar a publicação.');
    onMsg(valor ? 'Resultado publicado na página.' : 'Resultado escondido da página.');
    onMudou();
  }

  return (
    <section className="grid gap-4 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
      <h2 className="text-lg font-bold">Sorteio</h2>
      <p className="text-sm text-slate-600">
        Ganhador atual: <strong>{cfg.ganhador_numero ? numeroPonto(cfg.ganhador_numero) : 'ainda não registrado'}</strong>
        {cfg.ganhador_numero && (cfg.ganhador_publicado ? ' (publicado)' : ' (oculto)')}
      </p>
      <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
        <input value={numero} onChange={(e) => setNumero(e.target.value)} inputMode="numeric" placeholder="Número do ponto vencedor" className="min-h-12 rounded-xl border border-slate-300 px-3 text-base" />
        <button type="button" onClick={registrar} className="min-h-12 rounded-xl bg-slate-800 px-4 font-semibold text-white">
          Registrar ganhador
        </button>
      </div>
      {cfg.ganhador_numero && (
        <button
          type="button"
          onClick={() => alternarPublicacao(!cfg.ganhador_publicado)}
          className="min-h-12 rounded-xl border-2 border-amber-600 font-semibold text-amber-800"
        >
          {cfg.ganhador_publicado ? 'Esconder resultado da página' : 'Publicar resultado na página'}
        </button>
      )}
    </section>
  );
}

function Ligado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <label className="flex min-h-12 items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 text-base font-medium">
      {rotulo}
      {children}
    </label>
  );
}

function Texto({ rotulo, valor, onChange, inputMode }: { rotulo: string; valor: string; onChange: (v: string) => void; inputMode?: 'numeric' | 'decimal' | 'tel' }) {
  return (
    <label className="grid gap-1 text-sm font-medium text-slate-700">
      {rotulo}
      <input value={valor} onChange={(e) => onChange(e.target.value)} inputMode={inputMode} className="min-h-12 rounded-xl border border-slate-300 px-3 text-base" />
    </label>
  );
}

function Area({ rotulo, valor, onChange }: { rotulo: string; valor: string; onChange: (v: string) => void }) {
  return (
    <label className="grid gap-1 text-sm font-medium text-slate-700">
      {rotulo}
      <textarea value={valor} onChange={(e) => onChange(e.target.value)} rows={3} className="rounded-xl border border-slate-300 px-3 py-2 text-base" />
    </label>
  );
}
