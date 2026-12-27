# Rifa Solidária do Stenio Félix

Site de rifa + vaquinha online (React + Vite + Tailwind + Supabase), feito primeiro para celular.

- **Página pública** (`/`): progresso, história, fotos, prêmio, rifa de 400 pontos, doação e pagamento por Pix.
- **Painel** (`/admin`): login por e-mail e senha, reservas, doações, mapa dos pontos, vendas lançadas por fora, configurações, fotos e sorteio.

## Rodar localmente

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Preencha o `.env` com a URL e a chave pública (anon) do seu projeto Supabase.

## Configurar o Supabase (uma vez)

1. Crie um projeto em supabase.com.
2. No **SQL Editor**, cole e rode o arquivo `supabase/schema.sql` inteiro.
3. Em **Authentication → Users**, crie o usuário administrador (e-mail e senha).
4. Ainda em **Authentication**, desligue o cadastro público (Sign ups), para ninguém criar conta sozinho.
5. No SQL Editor, dê acesso de administrador ao usuário criado:

```sql
insert into admins (user_id)
select id from auth.users where email = 'SEU-EMAIL-DO-ADMIN';
```

6. Em **Project Settings → API**, copie a URL e a chave `anon` para o `.env` (ou para as variáveis do serviço de hospedagem).

## Testes

```powershell
npm test
```

- `scripts/test-pix.ts`: gerador do Pix Copia e Cola e CRC16.
- `scripts/test-db.ts`: roda o `schema.sql` num Postgres real (PGlite) e testa reservas, pontos ocupados, expiração, cancelamento, doações, sorteio e permissões.

## Publicar

Qualquer hospedagem de site estático serve (Vercel, Netlify, Cloudflare Pages). Configure as duas variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`. Como é um site de uma página só com a rota `/admin`, crie uma regra de redirecionamento de `/*` para `/index.html`.

## Para preencher antes de divulgar

Estes campos ainda estão como **A DEFINIR** e aparecem na aba Resumo do painel:

- Meta da campanha (R$)
- Modelo do relógio (Invicta …)
- Data e forma do sorteio
- Nome e cidade do titular do Pix

Também faltam as fotos da moto e do relógio (aba Configurar → Fotos) e uma imagem de compartilhamento `public/og-campanha.jpg` (1200 × 630) para o link aparecer bem no WhatsApp.

## Regras de segurança

- RLS ativo em todas as tabelas: o visitante só vê situação dos pontos e totais, nunca nome ou telefone.
- Reserva e doação são feitas no banco, em uma transação; o total é calculado no servidor.
- Dois compradores não ficam com o mesmo ponto: cada ponto tem uma única linha no banco.
- Limite de 10 reservas/doações por WhatsApp por hora. Isso não impede quem troca de número.
