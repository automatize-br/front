# Vupia — Frontend

Aplicação React + TypeScript + Vite (Tailwind v4). Consome a API (`automatize.api`).

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento (proxy `/api` → `http://localhost:2222`) |
| `npm run build` | Build de produção (`tsc -b && vite build`) |
| `npm run lint` | ESLint |
| `npm run test` / `test:unit` | Testes unitários (Vitest + jsdom) |
| `npm run test:watch` | Vitest em modo watch |

## Variáveis de ambiente (`.env`)

| Variável | Uso |
|---|---|
| `VITE_API_URL` | URL base da API. **Vazio** = proxy do Vite (`/api` → `localhost:2222`) |

## Git hooks (Husky)

- **pre-commit**: `lint` + `tsc -b` + testes unitários (Vitest).
- **pre-push**: `build` de produção.
- Emergência: `git commit --no-verify` / `git push --no-verify`.

## Checkout (assinaturas)

Todas as compras são feitas no **checkout hospedado da PerfectPay**; o acesso aos produtos é liberado pelo **webhook**.

- **Plano**: botão "Assinar/Alterar assinatura" em **Minha Assinatura** abre o **link fixo** do checkout (constante no código, sem env).
- **Número adicional**: botão leva à **Loja** (`/store`), que lista os pacotes de conexão com os links de checkout vindos da API.
- **Perfil** (`/account`): card **"Meu Plano"** (valor, ciclo, situação, período, limites e recursos).

Arquivos principais:

```
src/features/subscription/pages/SubscriptionPage.tsx   # "Minha Assinatura" (links de checkout)
src/services/planApi.ts                                 # GET /subscription · /plan-limits
src/features/account/components/PlanSummaryCard.tsx     # "Meu Plano" no perfil
```

> Backend: `API/docs/INTEGRACAO_PERFECTPAY.md`.
