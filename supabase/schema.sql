-- ============================================================
-- Rifa Solidária do Stenio Félix — schema do Supabase
-- Rode este arquivo UMA vez no SQL Editor de um projeto novo.
-- ============================================================

-- ---------- Administradores ----------
create table if not exists admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from admins where user_id = auth.uid());
$$;

-- ---------- Configurações (linha única) ----------
create table if not exists settings (
  id int primary key default 1 check (id = 1),
  titulo text not null default 'Rifa Solidária do Stenio Félix',
  resumo text not null default '',
  historia text not null default 'No dia 24 de dezembro de 2026, o Stenio Félix sofreu um acidente de moto. Em um só momento, a vida dele e da família mudou.

O acidente quebrou a mão direita dele e fraturou duas vértebras da coluna lombar. Hoje o Stenio está internado no IJF, em Fortaleza, esperando um leito para fazer a cirurgia. Cada dia de espera pesa para ele e para quem ama.

O Stenio trabalha por conta própria, entregando pedidos pela Shopee e fazendo corridas de Uber. É com esse trabalho que ele sustenta a casa e a família. Agora a moto está completamente destruída, e o tempo de recuperação o impede de trabalhar.

Por isso pedimos a sua ajuda. Compre pontos da rifa e concorra ao relógio, ou faça uma doação. Cada gesto, grande ou pequeno, pode ajudar o Stenio a atravessar este momento com mais tranquilidade.',
  premio_descricao text not null default '',
  premio_modelo text not null default 'A DEFINIR',
  meta numeric(10,2),
  preco_ponto numeric(10,2) not null default 5.00 check (preco_ponto > 0),
  prazo_reserva_horas int not null default 24 check (prazo_reserva_horas between 1 and 168),
  sorteio_descricao text not null default 'A DEFINIR',
  pix_chave text not null default '05342752302',
  pix_titular text not null default 'A DEFINIR',
  pix_cidade text not null default 'A DEFINIR',
  whatsapp text not null default '5585989955060',
  rifa_ativa boolean not null default true,
  ganhador_numero smallint,
  ganhador_publicado boolean not null default false
);
insert into settings (id) values (1) on conflict do nothing;

-- ---------- Fotos ----------
create table if not exists fotos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('capa', 'moto', 'relogio')),
  caminho text not null,
  legenda text not null default '',
  ordem int not null default 0,
  created_at timestamptz not null default now()
);

-- ---------- Reservas da rifa ----------
create table if not exists reservas (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  nome text not null check (char_length(nome) between 2 and 80),
  telefone text not null check (telefone ~ '^[0-9]{10,11}$'),
  numeros smallint[] not null,
  quantidade int not null check (quantidade > 0),
  valor numeric(10,2) not null check (valor >= 0),
  status text not null default 'pendente' check (status in ('pendente', 'pago', 'cancelado', 'expirado')),
  origem text not null default 'site' check (origem in ('site', 'manual')),
  forma_pagamento text check (forma_pagamento in ('pix', 'dinheiro')),
  observacao text not null default '',
  expira_em timestamptz,
  pago_em timestamptz,
  created_at timestamptz not null default now(),
  constraint quantidade_confere check (quantidade = cardinality(numeros))
);

-- Cada ponto tem no máximo um dono: a chave primária de "numero" garante isso.
create table if not exists pontos (
  numero smallint primary key check (numero between 1 and 400),
  reserva_id uuid references reservas(id) on delete set null
);
insert into pontos (numero) select generate_series(1, 400) on conflict do nothing;
create index if not exists pontos_reserva_idx on pontos (reserva_id);

-- ---------- Doações ----------
create table if not exists doacoes (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  nome text not null check (char_length(nome) between 2 and 80),
  telefone text not null check (telefone ~ '^[0-9]{10,11}$'),
  anonimo boolean not null default false,
  valor numeric(10,2) not null check (valor >= 1),
  status text not null default 'pendente' check (status in ('pendente', 'pago', 'cancelado')),
  origem text not null default 'site' check (origem in ('site', 'manual')),
  forma_pagamento text check (forma_pagamento in ('pix', 'dinheiro')),
  observacao text not null default '',
  pago_em timestamptz,
  created_at timestamptz not null default now()
);

