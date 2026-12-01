import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'

// ============================================================================
// useModalLayer — comportamento de camada modal (padrão Vupia, sem deps):
//   • pilha de camadas: só a do TOPO trata ESC (AlertDialog dentro de Sheet
//     fecha só o de cima);
//   • scroll do body travado por contagem (só destrava quando a última fecha);
//   • focus trap (foca o 1º focável, cicla o Tab, restaura o foco ao fechar).
// ============================================================================

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

const layerStack: symbol[] = []
let previousBodyOverflow: string | null = null

function isVisible(element: HTMLElement): boolean {
  if (element.hasAttribute('hidden') || element.getAttribute('aria-hidden') === 'true') return false
  return element.offsetParent !== null || element.getClientRects().length > 0
}

export function useModalLayer<T extends HTMLElement>(
  ref: RefObject<T | null>,
  active: boolean,
  onClose: () => void,
): void {
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    if (!active) return
    const node = ref.current
    if (!node) return

    const layerId = Symbol('modal-layer')
    layerStack.push(layerId)
    if (layerStack.length === 1) {
      previousBodyOverflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'
    }

    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const focusable = () => Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(isVisible)
    const first = focusable()[0]
    ;(first ?? node).focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (layerStack[layerStack.length - 1] !== layerId) return
      if (event.key === 'Escape') {
        event.preventDefault()
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab') return
      const items = focusable()
      if (items.length === 0) {
        event.preventDefault()
        node.focus()
        return
      }
      const firstItem = items[0]
      const lastItem = items[items.length - 1]
      if (!firstItem || !lastItem) return
      const current = document.activeElement
      if (event.shiftKey && (current === firstItem || current === node)) {
        event.preventDefault()
        lastItem.focus()
      } else if (!event.shiftKey && current === lastItem) {
        event.preventDefault()
        firstItem.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      const index = layerStack.indexOf(layerId)
      if (index !== -1) layerStack.splice(index, 1)
      if (layerStack.length === 0) {
        document.body.style.overflow = previousBodyOverflow ?? ''
        previousBodyOverflow = null
      }
      previousFocus?.focus()
    }
  }, [ref, active])
}
