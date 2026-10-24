import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { resultKey, saveProduct } from './productSaveInput.ts'
import type { MarketplaceProductSearchResult } from '../../types/marketplace.ts'
import type { IProduct } from '../../types/product.ts'

export function useBulkSave(results: MarketplaceProductSearchResult[]) {
  const queryClient = useQueryClient()
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set())
  const [savedProducts, setSavedProducts] = useState<Record<string, IProduct>>({})
  const [previousResults, setPreviousResults] = useState<MarketplaceProductSearchResult[] | null>(null)

  if (previousResults !== results) {
    setPreviousResults(results)
    if (selectedKeys.size > 0) setSelectedKeys(new Set())
  }

  const selectable = useMemo(
    () => results.filter((result) => Boolean(result.permalink) && !savedProducts[resultKey(result)]),
    [results, savedProducts],
  )
  const selectableCount = selectable.length
  const allSelected = selectableCount > 0 && selectable.every((result) => selectedKeys.has(resultKey(result)))

  function isSelected(result: MarketplaceProductSearchResult): boolean {
    return selectedKeys.has(resultKey(result))
  }

  function toggle(result: MarketplaceProductSearchResult, value: boolean): void {
    const key = resultKey(result)
    setSelectedKeys((current) => {
      const next = new Set(current)
      if (value) next.add(key)
      else next.delete(key)
      return next
    })
  }

  function toggleAll(value: boolean): void {
    setSelectedKeys(value ? new Set(selectable.map((result) => resultKey(result))) : new Set())
  }

  const mutation = useMutation({
    mutationFn: async () => {
      const selected = results.filter((result) => selectedKeys.has(resultKey(result)))
      let ok = 0
      let fail = 0
      for (const result of selected) {
        try {
          const product = await saveProduct(result)
          ok += 1
          setSavedProducts((current) => ({ ...current, [resultKey(result)]: product }))
        } catch {
          fail += 1
        }
      }
      return { ok, fail }
    },
    onSuccess: ({ ok, fail }) => {
      void queryClient.invalidateQueries({ queryKey: ['products'] })
      setSelectedKeys(new Set())
      if (ok > 0) toast.success(`${ok} produto(s) salvo(s)!`)
      if (fail > 0) toast.error(`${fail} não puderam ser salvos.`)
    },
  })

  function saveSelected(): void {
    mutation.mutate()
  }

  return {
    selectedKeys,
    isSelected,
    toggle,
    allSelected,
    toggleAll,
    savedProducts,
    saveSelected,
    saving: mutation.isPending,
    selectableCount,
  }
}
