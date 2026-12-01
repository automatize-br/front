# PLANO DE IMPLEMENTAÇÃO — FRONTEND (Vupia)

> Dashboard SaaS de automação de anúncios de produtos de afiliados em grupos de WhatsApp
> (referência funcional: Buboflow). Plano do backend: `API/docs/PLANO_IMPLEMENTACAO.md`.

---

## 1. Stack decidida

- React 19 + TypeScript (strict — **ativar `strict: true` no tsconfig.app.json na Fase 0**; o starter vem sem strict) + Vite
- **Tailwind CSS v4** (plugin `@tailwindcss/vite`) + **componentes próprios** (sem lib de UI pesada)
- react-router (rotas) · zustand (estado local/auth/UI) · @tanstack/react-query (estado de servidor)
- axios via `services/apiClient.ts` centralizado (attach de token, refresh automático em 401, normalização de erro)
- zod (validação de formulários) · lucide-react (ícones) · sonner (toasts) · **recharts@^3** (gráficos — v3 é a compatível com React 19)
- Regras do spec: nomes em inglês no código, componentes com responsabilidade única, nenhuma chamada de API dentro de componente de UI, estados de loading/empty/error/success obrigatórios.

## 2. Design System — Tema "Facebook Family"

Cores dos serviços do Facebook/Meta para familiaridade do público (decisão de produto):

| Token | Cor | Uso |
|---|---|---|
| `primary` | `#1877F2` | botões principais, links, seleção, marca |
| `primary-hover` | `#166FE5` / `#0F62D4` | hover/active |
| `background` | `#F0F2F5` | fundo geral das páginas |
| `surface` | `#FFFFFF` | cards, sidebar, topbar |
| `text` | `#050505` | títulos/texto principal |
| `text-secondary` | `#65676B` | labels, descrições |
| `border` | `#DADDE1` / `#CED0D4` | bordas, divisores |
| `hover` | `#E4E6EB` | hover de itens de lista/menu |
| `success` / `whatsapp` | `#42B72A` / `#25D366` | toggles ativos, sucesso, ações WhatsApp |
| `danger` | `#D1242F` / `#FA383E` | erros, excluir |
| `warning` | `#F7B928` | avisos |
| `info` | `#E7F3FF` (fundo) + `#1877F2` | banners informativos |

Estilo: cantos 8px, sombras suaves, botões retangulares arredondados estilo FB, sidebar branca com seções em maiúsculas (`ESSENCIAL`, `RELATÓRIOS`, `CONFIGURAÇÕES`), topbar branca com busca global. Componentes próprios em `src/components/ui/`: Button, Input, Label, Card, Badge, Toggle/Switch, Table, Modal, Select, Tabs, Skeleton, EmptyState, Toast (sonner), Tooltip, CommandPalette.

## 3. Estrutura de pastas

```
src/
├── app/            # App.tsx, router.tsx, providers (QueryClient)
├── components/ui/  # design system próprio
├── features/<x>/   # por domínio: authentication, dashboard, whatsapp, messages,
│                   # link-conversion, products, offers, sending-groups,
│                   # monitoring-groups, segments, schedules, reports, settings
│   └── (pages, components, hooks, api)
├── layouts/        # AuthLayout, DashboardLayout (Sidebar+Topbar)
├── services/       # apiClient.ts + <dominio>Api.ts
├── stores/         # authenticationStore, uiStore, settingsStore (zustand)
├── hooks/ types/ constants/ utils/
```

## 4. Rotas

```
/login  /register  /forgot-password  /reset-password        (AuthLayout)
/dashboard                                                  (DashboardLayout, protegido)
/whatsapp  /messages  /link-conversion  /products  /products/:id
/offers (vitrine)  /segments  /sending-groups  /monitoring-groups  /schedules
/reports/sends  /reports/groups
/settings  /settings/automatic-dispatch  /settings/automation-group
/settings/templates  /settings/platforms  /settings/advanced
/account (Meu Perfil)  /subscription (Minha Assinatura)
```

Guarda de rota: sem token → `/login`; 401 com refresh falho → limpa store → `/login`.

## 5. Fases

