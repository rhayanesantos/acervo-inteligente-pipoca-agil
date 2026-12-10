# Como publicar a Pipoca Ágil (Neon + Vercel)

Este guia explica, passo a passo, como colocar o site da Pipoca Ágil no ar
usando contas suas. Não é preciso saber programar. Quando aparecer um texto
entre `< >`, troque pelo valor indicado (sem os sinais `< >`).

São três peças, criadas **nesta ordem**:

1. **Banco de dados** no Neon: guarda as trilhas, os vídeos e as respostas.
2. **API** na Vercel: o "motor" que lê o banco e entrega os dados ao site.
3. **Site** na Vercel: as páginas que as pessoas visitam.

A ordem importa: a API precisa do banco, e o site precisa da API funcionando
(com as trilhas já carregadas) no momento em que é publicado.

Você não precisa instalar nada no seu computador: tudo é feito pelo navegador.

---

## Passo 1: criar o banco no Neon

1. Entre em <https://neon.tech> e crie uma conta (pode usar a conta do GitHub).
2. Crie um projeto (por exemplo `pipoca-agil`). Escolha a região mais perto do
   Brasil que aparecer (por exemplo `AWS São Paulo` ou `AWS US East`).
3. No painel do projeto, clique em **Connect**. Aparece um endereço que começa
   com `postgresql://`. Você vai copiar **dois** endereços:
   - **Endereço com pooling**: deixe a opção **Connection pooling** ligada.
     O endereço terá `-pooler` no meio. Guarde como **URL com pooling**.
   - **Endereço direto**: desligue a opção **Connection pooling**. O endereço
     fica igual, mas sem `-pooler`. Guarde como **URL direta**.

> Guarde esses endereços num lugar seguro: eles contêm a senha do banco.
> Não cole em e-mails, chats ou documentos públicos.

---

## Passo 2: publicar a API na Vercel

1. Entre em <https://vercel.com> com a sua conta do GitHub.
2. Clique em **Add New… → Project** e escolha o repositório
   `rhayanesantos/acervo-inteligente-pipoca-agil`.
3. Dê um nome ao projeto, por exemplo `pipoca-agil-api`. O endereço da API
   será `https://pipoca-agil-api.vercel.app` (ou parecido; a Vercel mostra o
   endereço final depois da publicação).
4. Em **Root Directory**, clique em **Edit** e escolha **`apps/api`**.
5. **Framework Preset**: deixe **Other**. Não mude os comandos de build: eles
   já estão no arquivo `apps/api/vercel.json`.
6. Abra **Environment Variables** e cadastre:

| Nome | Valor | Obrigatória? |
| --- | --- | --- |
| `DATABASE_URL` | a **URL com pooling** do Neon (com `-pooler`) | Sim |
| `DIRECT_URL` | a **URL direta** do Neon (sem `-pooler`) | Sim |
| `AUTH_SECRET` | um texto aleatório e longo, com 32 caracteres ou mais (use um gerador de senhas) | Sim |
| `ALLOWED_ORIGINS` | endereço do site, por exemplo `https://pipoca-agil.vercel.app`. Se forem vários, separe por vírgula, sem espaços e sem `/` no final | Sim (pode ficar vazia na primeira publicação; veja o passo 4) |
| `ADMIN_ACCESS_TOKEN` | um texto aleatório e longo (use um gerador de senhas). **Tem que ser exatamente o mesmo valor** que você vai pôr em `ADMIN_ACCESS_TOKEN` no site (passo 3). Protege os eventos e as respostas de feedback: sem ela, ninguém (nem a página de métricas) consegue ler esses dados | Sim, para a página de métricas funcionar |
| `BASE_URL` | endereço da própria API, por exemplo `https://pipoca-agil-api.vercel.app` | Opcional: sem ela, a Vercel usa o endereço principal do projeto (também nas imagens das trilhas) |
| `LOG` | `true` | Opcional: liga os registros de erro na aba **Logs** da Vercel |