-- ---------- Permissões de tabela ----------
-- Sem isso o Supabase bloqueia a leitura (permission denied), mesmo com RLS.
-- O RLS abaixo continua valendo: o visitante só lê settings e fotos.
grant usage on schema public to anon, authenticated;
grant select on settings, fotos to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- ---------- RLS: visitante nunca lê reservas, pontos ou doações ----------
alter table admins enable row level security;
alter table settings enable row level security;
alter table fotos enable row level security;
alter table reservas enable row level security;
alter table pontos enable row level security;
alter table doacoes enable row level security;

create policy "admin vê a si mesmo" on admins for select using (user_id = auth.uid());

create policy "settings leitura publica" on settings for select using (true);
create policy "settings so admin altera" on settings for all using (is_admin()) with check (is_admin());

create policy "fotos leitura publica" on fotos for select using (true);
create policy "fotos so admin altera" on fotos for all using (is_admin()) with check (is_admin());

create policy "reservas so admin" on reservas for all using (is_admin()) with check (is_admin());
create policy "pontos so admin" on pontos for all using (is_admin()) with check (is_admin());
create policy "doacoes so admin" on doacoes for all using (is_admin()) with check (is_admin());

-- ---------- Storage (fotos) ----------
insert into storage.buckets (id, name, public) values ('campanha', 'campanha', true) on conflict do nothing;
create policy "campanha leitura publica" on storage.objects for select using (bucket_id = 'campanha');
create policy "campanha so admin envia" on storage.objects for insert with check (bucket_id = 'campanha' and is_admin());
create policy "campanha so admin apaga" on storage.objects for delete using (bucket_id = 'campanha' and is_admin());

-- ============================================================
-- Funções internas
-- ============================================================

-- Libera reservas pendentes vencidas (o prazo está em settings).
create or replace function _expira_reservas() returns void
language plpgsql security definer set search_path = public
as $$
begin
  update pontos set reserva_id = null
   where reserva_id in (select id from reservas where status = 'pendente' and expira_em < now());
  update reservas set status = 'expirado'
   where status = 'pendente' and expira_em < now();
end;
$$;

-- Cria a reserva e prende os pontos numa única transação.
-- Se algum ponto já tiver dono, levanta erro com a lista dos ocupados e tudo é desfeito.
create or replace function _criar_reserva(
  p_nome text, p_tel text, p_numeros int[], p_qtd int,
  p_origem text, p_status text, p_forma text, p_obs text
) returns reservas
language plpgsql security definer set search_path = public
as $$
declare
  v_preco numeric;
  v_horas int;
  v_arr int[];
  v_qtd int;
  v_n int;
  v_ocup text;
  v_codigo text;
  v_res reservas;
