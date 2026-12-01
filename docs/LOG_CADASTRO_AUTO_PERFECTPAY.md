# LOG — Cadastro automático de usuário via pagamento PerfectPay (FRONT)

> **Status:** ✅ **v8 — espelho das Rodadas 1–8 · F5 implementado e validado (lint/tsc/test/build verdes)**
> **Data:** 08/10/2026 · Projeto: `../FRONT`
> **Objetivo desta doc:** registro **sequencial** dos passos da feature vistos do FRONT (espelho de `API/docs/PLANO_CADASTRO_AUTO_PERFECTPAY.md` §9).
> **Fonte única do plano:** `API/docs/PLANO_CADASTRO_AUTO_PERFECTPAY.md` (v8 — §58). Espelho **atualizado na v8**; escopo do FRONT **implementado** em F5.

## 1. Impacto no FRONT (v3 — supera "zero alteração" da v1)

O login/fluxo de compra existente continua o mesmo, **mas há alteração de código** (correção B-12):

- **Troca obrigatória de senha no 1º login** (`mustChangePassword=true` só em contas auto-provisionadas): a API responde `403 code='PASSWORD_CHANGE_REQUIRED'` para qualquer rota fora da whitelist (`GET /user/me`, `PUT /user/me/password`).
- O usuário entra por `/login` → `POST /user/login` → `SessionGate` → `GET /user/me` (que trará `mustChangePassword`) → **`ProtectedRoute` redireciona para `/trocar-senha`** (branches condicionadas à flag — early-return exclusivo, sem loop, §42) → página nova `ForcePasswordChangePage` → `PUT /user/me/password` → **re-login** `POST /user/login` com a nova senha (a troca revoga os tokens — §40) → store → `/dashboard`.
- Limites/plano continuam vindo de `GET /plan-limits` e `GET /subscription`.
- E-mails recebidos: **(1)** `acesso/dados-acesso` (e-mail + senha) · **(2)** `assinatura-cartao/compra-confirmada` (grant). Enquanto `mustChangePassword=true`, as demais rotas da app ficam bloqueadas pela API.
- **Inalterados:** registro, verificação de e-mail, login normal, checkout e demais telas (usuários sem a flag nunca veem `/trocar-senha`).

### Arquivos a alterar (F5 da API)

| Arquivo | Mudança |
|---|---|
| `src/types/user.ts` | `mustChangePassword?: boolean` em `IUser` |
| `src/components/RouteGuards.tsx` | branches condicionadas a `mustChangePassword` (§42 — sem loop, flag `off` cai no guard normal) |
| `src/app/routes.tsx` | rota `/trocar-senha` no bloco protegido |
| `src/features/.../ForcePasswordChangePage.tsx` | **NOVA** página (senha atual/nova/confirmar → **re-login** p/ renovar sessão — §40; só usa a whitelist) |
| `src/services/apiClient.ts` | (opcional, BAIXO) 403 `PASSWORD_CHANGE_REQUIRED` → flag no store |

## 2. LOG SEQUENCIAL DE PASSOS (FRONT)

| # | Data | Passo | Status | Resultado |
|---|---|---|---|---|
| 1 | 07/10 | Leitura das docs do FRONT (`README.md`, `docs/PLANO_IMPLEMENTACAO.md`, `docs/frontend_affiliate_automation_spec.md`) | ✅ | Contratos de login/session/plano já cobrem o caso base |
| 2 | 07/10 | Plano v1 escrito na API | ✅ | — |
| 3 | 07/10 | **Rodada 1 — 2 revisores** sobre o plano | ✅ | API: A REPROVADO (9) · B APROVADO COM RESSALVAS (8) |
| 4 | 07/10 | **Rodada 2 — 2 revisores** sobre a v2 | ✅ | A APROVADO COM RESSALVAS (A-10…A-15) · B APROVADO COM RESSALVAS (B-9…B-12) — **B-12 = esta doc** |
| 5 | 07/10 | v3 da API + **esta doc reescrita** (escopo FRONT incluído) | ✅ | §26–§35 da API |
| 6 | 07/10 | **Rodada 3 — 2 revisores** sobre a v3 | ✅ | A APROVADO COM RESSALVAS (A-16, A-17) · B APROVADO COM RESSALVAS (B-13…B-20) |
| 7 | 07/10 | **v4 da API** — impacto FRONT: re-login após a troca de senha (B-16/§40) + guard com branches condicionadas à flag (B-18/§42) | ✅ | §40/§42 |
| 8 | 07/10 | **Rodada 4 — 2 revisores** sobre a v4 | ✅ | A APROVADO COM RESSALVAS (A-18) · B APROVADO COM RESSALVAS (B-21…B-24) |
| 9 | 07/10 | **Rodada 5 — 2 revisores** sobre a v5 | ✅ | A APROVADO COM RESSALVAS (A-19…A-21) · B APROVADO COM RESSALVAS (B-25…B-27) — **B-26 = esta doc** |
| 10 | 07/10 | **v6 da API** — sem impacto FRONT (§52–§56 são backend/testes) | ✅ | — |
| 11 | 07/10 | **Rodada 6 — 2 revisores** sobre a v6 | ✅ | A APROVADO COM RESSALVAS (A-22, A-23) · B APROVADO COM RESSALVAS (B-28…B-30) |
| 12 | 07/10 | **v7 da API** — só redação (§57), sem impacto FRONT | ✅ | — |
| 13 | 07/10 | **Rodada 7 — 2 revisores** sobre a v7 (sanidade) | ✅ | A APROVADO COM RESSALVAS (C-1…C-4) · B APROVADO COM RESSALVAS (C-1…C-4) — v8 liberado |
| 14 | 08/10 | **F5** — código FRONT (`types` + `RouteGuards` + rota + página) | ✅ | `types/user.ts` + `RouteGuards.tsx` + `routes.tsx` + `ForcePasswordChangePage.tsx` |
| 15 | 08/10 | Validação: `npm run lint` + `npx tsc -b` + `npm run test` + `npm run build` | ✅ | `lint` OK · `tsc -b` OK · `vitest 43/43` · `vite build` OK |
| 16 | 08/10 | **Rodada 8 — 2 revisores** sobre a implementação (F4+F5) | ✅ | A APROVADO COM RESSALVAS (0 bloqueadores) · B APROVADO COM RESSALVAS (0 bloqueadores) — ordem §11→§12→§36 corrigida |

## 3. Checklist de verificação manual (após F5)

- [ ] Conta nova (auto-provisionada) loga com `e-mail + 12345678` e é **redirecionada para `/trocar-senha`** (não chega no `/dashboard` antes de trocar).
- [ ] Na troca: senha atual `12345678`, nova senha válida → re-login automático → cai no `/dashboard` sem novo redirect (sessão não expira em ≤1h — §40).
- [ ] Tentar rota protegida com `mustChangePassword=true` (ex.: abrir `/dashboard` direto na URL) → cai em `/trocar-senha` (sem loop com `/subscription` mesmo com `level=none`).
- [ ] Após o grant: badge de plano na topbar mostra o plano (não `none`); `/subscription` exibe ATIVA + próxima renovação.
- [ ] Usuário de registro **normal** nunca vê `/trocar-senha` nem recebe 403 `PASSWORD_CHANGE_REQUIRED`.
- [ ] E-mail `acesso/dados-acesso` chega (SPF/DKIM — ver `API/docs/PENDENCIAS.md`).