### Fase 0 — Fundação + Tela de Login ✅ (concluída)
- [ ] Limpeza do starter: remover `*copy*`, App.css/App.tsx padrão, assets Vite (hero.png, react.svg, vite.svg), `public/icons.svg`.
- [ ] `tsconfig.app.json`: ativar `strict: true` antes de escrever qualquer código.
- [ ] Instalar deps (§1) + Tailwind v4 (`@import "tailwindcss"` + `@theme` com tokens §2 no index.css).
- [ ] `services/apiClient.ts`: baseURL `VITE_API_URL` (dev: proxy Vite `/api` → `http://localhost:2222`), attach `Authorization`, interceptor 401→refresh→retry (fila p/ requests concorrentes), erro normalizado `{ code, message }`.
- [ ] `stores/authenticationStore.ts` (zustand + persist localStorage): `{ user, accessToken, refreshToken, login(), logout(), refresh() }`.
- [ ] `services/authenticationApi.ts`: register/login/refresh/logout/me/forgot/reset (rotas reais da API: `/user/*`).
- [ ] `app/router.tsx` + `ProtectedRoute` + `AuthLayout` (painel de marca à esquerda + formulário à direita) + `DashboardLayout` (placeholder c/ sidebar+topbar).
- [ ] **Tela de Login** (entregável principal):
  - Campos email + senha (zod: email válido, senha ≥6), mostrar/ocultar senha.
  - Estados: idle/validando/carregando/erro (inline + toast)/sucesso.
  - "Esqueceu a senha?" → /forgot-password · "Criar nova conta" → /register.
  - Sucesso: chama `login` → persiste tokens → busca `/user/me` → redireciona `/dashboard`.
  - Sessão lembrada: token no localStorage + bootstrap no load da loja.
- [ ] Telas mínimas funcionais de apoio: Registro (name/lastName/email/password/confirm), Forgot (email), Reset (email + **campo `token`** no body — rotulado "código recebido por email" — + nova senha; contrato da API usa `token`, não `code`).
- [ ] Dashboard placeholder: saudação c/ nome do usuário, badge do nível, botão sair (prova o ciclo de auth completo).
- **DoD**: `npm run build` + `lint` zerados; fluxo registrar→login→me→logout funcionando contra a API real; sessão sobrevive a F5.

### Fase 1 — Área do Usuário + Assinatura (billing mockado) 🔄 (em execução)
Prioridade do produto: **deixar o usuário (customer) totalmente configurado antes das features de negócio**.
Referências visuais: `docs/000.png` (Meu Perfil), `docs/001.png` (hub Configurações + menu do usuário), `docs/002.png` (Minha Assinatura).

- **Menu do usuário** (dropdown do avatar na topbar — clonar estrutura da imagem 001):
  `Perfil` → `Configurações` → `Assinatura` → divisor → `Comunidade` (ícone pessoas; locked/futuro) → divisor → `Sair` (vermelho).
  Gatilho: avatar com iniciais + dot de status + nome + chevron.
- **`/account` — Meu Perfil** (imagem 000), 4 cards com salvamento por seção:
  1. *Dados do Usuário*: Nome Completo (editável), CPF (**read-only** após definido — helper "Não é possível alterar o CPF"), E-mail (**read-only** — helper "Não é possível alterar o e-mail"), Telefone (máscara BR).
  2. *Dados da Empresa*: Nome da Empresa, CNPJ.
  3. *Endereço* (cobrança): CEP (**auto-preenche via ViaCEP**), Endereço, Número, Bairro.
  4. *Segurança*: Senha Atual / Nova Senha / Confirmar (toggles 👁) → botão danger "Alterar Senha"; exclusão de conta (confirmação dupla).
- **`/settings` — hub Configurações** (imagem 001): grid de cards — Disparo Automático, Grupo de Automação, Site (Em breve), Templates, Plataformas, Monitoramento Automático, Configurações Avançadas. Nesta fase os cards existem e navegam quando a rota já existir; senão, estado "Em breve" (locked).
- **`/subscription` — Minha Assinatura** (imagem 002), consumindo a API em **modo mock** (`PAYMENT_PROVIDER=mock`):
  - Card *Status da Conta*: badge ATIVA, Plano Atual, Ciclo de Cobrança (R$ x/mês), Próxima Renovação.
  - Card *Histórico de Pagamentos*: tabela Vencimento | Plano | Valor | Status (badge) | Fatura (link) + ações **Alterar plano** (modal com os planos de `GET /plans`) e **Cancelar assinatura** (confirmação).
  - Card *Precisa de ajuda?*: WhatsApp + horário + botão "Suporte via WhatsApp".
  - Em modo mock, "Alterar plano" aplica o plano imediatamente (subscribe mock da API) e o badge/limites da topbar atualizam.
