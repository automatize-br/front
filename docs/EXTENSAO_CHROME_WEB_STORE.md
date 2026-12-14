# Publicação da extensão na Chrome Web Store

## 0) Cadastro e taxa

- Dashboard: https://chrome.google.com/webstore/devconsole
- Cadastro: https://chrome.google.com/webstore/devconsole/register
- Taxa: **US$ 5, uma única vez** (vale para todas as extensões e atualizações da conta).
- Políticas: https://developer.chrome.com/docs/webstore/program-policies
- Publicação: https://developer.chrome.com/docs/webstore/publish

> Recomendado: publicar como **não listada** (Unlisted). O cliente recebe o link e instala com
> um clique; a extensão não aparece na busca pública.

## 1) Gerar o pacote

```bash
cd FRONT
npm run build:extension
# gera public/downloads/vupia-extensao-mercadolivre.zip
```

O ZIP contém `manifest.json`, `background.js`, `content.js`, `popup.html/js`, ícones e README.

## 2) Dados da listagem

**Nome** (até 45): `Vupia — Captura Mercado Livre`
**Nome curto**: `Vupia ML`
**Descrição curta** (até 132): `Envie produtos do Mercado Livre para a sua conta Vupia, manual ou automaticamente.`
**Categoria**: Productivity (ou Shopping)
**Idioma**: Português (Brasil)
**Homepage**: https://app.vupia.com.br
**Política de privacidade**: https://app.vupia.com.br/privacidade-extensao.html

**Descrição completa (sugestão):**

```
A extensão da Vupia conecta a sua conta de afiliado do Mercado Livre à plataforma Vupia.

O que faz:
- Envio manual: abra um produto e clique em "Enviar para Vupia".
- Coleta automática (opcional): com a coleta ativada e o navegador aberto, a extensão
  abre a listagem do Mercado Livre já logada e envia um lote de anúncios disponíveis
  para a Vupia.

Os produtos aparecem em "Produtos" na plataforma, já com o seu link de afiliado
(Tag/Código configurados em Plataformas).

- Não pede nem armazena a senha do Mercado Livre; usa apenas a sessão já existente
  no seu navegador.
- Não coleta histórico de navegação e não acessa outras abas.
- Você pode pausar a coleta automática a qualquer momento no ícone da extensão.
- O navegador só precisa estar aberto no momento da captura.
```

## 3) Permissões — justificativas para a revisão

| Permissão | Justificativa |
|---|---|
| `storage` | Guardar o token da conta Vupia no próprio navegador (removido no logout). |
| `https://*.mercadolivre.com.br/*` | Ler os dados de produto/listagem do Mercado Livre e exibir o botão de captura. |
| `https://api-scrapping.vupia.com.br/*` | Enviar o produto capturado para a conta Vupia do usuário. |

Não há código remoto, `eval`, `<all_urls>` nem acesso a outros sites.

## 4) Práticas de dados (questionário da loja)

- Coleta informações pessoais? **Sim** — e-mail da conta Vupia (login).
- Coleta informações de autenticação? **Sim** — e-mail/senha usados no login; a senha **não** é armazenada.
- Coleta conteúdo de sites? **Sim** — dados de produtos do Mercado Livre, quando o usuário clica em “Enviar para Vupia” ou quando a coleta automática está ativa.
- Histórico de navegação, localização, finanças, saúde, comunicações: **Não**.
- Vende dados? **Não**.
- Usa para fins não relacionados? **Não**.
- Usa para crédito/empréstimo? **Não**.

## 5) Instruções para o revisor (campo “Test instructions”)

Crie um **usuário de teste** com assinatura ativa e informe as credenciais. Exemplo de texto:

```
1. Instale a extensão e clique no ícone da Vupia.
2. Entre com o usuário de teste: <email> / <senha>.
3. Abra qualquer página de produto do Mercado Livre (ex.: https://www.mercadolivre.com.br/p/MLB37580942).
4. Clique no botão rosa "Enviar para Vupia" no canto inferior direito.
5. O produto é criado na conta de teste (tela Produtos).
```

> A coleta automática (listagem) pode ser pausada no popup em **“Pausar”**; o botão
> manual continua funcionando.
>
> O login exige e-mail verificado e assinatura ativa. Sem um usuário de teste válido a
> revisão pode reprovar por “não funcional”.

## 6) Screenshots

A loja exige pelo menos 1 imagem **1280×800** (ou 640×400):

1. popup da extensão com “Conectado como…”;
2. página de produto do ML com o botão “Enviar para Vupia”;
3. tela de Produtos da Vupia com o produto capturado.

## 7) Checklist de publicação

- [ ] Conta de desenvolvedor criada e taxa de US$ 5 paga.
- [ ] ZIP gerado (`npm run build:extension`).
- [ ] Política de privacidade publicada (`/privacidade-extensao.html`).
- [ ] Usuário de teste criado (e-mail verificado + assinatura ativa).
- [ ] Screenshots 1280×800.
- [ ] Listagem preenchida (nome, descrições, categoria, idioma).
- [ ] Permissões justificadas.
- [ ] Questionário de práticas de dados respondido.
- [ ] Visibilidade: **Unlisted**.
- [ ] Enviar para revisão.

## 8) Depois de aprovada

Trocar o botão do modal do Mercado Livre de “Baixar extensão (.zip)” para
**“Instalar extensão”**, apontando para a URL da loja (não listada). O ZIP continua
disponível apenas para teste interno.

