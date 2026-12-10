# Pipoca Ágil API

API construída com Fastify, TypeScript, Prisma e Better Auth para autenticação, analytics e a base de conteúdo estruturado da plataforma.

## Setup

```bash
npm install
```

Configurar variáveis de ambiente (`.env`): basedo em `.env.example`

Publicação (Neon + Vercel): veja [`DEPLOY.md`](../../DEPLOY.md) na raiz do repositório.
A Vercel usa `api/index.mjs` (função serverless) e `vercel.json`; localmente,
`npm run dev` continua usando `src/server.ts`. A função carrega
`dist/vercel.mjs`, um único arquivo ESM gerado por `npm run build:vercel`
(`scripts/bundle-vercel.mjs`): o carregador da Vercel não aceita `require()` de
pacotes que só existem como ES module (zod, better-auth...), então o código e as
dependências vão empacotados juntos; só o Prisma fica de fora.

Para conferir localmente que a função vai carregar na Vercel, gere o pacote e
importe-o com `--no-experimental-require-module`, que faz o Node recusar
`require()` de ES module como o carregador da Vercel (com o `.env` preenchido):

```bash
npm run build:vercel && node --no-experimental-require-module --input-type=module -e "const { default: app } = await import('./dist/vercel.mjs'); await app.ready(); console.log('ok'); await app.close();"
```

## Leitura restrita e filtro de robôs

- `GET /api/analytics` e `GET /api/feedback-forms/:formId/responses` só
  respondem com o header `x-admin-token` igual à variável `ADMIN_ACCESS_TOKEN`
  (comparação em tempo constante). Sem o header: 401; token errado ou
  `ADMIN_ACCESS_TOKEN` não configurada: 403. A página `/metricas` do site envia
  esse header do servidor (o token nunca vai ao navegador), por isso o valor
  deve ser o **mesmo** nos dois projetos. As rotas `POST` (registrar evento,
  enviar resposta) continuam públicas.
- `GET /api/analytics` devolve os eventos em páginas (`limit`, até 5000, e
  `cursor` = `nextCursor` da página anterior), para nenhuma resposta passar
  do limite de 4,5 MB da Vercel. Também restritas pelo mesmo token:
  `GET /api/analytics/count?before=<data>` (conta) e
  `DELETE /api/analytics?before=<data>` (apaga) os eventos gravados antes de
  uma data, usados pela página de métricas para limpar visitas de robôs e
  testes da equipe.
- `POST /api/analytics/events` descarta, com 202 e sem gravar, eventos cujo
  `User-Agent` parece de robô (`bot`, `crawler`, `spider`, `headless`,
  `lighthouse`, `vercel`, `screenshot`), como as capturas de tela que a Vercel
  faz a cada publicação. O padrão fica em `apps/packages/schemas/bot-user-agent.ts`
  e é o mesmo usado pelo site, que nem envia esses eventos.

## Scripts

| Comando          | Descrição                       |
| ---------------- | ------------------------------- |
| `npm run dev`    | Inicia servidor em modo watch   |
| `npm run build`  | Compila TypeScript para `dist/` |
| `npm run migrate` | Aplica as migrações (`prisma migrate deploy`) |
| `npm run seed`   | Carrega trilhas e formulário de feedback |
| `npm run build:vercel` | Gera `dist/vercel.mjs`, o pacote usado pela função da Vercel |
| `npm run vercel-build` | Build da Vercel: migrações + seed + build + `build:vercel` |
| `npm start`      | Produção (requer build prévio)  |
| `npm test`       | Roda os testes (`src/**/*.test.ts`) |
| `npm run lint`   | Verifica código com ESLint      |
| `npm run format` | Formata código com Prettier     |

## Estrutura

```
src/
├── app.ts                # Configuração Fastify
├── server.ts             # Entry point
├── config/
│   ├── env.ts            # Validação de variáveis (Zod)
│   ├── logger.ts         # Logger (Pino)
│   ├── permissions.ts    # Controle de acesso (ABAC)
│   └── index.ts
├── features/             # Rotas e lógica de negócio por domínio
│   ├── auth/
│   │   └── route.ts      # Endpoints de auth
│   ├── analytics/
│   ├── trail/
│   ├── user/
│   └── video/
│   └── index.ts
├── lib/
│   ├── auth.ts           # Configuração Better Auth
│   ├── prisma.ts         # Cliente Prisma
│   ├── session.ts        # Helpers de autorização a partir da sessão
│   └── index.ts
└── plugins/              # Plugins Fastify
    ├── cors.ts
    ├── error.ts
    ├── rate-limit.ts
    ├── swagger.ts
    └── index.ts
```

## Stack