- **Sidebar**: ativar item `Configurações` → `/settings`; topbar: badge de plano dinâmico.
- **DoD**: perfil completo salva por seção (pessoal/empresa/endereço/senha); CPF/email imutáveis respeitados no front e na API; menu do usuário idêntico à imagem 001; assinatura mock exibe plano/histórico e troca de plano funciona de ponta a ponta.

### Fase 2 — Shell do Dashboard + Plataformas + Conversão + Produtos ✅ (concluída)
- DashboardLayout completo: sidebar colapsável com seções e locks por plano, topbar (busca global `Ctrl+K` "Pesquisar ou colar link do produto...", badge de plano, ajuda, avatar+menu), CommandPalette.
- Onboarding flutuante "Configure sua Conta" (5 passos: Plataformas → WhatsApp → Monitoramento → Grupos de Envio → Disparo com IA).
- `/settings/platforms`: cards por marketplace no padrão dos screenshots (Shopee: App ID, senha API, Sub IDs dinâmicos máx 5; Amazon: tag + Access/Secret opcionais; ML: tag + código; Netshoes: Client ID/Secret/SID + cupom nominal + cupons bloqueados; Magalu: loja parceiro) — secrets nunca re-exibidos após salvar.
- `/link-conversion`: input URL → resultado (original/afiliado/marketplace/tracking) + ações copiar/salvar produto/criar mensagem.
- `/products`: grade (imagem, badge -%OFF, marketplace, preço original riscado, preço atual, comissão), filtros (marketplace/categoria/desconto/preço/favorito/busca), detalhe, modal **Enviar Produto** (Agendar data/hora vs Enviar Agora com aviso forte + confirmação), favoritos.
- `/segments`: CRUD de segmentos.

### Fase 3 — WhatsApp e Grupos ✅ (concluída)
- `/whatsapp`: cards de instâncias (nome, status, QR para conectar, capacidades do provider, última sync, grupos conectados, desconectar/reconectar) — features desabilitadas quando capability ausente.
- `/sending-groups`: cards (total, ativos/limite), tabela (nome, conta, participantes, toggle "Enviar Ofertas"), filtros (status/conta/busca), sincronizar, paginação.
- `/monitoring-groups`: idem com toggle "Monitorar".

### Fase 4 — Templates, Mensagens, Agendamentos ✅ (concluída)
- `/settings/templates`: editor (nome, marketplace, chips de variáveis clicáveis que inserem no cursor, condicional `{Se/Senão}`, toggle "Utilizar IA" — flag persistido, efeito na Fase 5), lista com badges (marketplace/padrão/IA), toggle ativo, editar/duplicar/excluir, botão "Criar padrões" (5 templates, um por marketplace).
- `/messages`: composer (conta conectada → grupos [toggle "somente ativos" ou seleção manual] → template+produto OU texto livre → preview em balão estilo WhatsApp → **confirmação explícita com contagem de grupos** → Enviar Agora / Agendar com datetime-local).
- `/schedules`: abas Agendadas (cancelar) e Histórico (status, entregas ✓/✗/⏳ por execuções, "Reenviar falhas" quando há FAILED).
- Modal **Enviar Produto** (catálogo) funcional: conta + template (pré-seleciona o do marketplace), Agendar vs Enviar Agora com confirmação em 2 passos; estados guiados quando falta conta conectada ou template.
- Sidebar: Enviar Mensagens e Agendamentos desbloqueados; hub Configurações: card Templates ativo.

