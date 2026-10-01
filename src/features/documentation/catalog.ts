// ============================================================================
// Documentação — CATÁLOGO ESTÁTICO (browser-safe). Fonte única de conteúdo do
// front (sem CMS/API). Derivado do comportamento auditado da plataforma.
// ============================================================================

export interface IDocArticle {
  slug: string
  title: string
  category: string
  summary: string
  body: string[]
}

export interface IDocCategory {
  id: string
  title: string
  description: string
}

export const DOC_CATEGORIES: IDocCategory[] = [
  { id: 'primeiros-passos', title: 'Primeiros passos', description: 'Conecte, configure e comece a operar.' },
  { id: 'whatsapp', title: 'WhatsApp', description: 'Números, conexões e limites.' },
  { id: 'ofertas', title: 'Ofertas e vitrines', description: 'Organize e distribua suas ofertas.' },
  { id: 'envios', title: 'Envios e automações', description: 'Envio manual, automações e agenda.' },
  { id: 'conta', title: 'Conta e assinatura', description: 'Plano, números adicionais e segurança.' },
]

export const DOC_ARTICLES: IDocArticle[] = [
  {
    slug: 'conectar-whatsapp',
    title: 'Como conectar um número de WhatsApp',
    category: 'whatsapp',
    summary: 'Conecte um número por QR Code e gerencie suas instâncias.',
    body: [
      'Acesse **WhatsApp** no menu e clique em **Conectar WhatsApp**.',
      'Dê um nome à instância e escaneie o QR Code com o WhatsApp do número desejado.',
      'A conexão fica **ativa** assim que o pareamento conclui. Você pode sincronizar grupos, desconectar ou remover a qualquer momento.',
      'O número de conexões disponíveis depende do seu plano + números adicionais comprados.',
    ],
  },
  {
    slug: 'limite-de-numeros',
    title: 'Limite de números (plano + adicionais)',
    category: 'conta',
    summary: 'Entenda o limite efetivo e como adicionar mais números.',
    body: [
      'O limite efetivo de números = **números inclusos no plano + números adicionais** comprados.',
      'Os números adicionais têm **ciclo próprio** (não são renovados junto com o plano) e só funcionam com a **assinatura ativa**.',
      'Para adicionar mais números, acesse a **Loja** e compre um número adicional.',
    ],
  },
  {
    slug: 'vitrines',
    title: 'Vitrines: organizando suas ofertas',
    category: 'ofertas',
    summary: 'Cada vitrine é um perfil de ofertas ligado a uma conexão.',
    body: [
      'A regra é **1 vitrine por conexão de WhatsApp** (o plano inclui 1).',
      'Crie vitrines com um nome e edite apenas o nome.',
      'Novas vitrines exigem mais conexões — compre números na **Loja**.',
    ],
  },
  {
    slug: 'automacoes',
    title: 'Automações de envio',
    category: 'envios',
    summary: 'Dispare ofertas automaticamente para seus grupos.',
    body: [
      'Em **Automações**, crie quantas automações o seu plano permitir.',
      'Cada automação tem a própria janela de horário, intervalos e distribuição por marketplace.',
      'Ative/desative individualmente ou pause todas de uma vez.',
    ],
  },
  {
    slug: 'envio-manual',
    title: 'Envio manual de mensagens',
    category: 'envios',
    summary: 'Envie ofertas para grupos em poucos passos.',
    body: [
      'Em **Envio manual**, escolha os destinos (grupos), a oferta e a mensagem.',
      'Você pode enviar agora ou **agendar** para depois.',
      'Acompanhe os envios em **Próximos envios**.',
    ],
  },
  {
    slug: 'plano-e-assinatura',
    title: 'Meu plano e assinatura',
    category: 'conta',
    summary: 'Status, renovação e números adicionais.',
    body: [
      'Em **Minha Assinatura** você acompanha status, próxima renovação e histórico.',
      'A assinatura é anual e renovada automaticamente.',
      'Números adicionais aparecem separados, pois têm ciclo independente.',
    ],
  },
]

export function articleBySlug(slug: string): IDocArticle | null {
  return DOC_ARTICLES.find((article) => article.slug === slug) ?? null
}

export function articlesByCategory(categoryId: string): IDocArticle[] {
  return DOC_ARTICLES.filter((article) => article.category === categoryId)
}
