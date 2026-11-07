# Serviços de extração (Admin)

Tela administrativa para cadastrar e acompanhar os workers do pool de extração.

- **Rota:** `/admin/servicos-extracao`
- **Menu:** Administração → **Serviços de extração**
- **Arquivo:** `src/features/admin/pages/AdminExtractorServicesPage.tsx`

## O que a tela faz

| Ação | Comportamento |
| --- | --- |
| Listar | Nome, URL/DNS, observações, habilitado e status em tempo real |
| Criar | URL/DNS + nome + observações + habilitado |
| Editar | Todos os campos (inclusive URL/DNS) |
| Habilitar/desabilitar | Toggle; desabilitado sai da seleção/allowlist em até 30 s |
| Remover | Confirmação; jobs em execução terminam, novos não vão para o worker |
| Atualizar | Botão manual + refresh automático (serviços 30 s, status 15 s) |

## Status exibido

Cruza o cadastro (`tb_aiextractorservices`) com o heartbeat do worker (`tb_aiextractorinstances`):

- `observedStatus`: **online / offline / drenando / sem contato**;
- idade do heartbeat e último contato;
- CPU (`use`), in-flight/capacidade, reservas e versão do contrato (`offersContractVersion`);
- capabilities (plataformas que o worker executa hoje).

## Contrato consumido (API)

| Método | Rota | Uso |
| --- | --- | --- |
| `GET` | `/api/v1/admin/ai-extractor/services` | lista |
| `POST` | `/api/v1/admin/ai-extractor/services` | cria |
| `PUT` | `/api/v1/admin/ai-extractor/services/:serviceId` | edita/habilita |
| `DELETE` | `/api/v1/admin/ai-extractor/services/:serviceId` | remove |
| `GET` | `/api/v1/admin/ai-extractor/instances` | status em tempo real |

Implementação do cliente: `src/services/adminApi.ts` (`listExtractorServices`, `createExtractorService`,
`updateExtractorService`, `removeExtractorService`, `listExtractorInstances`).
Tipos: `src/types/admin.ts` (`IAdminExtractorService`, `IAdminExtractorInstance`).

## Regras de entrada

- URL/DNS sem esquema e sem caminho (a tela normaliza `https://host/` → `host`).
- URL duplicada é recusada pela API.
- `keyEnv` **não** é pedido na tela: a autenticação usa a chave única `AI_INTERNAL_KEY` do `.env`
  (decisão de produto). O campo existe apenas como legado no backend.
- `enabled=false` remove o serviço da elegibilidade e do allowlist do heartbeat.

## Testes e verificação

```bash
npm run lint
npx tsc -b
npm run test:unit
npm run build
```

- `src/services/adminApi.test.ts` cobre os 5 métodos novos (24 testes no arquivo).
- Build/lint/testes executados na entrega da tela.

## Observações

- Nenhuma mudança no fluxo de busca do usuário: a listagem continua consumindo
  `GET /api/v1/platforms/:marketplace/offers` (`data.items`) como antes.
- A tela é **admin-only** (mesma proteção das demais abas de Administração).