| Ferramenta                    | Propósito                                           |
| ----------------------------- | --------------------------------------------------- |
| **Fastify**                   | Framework HTTP minimalista e rápido                 |
| **TypeScript**                | Type-safe development                               |
| **Prisma**                    | ORM type-safe com PostgreSQL                        |
| **Better Auth**               | Autenticação multi-provider (email/password, OAuth) |
| **Zod**                       | Validação de esquemas runtime                       |
| **fastify-type-provider-zod** | Integração Zod + Fastify type safety                |
| **Swagger/Scalar**            | Documentação automática de API                      |
| **Rate Limiting**             | Proteção contra abuso                               |
| **CORS**                      | Controle de origem                                  |
| **Pino**                      | Logger estruturado                                  |

## Domínios Atuais

- Auth: Better Auth com basePath `/api/auth`.
- Analytics: ingestão de eventos e sumário de cliques.
- Video Management: CRUD administrativo e leitura pública de vídeos ativos.
- Trail Management: CRUD administrativo e leitura pública de trilhas publicadas.
- Trail Item Management: composição ordenada de trilhas por `contentType` + `contentId`.
- Trail Progress Tracking: registro de visualização, percentual de conclusão e status final por usuário.

## Validação & Type Safety

Usar Zod para schemas com Fastify:

```typescript
import { z } from "zod";
import { FastifyInstance } from "fastify";

export default function routes(app: FastifyInstance) {
  app.post<{ Body: { name: string } }>(
    "/",
    {
      schema: {
        body: z.object({ name: z.string() }),
        response: { 200: z.object({ id: string, name: string }) },
      },
    },
    async (request, reply) => {
      // Type-safe request/reply
    },
  );
}
```

## Configuração de Ambiente

Variáveis gerenciadas em [src/config/env.ts](src/config/env.ts) com Zod.

Adicionar novas variáveis ao `envSchema` para validação automática na inicialização.

## Logging

Logger Pino configurado em [src/config/logger.ts](src/config/logger.ts)

- `LOG=true` habilita logs estruturados
- `LOG_LEVEL` controla verbosidade (debug, info, warn, error, fatal)
- Requests com ID único (`X-Request-ID`)

## Tratamento de Erros

Handler global em [src/plugins/error.ts](src/plugins/error.ts)

Usa `http-errors` para status codes semanticamente corretos.

## Rate Limiting

Configurado em [src/plugins/rate-limit.ts](src/plugins/rate-limit.ts)

Limite: `MAX_REQUESTS_PER_MINUTE` (padrão 100 req/min)

## Documentação de API

Swagger disponível em `/documentation`

Scalar UI em `/reference`

Mantém-se sincronizado automaticamente com schemas Zod das rotas.

## Endpoints de Conteúdo

Novos endpoints REST sob `/api`:

- `GET /videos`: leitura pública de vídeos ativos com paginação e filtro por título.
- `GET /videos/:videoId`: leitura pública de vídeo ativo por id.
- `POST /videos`, `PUT /videos/:videoId`, `DELETE /videos/:videoId`: administração de vídeos por usuários ADMIN.
- `GET /trails`: leitura pública de trilhas publicadas com paginação, filtro e opção de incluir itens.
- `GET /trails/:trailId`: leitura pública de trilha publicada por id com itens ordenados.
- `POST /trails`, `PUT /trails/:trailId`, `DELETE /trails/:trailId`: administração de trilhas por usuários ADMIN.
- `POST /trails/:trailId/items`, `PUT /trails/:trailId/items/:itemId`, `DELETE /trails/:trailId/items/:itemId`: administração de itens ordenados da trilha por usuários ADMIN.
- `GET /trails/:trailId/progress`, `POST /trails/:trailId/progress/view`: leitura e atualização do progresso do usuário autenticado.

### Regras principais

- Vídeos usam soft delete com `isActive=false` e `deletedAt` preenchido.
- Trilhas publicamente visíveis precisam estar `isPublished=true`, `isActive=true` e não removidas logicamente.
- Itens da trilha usam `contentType` + `contentId`, iniciando com `VIDEO`.
- Conflitos de `position` são resolvidos com deslocamento automático.
- Progresso calcula percentual apenas sobre itens atualmente ativos/publicados.
- Conclusão da trilha depende apenas dos itens com `isRequired=true`.

## Testes

```bash
npm test
```

A suíte atual cobre autorização administrativa, leitura pública de vídeos/trilhas e regras centrais de progress tracking.

## Notas de Implementação

- Os contratos HTTP compartilhados ficam em `apps/packages/schemas` e são a fonte de verdade para request/response.
- As rotas seguem o padrão `feature.route.ts` para HTTP/schema e `feature.service.ts` para regra de negócio/acesso a dados.
- A autorização administrativa das novas features consulta o papel real do usuário no banco a partir da sessão autenticada.
- O progresso foi modelado para aceitar expansão futura de tipos de conteúdo sem quebrar a estrutura persistida.

## Build & Deploy

```bash
# Build
npm run build

# Servir
npm start
```

Output compilado em `dist/`