begin
  select preco_ponto, prazo_reserva_horas into v_preco, v_horas from settings where id = 1;

  if p_numeros is not null and cardinality(p_numeros) > 0 then
    select coalesce(array_agg(distinct n order by n), '{}') into v_arr from unnest(p_numeros) as n;
    if exists (select 1 from unnest(v_arr) as n where n < 1 or n > 400) then
      raise exception 'NUMERO_INVALIDO';
    end if;
  else
    if p_qtd is null or p_qtd < 1 or p_qtd > 400 then
      raise exception 'QUANTIDADE_INVALIDA';
    end if;
    -- sorteio aleatório entre pontos livres; SKIP LOCKED evita disputa entre transações
    select array_agg(numero order by numero) into v_arr from (
      select numero from pontos where reserva_id is null
      order by random() limit p_qtd for update skip locked
    ) s;
    if coalesce(cardinality(v_arr), 0) < p_qtd then
      raise exception 'SEM_PONTOS_SUFICIENTES';
    end if;
  end if;

  v_qtd := cardinality(v_arr);
  v_codigo := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
  v_codigo := (case when p_origem = 'site' then 'RIF-' else 'MAN-' end) || v_codigo;

  insert into reservas (codigo, nome, telefone, numeros, quantidade, valor, status, origem,
                        forma_pagamento, observacao, expira_em, pago_em)
  values (
    v_codigo, p_nome, p_tel, v_arr::smallint[], v_qtd, v_qtd * v_preco, p_status, p_origem,
    p_forma, coalesce(p_obs, ''),
    case when p_status = 'pendente' and p_origem = 'site' then now() + make_interval(hours => v_horas) end,
    case when p_status = 'pago' then now() end
  ) returning * into v_res;

  update pontos set reserva_id = v_res.id
   where numero = any(v_arr) and reserva_id is null;
  get diagnostics v_n = row_count;

  if v_n <> v_qtd then
    select string_agg(numero::text, ',' order by numero) into v_ocup
      from pontos where numero = any(v_arr) and reserva_id is distinct from v_res.id;
    raise exception 'PONTO_INDISPONIVEL:%', coalesce(v_ocup, '');
  end if;

  return v_res;
end;
$$;

revoke execute on function _criar_reserva(text, text, int[], int, text, text, text, text) from public, anon, authenticated;
revoke execute on function _expira_reservas() from public, anon, authenticated;

-- ============================================================
-- Funções públicas (anon)
-- ============================================================

-- Mapa dos 400 pontos: só número e situação. Nunca nome ou telefone.
create or replace function board()
returns table (ponto smallint, situacao text)
language plpgsql security definer set search_path = public
as $$
begin
  perform _expira_reservas();
  return query
    select p.numero,
           case when p.reserva_id is null then 'disponivel'
                when r.status = 'pago' then 'pago'
                else 'reservado' end::text
      from pontos p
      left join reservas r on r.id = p.reserva_id
     order by p.numero;
end;
$$;

-- Totais públicos (só pagamentos confirmados entram em "arrecadado").
create or replace function totais() returns jsonb
language plpgsql security definer set search_path = public
as $$
declare v jsonb;
begin
  perform _expira_reservas();
  select jsonb_build_object(
    'arrecadado', coalesce((select sum(valor) from reservas where status = 'pago'), 0)
                + coalesce((select sum(valor) from doacoes where status = 'pago'), 0),
    'meta', (select meta from settings where id = 1),
    'pontos_vendidos', (select count(*) from pontos p join reservas r on r.id = p.reserva_id where r.status = 'pago'),
    'pontos_reservados', (select count(*) from pontos p join reservas r on r.id = p.reserva_id where r.status = 'pendente'),
    'pontos_disponiveis', (select count(*) from pontos where reserva_id is null)
  ) into v;
  return v;
end;
$$;

-- Reserva feita pelo site. O total é calculado aqui, nunca vem do navegador.
create or replace function reservar(p_nome text, p_telefone text, p_numeros int[] default null, p_quantidade int default null)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_nome text := trim(coalesce(p_nome, ''));
  v_tel text := regexp_replace(coalesce(p_telefone, ''), '\D', '', 'g');
  v_ativa boolean;
  v_recentes int;
  v_res reservas;
begin
  perform _expira_reservas();

  select rifa_ativa into v_ativa from settings where id = 1;
  if not v_ativa then raise exception 'RIFA_INATIVA'; end if;
  if char_length(v_nome) < 2 or char_length(v_nome) > 80 then raise exception 'NOME_INVALIDO'; end if;
  if v_tel !~ '^[1-9][0-9]{9,10}$' then raise exception 'TELEFONE_INVALIDO'; end if;

  select (select count(*) from reservas where telefone = v_tel and created_at > now() - interval '1 hour')
       + (select count(*) from doacoes where telefone = v_tel and created_at > now() - interval '1 hour')
    into v_recentes;
  if v_recentes >= 10 then raise exception 'MUITAS_TENTATIVAS'; end if;

  v_res := _criar_reserva(v_nome, v_tel, p_numeros, p_quantidade, 'site', 'pendente', null, '');

  return jsonb_build_object(
    'codigo', v_res.codigo, 'nome', v_res.nome, 'numeros', v_res.numeros,
    'quantidade', v_res.quantidade, 'total', v_res.valor, 'expira_em', v_res.expira_em
  );