## 9) Campos da página "Detalhes do app"

| Campo | Valor |
|---|---|
| Título do pacote | `Vupia — Captura Mercado Livre` |
| Resumo do pacote | `Envie produtos do Mercado Livre para a sua conta Vupia, manual ou automaticamente.` |
| Descrição | usar o texto da seção 2 acima |
| Categoria | **Produtividade** (ou Compras) |
| Idioma | **Português (Brasil)** |
| Ícone da Store (128×128) | `public/downloads/store/icon-128.png` (ou `icon-128-white.png`) |
| Vídeo promocional global | deixar vazio (opcional) |
| Prints (1280×800) | `screenshot-1-1280x800.png`, `screenshot-2-1280x800.png`, `screenshot-3-1280x800.png` |
| Bloco promocional pequeno (440×280) | `promo-440x280.png` |
| Bloco de promoção de letreiro (1400×560) | `marquee-1400x560.png` (opcional) |
| URL oficial | `https://app.vupia.com.br` (se pedir verificação, deixe vazio por enquanto) |
| URL da página inicial | `https://app.vupia.com.br` |
| URL do suporte | `https://app.vupia.com.br/tutoriais` |
| Conteúdo adulto | desligado |
| Visibilidade | **Privada** (trusted testers) para o beta — ou **Não listada** para link |

Os arquivos ficam em `FRONT/public/downloads/store/` e, após o deploy, também em
`https://app.vupia.com.br/downloads/store/<arquivo>`.

Na aba **Privacidade**, informe a política:
`https://app.vupia.com.br/privacidade-extensao.html`.

## 10) Depois de aprovada — botão "Instalar extensão"

Defina no ambiente do FRONT:

```env
VITE_EXTENSION_STORE_URL=https://chromewebstore.google.com/detail/<slug>/<id>
```

Com a variável preenchida, o modal do Mercado Livre troca "Baixar extensão (.zip)" por
**"Instalar extensão"** apontando para a loja. Sem ela, continua o ZIP de teste.

## 11) Build da LOJA para a PRÓXIMA versão (só se houver bug/melhoria) e chave pública

A **0.3.5 é a última versão aprovada**; a **0.3.7** chegou a ser enviada, mas foi
substituída pela **0.3.8** antes da revisão. A **0.3.1** corrigiu o coletor: antes ele
abria a página de PRODUTO de catálogo (`/p/MLB...`), que muitas vezes está sem
oferta/preço; agora abre a **listagem** do nicho (`lista.mercadolivre.com.br`),
que só mostra anúncios disponíveis com preço (a API manda os permalinks já capturados
para pular). A **0.3.2** removeu o campo de API do popup (endereço fixo no código).
A **0.3.3** corrigiu o deslogue:
ignora o host legado salvo e serializa o refresh de token (dois refreshes
concorrentes revogavam todas as sessões no backend). A **0.3.4** espelhou a sessão no
`chrome.storage.session` e no `localStorage`/`sessionStorage` do popup, restaurando-a
sem pedir login de novo; a **0.3.5** adicionou janela de graça/epoch para uma requisição
antiga não derrubar um login recém-feito; a **0.3.6** espera os cards da listagem
renderizarem (evita NO_OFFERS falso) e detecta melhor a página de desafio do ML; a
**0.3.8** captura um LOTE por listagem (antes só 2), reconhece mais variações de card
e usa a própria página como oferta quando o ML redireciona a busca para um produto.
A **0.3.9** corrige três falhas vistas em produção: (1) o termo da listagem vai
como **slug** (`eletronicos`, sem acento/`%`), então a busca não abre mais vazia;
(2) o card prioriza o **link direto do produto** e ignora o enlace de rastreio
`click1.ml.../count` (que não encurtava e saía cru no disparo); (3) a **imagem**
do card usa `data-src`/`srcset` (o `src` costuma ser placeholder de lazy-load),
então a oferta volta a sair com foto.
O ZIP de teste do front mantém a página POC.
Gere o pacote limpo com:

```bash
cd FRONT
npm run build:extension:store
# public/downloads/vupia-extensao-mercadolivre-store.zip (0.3.9, sem options/POC)
```

O `manifest.json` inclui a **chave pública** da extensão, o que fixa o ID
`ijagbjccnjcnkknjajncmehkpnkilkdf` tanto na instalação por ZIP quanto na loja.
Assim o login/armazenamento continuam os mesmos ao trocar de uma para a outra.

> Ao adicionar a chave, uma instalação antiga "sem chave" passa a ter outro ID.
> Nesse caso, remova a extensão antiga, carregue a nova pasta e faça login de novo.

## 11.1) Guia completo para o cliente

`https://app.vupia.com.br/guia-mercado-livre.html` — passo a passo (com telas
ilustradas) das chaves da API no DevCenter, Tag/Código, autorização OAuth,
extensão, automação e primeira oferta. Versão em PDF:
`https://app.vupia.com.br/downloads/guia-mercado-livre.pdf` (gerada da própria
página). Linkado na ajuda/modal do Mercado Livre, no modal de plataformas e nas
aulas de integração.

## 12) URL pública aprovada

`https://chromewebstore.google.com/detail/vupia-%E2%80%94-captura-mercado-l/ijagbjccnjcnkknjajncmehkpnkilkdf`

O front usa essa URL como fallback (`EXTENSION_STORE_URL` em `src/constants/extension.ts`);
`VITE_EXTENSION_STORE_URL` pode sobrescrever no build.
