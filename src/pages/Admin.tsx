import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, supabaseConfigurado } from '../lib/supabase';
import { AbaResumo } from '../admin/AbaResumo';
import { AbaLista } from '../admin/AbaLista';
import { AbaMapa } from '../admin/AbaMapa';
import { AbaVendas } from '../admin/AbaVendas';
import { AbaConfig } from '../admin/AbaConfig';

type Aba = 'resumo' | 'lista' | 'mapa' | 'vendas' | 'config';
const ABAS: { id: Aba; rotulo: string }[] = [
  { id: 'resumo', rotulo: 'Resumo' },
  { id: 'lista', rotulo: 'Reservas' },
  { id: 'mapa', rotulo: 'Mapa' },
  { id: 'vendas', rotulo: 'Vendas' },
  { id: 'config', rotulo: 'Configurar' },
];

export default function Admin() {
  const [sessao, setSessao] = useState<Session | null | undefined>(undefined);
  const [ehAdmin, setEhAdmin] = useState<boolean | null>(null);

  useEffect(() => {
    if (!supabaseConfigurado) return;
    supabase.auth.getSession().then(({ data }) => setSessao(data.session));
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => setSessao(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!sessao) {
      setEhAdmin(null);
      return;
    }
    supabase
      .from('admins')
      .select('user_id')
      .eq('user_id', sessao.user.id)
      .maybeSingle()
      .then(({ data }) => setEhAdmin(Boolean(data)));
  }, [sessao]);

  if (!supabaseConfigurado) {
    return <Caixa>Configure o Supabase (VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY) para usar o painel.</Caixa>;
  }
  if (sessao === undefined) return <Caixa>Carregando…</Caixa>;
  if (!sessao) return <Login />;
  if (ehAdmin === null) return <Caixa>Verificando acesso…</Caixa>;
  if (!ehAdmin) {
    return (
      <Caixa>
        <p>Esta conta não tem acesso ao painel.</p>
        <button type="button" onClick={() => supabase.auth.signOut()} className="mt-4 min-h-12 w-full rounded-xl border-2 border-slate-400 font-semibold">
          Sair
        </button>
      </Caixa>
    );
  }
  return <Painel />;
}

function Caixa({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 text-center shadow ring-1 ring-slate-200">{children}</div>
    </div>
  );
}

function Login() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function entrar(e: FormEvent) {
    e.preventDefault();
    setErro('');
    setEnviando(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
    setEnviando(false);
    if (error) setErro('E-mail ou senha incorretos.');
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-50 p-6">
      <form onSubmit={entrar} className="grid w-full max-w-sm gap-4 rounded-2xl bg-white p-6 shadow ring-1 ring-slate-200">
        <h1 className="text-xl font-bold">Painel da rifa</h1>
        <label className="grid gap-1 text-sm font-medium">
          E-mail
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required className="min-h-12 rounded-xl border border-slate-300 px-3 text-base" />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Senha
          <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" required className="min-h-12 rounded-xl border border-slate-300 px-3 text-base" />
        </label>
        {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
        <button type="submit" disabled={enviando} className="min-h-12 rounded-xl bg-emerald-700 font-bold text-white disabled:opacity-60">
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </div>
  );
}

function Painel() {
  const [aba, setAba] = useState<Aba>('resumo');
  const [versao, setVersao] = useState(0);
  const [msg, setMsg] = useState('');

  async function sair() {
    await supabase.auth.signOut();
  }

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <h1 className="font-bold">Painel da rifa</h1>
          <button type="button" onClick={sair} className="min-h-11 px-3 text-sm font-medium text-slate-600 underline">
            Sair
          </button>
        </div>
        <nav className="mx-auto flex max-w-3xl gap-1 overflow-x-auto px-2 pb-2" aria-label="Seções do painel">
          {ABAS.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setAba(a.id)}
              aria-current={aba === a.id ? 'page' : undefined}
              className={`min-h-11 shrink-0 rounded-lg px-4 text-sm font-semibold ${aba === a.id ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-700'}`}
            >
              {a.rotulo}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-3xl p-4">
        {msg && (
          <p role="status" className="mb-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">
            {msg}
          </p>
        )}
        {aba === 'resumo' && <AbaResumo versao={versao} onErro={setMsg} />}
        {aba === 'lista' && <AbaLista versao={versao} onAtualizar={() => setVersao((v) => v + 1)} onMsg={setMsg} />}
        {aba === 'mapa' && <AbaMapa versao={versao} />}
        {aba === 'vendas' && <AbaVendas onFeito={(m) => { setMsg(m); setVersao((v) => v + 1); }} onErro={(m) => setMsg(m)} />}
        {aba === 'config' && <AbaConfig onMsg={setMsg} />}
      </main>
    </div>
  );
}