end;
$$;

-- Doação pelo site. Doação nunca gera ponto na rifa.
create or replace function registrar_doacao(p_nome text, p_telefone text, p_valor numeric, p_anonimo boolean default false)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_nome text := trim(coalesce(p_nome, ''));
  v_tel text := regexp_replace(coalesce(p_telefone, ''), '\D', '', 'g');
  v_recentes int;
  v_codigo text;
  v_id uuid;
begin
  if char_length(v_nome) < 2 or char_length(v_nome) > 80 then raise exception 'NOME_INVALIDO'; end if;
  if v_tel !~ '^[1-9][0-9]{9,10}$' then raise exception 'TELEFONE_INVALIDO'; end if;
  if p_valor is null or p_valor < 1 or p_valor > 100000 then raise exception 'VALOR_INVALIDO'; end if;

  select (select count(*) from reservas where telefone = v_tel and created_at > now() - interval '1 hour')
       + (select count(*) from doacoes where telefone = v_tel and created_at > now() - interval '1 hour')
    into v_recentes;
  if v_recentes >= 10 then raise exception 'MUITAS_TENTATIVAS'; end if;

  v_codigo := 'DOA-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
  insert into doacoes (codigo, nome, telefone, anonimo, valor, origem)
  values (v_codigo, v_nome, v_tel, coalesce(p_anonimo, false), round(p_valor, 2), 'site')
  returning id into v_id;

  return jsonb_build_object('codigo', v_codigo, 'valor', round(p_valor, 2), 'nome', v_nome);
end;
$$;

-- ============================================================
-- Funções do painel (só administradores)
-- ============================================================

create or replace function admin_resumo() returns jsonb
language plpgsql security definer set search_path = public
as $$
declare v jsonb; v_meta numeric; v_pago numeric;
begin
  if not is_admin() then raise exception 'NAO_AUTORIZADO'; end if;
  perform _expira_reservas();
  select meta into v_meta from settings where id = 1;
  select coalesce(sum(valor), 0) + coalesce((select sum(valor) from doacoes where status = 'pago'), 0)
    into v_pago from reservas where status = 'pago';
  select jsonb_build_object(
    'arrecadado', v_pago,
    'meta', v_meta,
    'falta_meta', case when v_meta is null then null else greatest(v_meta - v_pago, 0) end,
    'rifa_pago', coalesce((select sum(valor) from reservas where status = 'pago'), 0),
    'rifa_pendente', coalesce((select sum(valor) from reservas where status = 'pendente'), 0),
    'doacoes_pago', coalesce((select sum(valor) from doacoes where status = 'pago'), 0),
    'doacoes_pendente', coalesce((select sum(valor) from doacoes where status = 'pendente'), 0),
    'pontos_pagos', (select count(*) from pontos p join reservas r on r.id = p.reserva_id where r.status = 'pago'),
    'pontos_reservados', (select count(*) from pontos p join reservas r on r.id = p.reserva_id where r.status = 'pendente'),
    'pontos_livres', (select count(*) from pontos where reserva_id is null)
  ) into v;
  return v;
end;
$$;