7. Clique em **Deploy**. Durante a publicação, a Vercel faz sozinha duas
   coisas no banco do Neon:
   - cria as tabelas (o comando `prisma migrate deploy`);
   - carrega as duas trilhas (Agilidade Geral e Product Owner), os vídeos e o
     formulário de avaliação (o comando `npm run seed`).

   Isso se repete a cada publicação da API, e não duplica nada: o que já
   existe é só atualizado.
8. Quando terminar, teste no navegador:
   - `https://<endereço-da-api>/health` deve mostrar `"status":"ok"`.
   - `https://<endereço-da-api>/api/trails` deve mostrar `"success":true` e
     as **duas trilhas** (Agilidade Geral e Product Owner).

> Em **Settings → General**, a opção **Include files outside the root
> directory in the Build Step** precisa ficar **ligada**, como já vem por
> padrão. A API usa a pasta `apps/packages`, que fica fora de `apps/api`.

---

## Passo 3: publicar o site na Vercel

1. Na Vercel, clique de novo em **Add New… → Project** e escolha **o mesmo**
   repositório.
2. Dê outro nome, por exemplo `pipoca-agil`. O site ficará em
   `https://pipoca-agil.vercel.app` (ou parecido).
3. Em **Root Directory**, escolha **`apps/web`**.
4. **Framework Preset**: **Next.js** (a Vercel detecta sozinha).
5. Em **Environment Variables**, cadastre:

| Nome | Valor | Obrigatória? |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | endereço da API do passo 2, por exemplo `https://pipoca-agil-api.vercel.app`, **sem `/` no final** | Sim |
| `ADMIN_ACCESS_TOKEN` | **o mesmo texto** que você cadastrou em `ADMIN_ACCESS_TOKEN` na API (passo 2). É a "senha" da página de métricas: `https://<endereço-do-site>/metricas?hash=<esse texto>` | Sim, para usar a página de métricas |

6. Clique em **Deploy**. Durante a publicação, o site já busca as trilhas na
   API e gera as páginas prontas, por isso elas abrem rápido.

---

## Passo 4: ligar o site à API (CORS)

1. Copie o endereço final do site (passo 3).
2. No projeto **da API** na Vercel: **Settings → Environment Variables**,
   coloque esse endereço em `ALLOWED_ORIGINS` (por exemplo
   `https://pipoca-agil.vercel.app`). Se depois você ligar um domínio próprio,
   acrescente-o separado por vírgula:
   `https://pipoca-agil.vercel.app,https://www.seudominio.com.br`.
3. Vá em **Deployments**, clique nos três pontinhos da publicação mais recente
   e escolha **Redeploy**. Mudanças em variáveis só valem depois de publicar
   de novo.

Enquanto `ALLOWED_ORIGINS` estiver vazia, a API aceita chamadas de qualquer
site. Depois de preenchida, só os endereços da lista são aceitos.

---

## Passo 5 (opcional, recomendado): banco separado para as prévias

Cada PR gera uma **prévia** (preview) da API, que roda as migrações e o seed
no banco. Sem este passo, é o banco do site real: uma mudança com problema
numa prévia mexeria nos dados reais. O Neon resolve isso com um **branch**,
uma cópia do banco. No plano gratuito do Neon, cada projeto pode ter até 10
branches, sem custo (o plano gratuito nunca cobra nada).

1. No Neon, abra o projeto e clique em **Branches → Create branch**.
   - **Name:** `preview`
   - **Parent branch:** `main` (o banco do site real; a cópia começa com os
     mesmos dados).
   - Clique em **Create branch**.
2. Clique em **Connect**, escolha o branch **`preview`** e copie os dois
   endereços, como no passo 1: o **com pooling** (`-pooler`) e o **direto**.
3. Na Vercel, no projeto **da API**: **Settings → Environment Variables**.
   - Na linha de `DATABASE_URL`: **⋯ → Edit**, deixe marcado **só
     Production** (desmarque Preview) e salve.
   - Faça o mesmo com `DIRECT_URL`.
   - Crie de novo `DATABASE_URL`, com o endereço **com pooling do branch
     `preview`**, marcando **só Preview**.
   - Crie de novo `DIRECT_URL`, com o endereço **direto do branch
     `preview`**, marcando **só Preview**.
