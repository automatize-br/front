Vupia — Extensão de Captura do Mercado Livre
============================================

O que faz
---------
Envia produtos do Mercado Livre para a sua conta Vupia. O produto aparece em
"Minhas ofertas" (e em "Produtos") na plataforma, já com o seu link de
afiliado (Tag/Código configurados em Plataformas).

- Envio manual: abra um produto e clique em "Enviar para Vupia".
- Coleta automática (opcional): com a coleta ativada e o navegador aberto, a
  extensão valida os produtos do catálogo do Mercado Livre já logado e envia um
  lote de anúncios disponíveis para a sua conta (ou usa a listagem quando não
  há catálogo disponível).

Não guarda a senha do Mercado Livre. A extensão usa a sessão que já existe no
seu navegador e guarda apenas o seu token da Vupia. Ela não lê histórico de
navegação e não acessa outras abas.

Como instalar (Chrome, Edge ou Brave)
-------------------------------------
1. Descompacte este arquivo em uma pasta.
2. Abra chrome://extensions (ou edge://extensions).
3. Ative o "Modo do desenvolvedor" (canto superior direito).
4. Clique em "Carregar sem compactação" e selecione a pasta descompactada.
5. Clique no ícone da Vupia na barra do navegador e entre com sua conta Vupia.

Como usar
---------
Envio manual:
1. Abra um produto no Mercado Livre (você precisa estar logado no ML).
2. Clique no botão rosa "Enviar para Vupia" no canto inferior direito.
3. Aguarde "Enviado ✓". O produto aparece em Minhas ofertas e em Produtos.

Coleta automática (opcional):
1. Clique no ícone da Vupia e deixe a coleta ativada.
2. Mantenha o navegador aberto. A cada rodada a extensão abre a listagem do
   Mercado Livre e envia um lote de anúncios disponíveis.
3. Use "Pausar" no popup para interromper a coleta.

Observações
-----------
- O navegador precisa estar aberto no momento da captura.
- Depois de enviado, a plataforma pode agendar/enviar a oferta mesmo com o
  navegador fechado.
- Se o botão não aparecer, recarregue a página do produto.
- Se aparecer "Faça login na extensão", clique no ícone da Vupia e entre.
- Se o Mercado Livre pedir verificação, a coleta pausa sozinha por 1 hora para
  proteger a sua conta.

Teste de coleta (POC)
---------------------
1. Clique no ícone da Vupia -> "Abrir teste de coleta (POC)".
2. Cole até 5 URLs de produtos DISPONÍVEIS (com preço).
3. Mantenha a aba aberta e clique em "Iniciar teste".
4. O teste abre cada produto em aba oculta, lê preço e mostra sucesso/tempo/desafio.
Nada é enviado para a API nesta etapa.
