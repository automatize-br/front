/**
 * Cards da SHOPEE sem comissão informada — "Ofertas da Loja" e "Explorar ofertas".
 *
 * Regra (03/11/2026), deliberadamente ESTREITA:
 *  - Só **Shopee**: com App ID + Senha a API oficial sempre devolve
 *    `commissionRate` (validado: 19/19 itens nos 5 caminhos — ver
 *    docs/CONECTAR_SHOPEE_API.md §4.1). Item sem o dado é anúncio removido /
 *    sem acesso pela credencial → **não entra na tela**, porque não vale gastar
 *    disparo num retorno desconhecido.
 *  - **Nenhuma outra plataforma** usa este filtro: elas não informam comissão na
 *    origem e esconder os cards deixaria a tela vazia sem ganho nenhum.
 *  - **Nenhuma outra tela** usa este filtro ("Minhas ofertas", "Produtos em
 *    alta", "Plataformas → Ajuda" seguem exatamente como estavam).
 */
export function splitShopeeWithoutCommission<T extends { marketplace: string; commissionRate: number | null }>(
  items: readonly T[],
): { visible: T[]; hidden: T[] } {
  const visible: T[] = []
  const hidden: T[] = []
  for (const item of items) {
    const isShopeeWithoutRate = item.marketplace === 'shopee' && typeof item.commissionRate !== 'number'
    if (isShopeeWithoutRate) hidden.push(item)
    else visible.push(item)
  }
  return { visible, hidden }
}

/** Aviso discreto quando há cards ocultados (0 → não mostra nada). */
export function hiddenCommissionNote(hiddenCount: number): string | null {
  if (hiddenCount <= 0) return null
  const label =
    hiddenCount === 1
      ? '1 produto da Shopee sem comissão ocultado'
      : `${hiddenCount} produtos da Shopee sem comissão ocultados`
  return `${label} — a API não informou o retorno por venda.`
}