-- Muda a situação de uma reserva. Cancelar/expirar libera os pontos;
-- reabrir só funciona se os mesmos pontos ainda estiverem livres.
create or replace function admin_definir_status_reserva(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_res reservas;
  v_horas int;
begin
  if not is_admin() then raise exception 'NAO_AUTORIZADO'; end if;
  if p_status not in ('pendente', 'pago', 'cancelado', 'expirado') then raise exception 'STATUS_INVALIDO'; end if;

  select * into v_res from reservas where id = p_id for update;
  if not found then raise exception 'RESERVA_NAO_ENCONTRADA'; end if;
  select prazo_reserva_horas into v_horas from settings where id = 1;

  if p_status in ('cancelado', 'expirado') then
    update pontos set reserva_id = null where reserva_id = p_id;
    update reservas set status = p_status, pago_em = null, expira_em = null where id = p_id;
  else
    if v_res.status in ('cancelado', 'expirado') then
      if exists (select 1 from pontos where numero = any(v_res.numeros) and reserva_id is not null) then
        raise exception 'PONTOS_OCUPADOS';
      end if;
      update pontos set reserva_id = p_id where numero = any(v_res.numeros);
    end if;
    update reservas set
      status = p_status,
      pago_em = case when p_status = 'pago' then coalesce(pago_em, now()) end,
      expira_em = case
        when p_status = 'pendente' and origem = 'site' then now() + make_interval(hours => v_horas)
        else null end
     where id = p_id;
  end if;
end;
$$;

-- Venda lançada pelo painel (feita por fora do site).
create or replace function admin_incluir_venda(
  p_nome text, p_telefone text, p_numeros int[], p_quantidade int,
  p_forma text, p_status text, p_observacao text default ''
) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_res reservas;
  v_tel text := regexp_replace(coalesce(p_telefone, ''), '\D', '', 'g');
begin
  if not is_admin() then raise exception 'NAO_AUTORIZADO'; end if;
  if p_status not in ('pendente', 'pago') then raise exception 'STATUS_INVALIDO'; end if;
  if p_forma not in ('pix', 'dinheiro') then raise exception 'FORMA_INVALIDA'; end if;
  if char_length(trim(coalesce(p_nome, ''))) < 2 then raise exception 'NOME_INVALIDO'; end if;
  if v_tel !~ '^[1-9][0-9]{9,10}$' then raise exception 'TELEFONE_INVALIDO'; end if;

  v_res := _criar_reserva(trim(p_nome), v_tel, p_numeros, p_quantidade, 'manual', p_status, p_forma, p_observacao);
  return jsonb_build_object('id', v_res.id, 'codigo', v_res.codigo, 'total', v_res.valor, 'numeros', v_res.numeros);
end;
$$;

-- Registra o ganhador: só aceita ponto de reserva paga.
create or replace function admin_sortear(p_numero int) returns void
language plpgsql security definer set search_path = public
as $$
declare v_status text;
begin
  if not is_admin() then raise exception 'NAO_AUTORIZADO'; end if;
  select r.status into v_status
    from pontos p join reservas r on r.id = p.reserva_id
   where p.numero = p_numero;
  if v_status is distinct from 'pago' then raise exception 'PONTO_NAO_PAGO'; end if;
  update settings set ganhador_numero = p_numero where id = 1;
end;
$$;

-- ============================================================
-- Permissões das funções
-- ============================================================
revoke all on function board() from public;
revoke all on function totais() from public;
revoke all on function reservar(text, text, int[], int) from public;
revoke all on function registrar_doacao(text, text, numeric, boolean) from public;
revoke all on function admin_resumo() from public;
revoke all on function admin_definir_status_reserva(uuid, text) from public;
revoke all on function admin_incluir_venda(text, text, int[], int, text, text, text) from public;
revoke all on function admin_sortear(int) from public;

grant execute on function board() to anon, authenticated;
grant execute on function totais() to anon, authenticated;
grant execute on function reservar(text, text, int[], int) to anon, authenticated;
grant execute on function registrar_doacao(text, text, numeric, boolean) to anon, authenticated;
grant execute on function admin_resumo() to authenticated;
grant execute on function admin_definir_status_reserva(uuid, text) to authenticated;
grant execute on function admin_incluir_venda(text, text, int[], int, text, text, text) to authenticated;
grant execute on function admin_sortear(int) to authenticated;
grant execute on function is_admin() to anon, authenticated;