4. Pronto: a próxima prévia já usa a cópia. O site real não muda e não
   precisa de Redeploy.

Observação: a prévia do **site** continua chamando a API real (a variável
`NEXT_PUBLIC_API_URL`). Então, as visitas feitas numa prévia do site contam
nas métricas reais, a menos que o navegador esteja marcado para não contar
(veja "Não quero que minhas visitas contem" abaixo).

---

## Resumo das configurações

| | API | Site |
| --- | --- | --- |
| Root Directory | `apps/api` | `apps/web` |
| Framework Preset | Other | Next.js |
| Variáveis | `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `ALLOWED_ORIGINS`, `ADMIN_ACCESS_TOKEN` (+ opcionais `BASE_URL`, `LOG`) | `NEXT_PUBLIC_API_URL`, `ADMIN_ACCESS_TOKEN` |

`ADMIN_ACCESS_TOKEN` aparece nos **dois** projetos e precisa ter **o mesmo
valor** nos dois.

## Dúvidas comuns

- **A página de métricas mostra "Erro ao carregar dados de analytics".**
  Confira se `ADMIN_ACCESS_TOKEN` existe nos **dois** projetos (API e site),
  com exatamente o mesmo valor, e faça **Redeploy** dos dois. A API só entrega
  os eventos e as respostas de feedback a quem envia esse token.
- **Não quero que minhas visitas contem.** Abrir a página de métricas já
  marca aquele navegador para não ser contado (no quadro "Suas visitas" dá
  para desfazer). Para outras pessoas da equipe, ou outros aparelhos, basta
  abrir qualquer página do site com `?nao-contar=1` no final do endereço,
  por exemplo `https://<endereço-do-site>/trilhas?nao-contar=1`. Para voltar a
  contar, use `?nao-contar=0`. Vale para cada navegador separadamente.
- **Quero zerar as métricas antes dos testes com usuários.** Na página de
  métricas, no quadro "Apagar eventos antigos", escolha o dia em que os
  testes começam e clique em **Ver quantos seriam apagados**. A página mostra
  quantos eventos foram gravados antes desse dia e só apaga depois que você
  confirmar. As respostas do formulário de feedback não são apagadas. Não dá
  para desfazer.
- **Visitas de robôs.** Robôs (como as capturas de tela que a Vercel tira a
  cada publicação, buscadores e navegadores automáticos) não entram nas
  métricas: o site não envia esses eventos e a API os descarta.

- **Mudei uma variável e nada aconteceu.** Faça um **Redeploy** do projeto.
  No site, `NEXT_PUBLIC_API_URL` só é lida durante a publicação.
- **A página `/trilhas` mostra "Erro ao carregar trilhas".** O site foi
  publicado quando a API estava fora do ar ou sem trilhas. Confira, no
  passo 2, os testes `/health` e `/api/trails`, depois faça **Redeploy** do
  site.
- **A publicação da API falhou com "BASE_URL não definida".** Cadastre a
  variável `BASE_URL` com o endereço da API (passo 2) e faça **Redeploy**.
- **Quero mudar o conteúdo das trilhas.** O conteúdo vem do arquivo
  `apps/api/prisma/seed-trail.ts` e é gravado no banco a cada publicação da
  API. Por isso, mudanças feitas direto no banco (título, descrição, vídeos
  das duas trilhas) são desfeitas na próxima publicação: peça para alterar
  esse arquivo.
- **Atualizei o conteúdo das trilhas.** As páginas de trilha se
  atualizam sozinhas em até 1 hora, e a lista em `/trilhas` em até 24 horas.
  Para ver na hora, faça **Redeploy** do site.
- **Previews da Vercel:** cada publicação de teste (preview) da API roda as
  migrações e carrega as trilhas no banco configurado para Preview. Se você
  não fez o [Passo 5](#passo-5-opcional-recomendado-banco-separado-para-as-prévias),
  esse banco é o mesmo do site real.