### Fase 5 — Disparo Automático + Grupo de Automação
- `/settings/automatic-dispatch`: toggle mestre, card "Como funciona?", horários início/fim, intervalo mín/máx (min), mín/máx produtos, distribuição por plataforma (validação soma=100% ou tudo zero), execuções recentes, pausar/retomar.
- `/settings/automation-group`: seleção do grupo "controle remoto" + documentação dos comandos (`enviar_produto.com`, `preview:`, `converter:`, `envio_automatico_on`) com exemplos.

#### ✅ Entregue (Fase 5 concluída — `tsc`/`lint`/`build` verdes)
- `/settings/automatic-dispatch` (`AutomaticDispatchPage.tsx`): toggle mestre (pausar/retomar via `POST /automation/pause|resume`), card "Como funciona?" (ciclo + cron de 15 min), horários início/fim, intervalo mín/máx, mín/máx produtos, distribuição por plataforma com badge de soma (0 ou 100), seleção de template + toggle "Utilizar IA", "Testar agora" (`POST /automation/test`), execuções recentes com badges de status e erro.
- `/settings/automation-group` (`AutomationGroupPage.tsx`): seleção de conta+grupo do "controle remoto" (`GET/PUT/DELETE /automation/group`), toggle ativo, remoção com confirmação em modal e card de documentação dos comandos (`enviar_produto.com`, `preview:`, `converter:`, `envio_automatico_on/off`) com exemplos.
- `/settings/ai` (`AiSettingsPage.tsx`): provedor (openai/groq/openrouter/custom), modelo, Base URL (obrigatória em custom), chave (máscara; vazio = manter atual), toggle ativo, "Testar conexão" e remoção com modal; banner de IA do sistema quando não há chave própria.
- **TemplatesPage**: botão "Melhorar com IA" (só para template já salvo) → `POST /templates/:id/improve` → painel de sugestão com **Aplicar/Descartar** (nada é persistido sem revisão).
- Hub de Configurações: cards **Disparo Automático**, **Grupo de Automação** e **Inteligência Artificial** ativos; rotas novas em `src/app/routes.tsx`.
- **Estados de erro com retry** (revisão do supervisor): as 3 páginas param de travar em skeleton/vazio quando o GET falha — mensagem amigável + botão **Tentar novamente** (`refetch`); badge de IA vira `Erro ao carregar` na falha do `GET /ai-config`.
- **Melhorar com IA usa o texto ATUAL do editor** (`POST /templates/:id/improve` com `{content}`) — sugestão parte do rascunho do usuário; recusa 422 da API é exibida como toast.
- Dropdown de grupos do grupo de automação usa `limit: 100` (teto do repositório).
- **Rebrand Vupia aplicado**: `src/index.css` centraliza os tokens da marca
  (framboesa `#c92c62` primária, ameixa `#241b23` em sidebar/topbar, branco quente
  `#faf7f5`, rosa névoa `#f4dce5`), fonte **Poppins** (com Inter de fallback),
  cards `rounded-xl` com sombra suave. Novo componente `Logo` (marca "v" framboesa +
  wordmark "vupia") em sidebar, topbar e tela de login (gradiente ameixa→framboesa
  com a tagline *Boas descobertas. Novas possibilidades.*); favicon, título e
  `theme-color` atualizados.
- **Templates padrão/públicos/privados**: a lista reúne os padrão da plataforma
  (badge "padrão", imutáveis), os públicos da comunidade (badge "público") e os privados
  (badge "privado"); só o dono vê editar/excluir/ativar e o botão de publicar
  (globo/cadeado → `PATCH /templates/:id/visibility`); quem não é dono apenas "Duplicar"
  (cópia privada). Toggle "Tornar público" no editor + aviso de que templates públicos
  são visíveis/duplicáveis por todos (só o dono altera). Botão "Criar padrões" removido
  (os padrões agora são globais).
- **Nenhum conteúdo antes da autenticação garantida**: o estado de sessão ganhou
  `sessionStatus` (`idle/validating/authenticated/unauthenticated`). No boot, sessão
  persistida só é considerada válida após `GET /user/me` (com refresh automático no
  401) — até lá o `SessionGate` bloqueia a aplicação inteira e os `RouteGuards`
  (`ProtectedRoute`/`GuestRoute`) nunca renderizam layout, páginas ou dados
  persistidos do usuário antes de `authenticated`. Sem token válido → `/login`.

