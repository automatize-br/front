// ============================================================================
// render — util MÍNIMO de teste de componente (jsdom): monta com createRoot +
// act, SEM @testing-library (a dependência não existe no projeto).
// ============================================================================

import { act, type JSX } from 'react'
import { createRoot } from 'react-dom/client'

// Sinaliza ao React 19 que este ambiente é de teste (aviso do act silenciado)
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

export interface RenderResult {
  container: HTMLElement
  unmount: () => void
}

export async function renderView(ui: JSX.Element): Promise<RenderResult> {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => root.render(ui))
  const unmount = async (): Promise<void> => {
    await act(async () => root.unmount())
    container.remove()
  }
  return { container, unmount: () => void unmount() }
}

export function queryByTestId(container: HTMLElement, testId: string): HTMLElement | null {
  return container.querySelector(`[data-testid="${testId}"]`)
}

export function queryAllByTestId(container: HTMLElement, prefix: string): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(`[data-testid^="${prefix}"]`)]
}

export async function click(element: Element): Promise<void> {
  await act(async () => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  })
}
