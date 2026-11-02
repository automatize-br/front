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

## Verificação antes de commitar (pegadinha do `tsc`)

`npx tsc --noEmit` **na raiz não checa nada**: o `tsconfig.json` usa *project
references* com `"files": []`. Ele sai "limpo" mesmo com erro de tipo — e o
Vercel roda `tsc -b`.

```bash
npx tsc --noEmit   # ❌ falso positivo
npm run build      # ✅ tsc -b && vite build (é o que o deploy roda)
npm run lint && npm run test
```

Regra: validar com `npm run build`. Usar `--no-verify` anula justamente o hook
que pegaria o erro (`pre-commit` roda `tsc -b`, `pre-push` roda `build`).

**Conferir se o deploy chegou** (SPA com chunks por hash — hash igual = build velho):

```bash
curl -s https://app.vupia.com.br/ | grep -oE 'index-[A-Za-z0-9_-]+\.js'
```

Histórico e detalhes dos incidentes de 02/11/2026 (plano Free, seletor de nível,
limite de disparos x busca, falha de build):
`API/docs/PLANOS_CATALOGO_E_CHECKOUTS.md` §11–§12 e `API/docs/DECISIONS.md`
DEC-011/DEC-012.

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