### Fase 6 — Dashboard real + Relatórios
- `/dashboard`: cards (mensagens enviadas, instâncias conectadas x/y, agendamentos pendentes, grupos ativos, monitorados, produtos), gráfico de barras envios (recharts), donut status das instâncias, filtros de período (Ontem/Hoje/Últimos 7 dias/Mês atual/Últimos 30 dias).
- `/reports/sends`: totais por status + quebras por marketplace/grupo/conta + filtros.
- `/reports/groups`: total grupos/participantes/saldo diário + gráfico fluxo de participantes (entradas/saídas/saldo).

### Fase 7 — Vitrine de Ofertas
- `/offers`: vitrine de ofertas (grade pública interna), filtros, CTA afiliado.

### Fase 8 — Extras
- Telegram, cupons, comissões, contingência, tema dark, PWA/mobile.

## 6. Contrato com a API

- Base: `http://localhost:2222/api/v1` (dev via proxy Vite; API usa `env.PORT` default 2222). Respostas `{ success, data | message }`.
- Auth: `POST /user/register|login|refresh|logout|forgot-password|reset-password` (reset envia `{ email, token, newPassword }`); `GET /user/me`, `PUT /user/me`, `PUT /user/me/password`, `DELETE /user/me`. Bearer access (1h) + refresh (7d) com rotação — o interceptor trata automaticamente.
- Limites de plano (locks da sidebar, cards "ativos/limite", badge): **sempre de `GET /api/v1/plan-limits`** — nunca hardcodar no front.
- Demais endpoints por fase conforme `API/docs/PLANO_IMPLEMENTACAO.md`.

## 7. Definition of Done (por tela)

rota existe · integração com API · loading (skeleton) · empty state com próxima ação · erro amigável + retry · feedback de sucesso (toast) · responsivo · estados de permissão/capability · confirmação para ações consequentes · nenhum secret exposto · **XSS**: nunca `dangerouslySetInnerHTML` com conteúdo de produto/template/IA (sanitizar se HTML for inevitável) · CSP definida no index.html · refresh token em localStorage = risco documentado do MVP (migrar para cookie httpOnly quando a API suportar) · `tsc`/`lint` sem erros.

## 8. Segurança no Frontend (implementado)

### Proteção de rotas (router)
- `ProtectedRoute`: toda rota de app (`/dashboard`, `/account`, `/settings*`, `/subscription`, `/whatsapp`, `/link-conversion`, `/products`, `/segments`, `/sending-groups`, `/monitoring-groups`, futuros) exige `accessToken` no store — sem token → `Navigate /login`;
- `GuestRoute`: rotas de auth (`/login`, `/register`, `/forgot-password`, `/reset-password`) redirecionam usuário autenticado → `/dashboard`;
- `/` → `/dashboard`; `*` → 404;
- **Sessão expirada**: interceptor do apiClient tenta refresh single-flight em 401; falhou → `clearSession()` + toast "Sua sessão expirou — entre novamente" → o `ProtectedRoute` (reativo ao store) redireciona para `/login`. Nenhuma tela fica acessível com sessão morta.

### Recuperação de senha (fluxo garantido)
- `/forgot-password`: email → `POST /user/forgot-password` (API responde igual exista ou não a conta — anti-enumeração; rate-limit 5/h) → tela de confirmação com link "Informar código" (prefill `?email=`);
- `/reset-password`: email + **código de 6 chars** (campo `token` do contrato, auto-uppercase, hint com contador de tentativas) + nova senha + confirmação (zod) → sucesso: toast + `/login`;
- **"Reenviar código"** na própria tela de reset (respeita o rate-limit; erro vira toast);
- 5 tentativas incorretas invalidam o código (regra da API — erro exibido no form).

### Tokens e dados
- access/refresh persistidos via zustand `persist` (localStorage) + bootstrap `loadSession()` (revalida `/me` no F5, refresh automático se o access expirou);
- logout revoga o refresh token no servidor antes de limpar o store;
- nenhum segredo de provider no front (credenciais de marketplace vão só pela API, exibidas mascaradas `••••••`; reenviar a máscara preserva o segredo no servidor);
- headers de segurança no `vercel.json` (nosniff, DENY frame, referrer-policy).
