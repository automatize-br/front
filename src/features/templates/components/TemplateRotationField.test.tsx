import { describe, expect, it, vi } from 'vitest'
import { renderView, click } from '../../../test/render.tsx'
import TemplateRotationField from './TemplateRotationField.tsx'
import type { IMessageTemplate } from '../../../types/message.ts'

function template(templateId: string, name: string): IMessageTemplate {
  return {
    templateId,
    name,
    marketplace: null,
    content: 'Oferta {{product.name}}',
    useAi: false,
    active: true,
    isSystem: false,
    isPublic: false,
    isOwner: true,
    createdAt: '',
    updatedAt: '',
  }
}

const TEMPLATES = [template('t1', 'Template 1'), template('t2', 'Template 2')]

describe('TemplateRotationField', () => {
  it('com dois templates escolhidos dá para escolher alternar em sequência ou aleatório', async () => {
    const onRotationChange = vi.fn()
    const { container, unmount } = await renderView(
      <TemplateRotationField
        templates={TEMPLATES}
        selected={['t1', 't2']}
        onSelectedChange={() => undefined}
        rotation="sequence"
        onRotationChange={onRotationChange}
        label="Templates da mensagem"
        placeholder="Padrão da Vupia"
      />,
    )

    expect(container.textContent).toContain('Em sequência')
    expect(container.textContent).toContain('Aleatório')
    const random = [...container.querySelectorAll<HTMLButtonElement>('[role="radio"]')].find((button) =>
      button.textContent?.includes('Aleatório'),
    )
    if (!random) throw new Error('Opção Aleatório não encontrada')
    await click(random)
    expect(onRotationChange).toHaveBeenCalledWith('random')
    await unmount()
  })

  it('com um template só avisa que precisa de dois para alternar', async () => {
    const { container, unmount } = await renderView(
      <TemplateRotationField
        templates={TEMPLATES}
        selected={['t1']}
        onSelectedChange={() => undefined}
        rotation="sequence"
        onRotationChange={() => undefined}
        label="Templates da mensagem"
        placeholder="Padrão da Vupia"
      />,
    )

    expect(container.textContent).toContain('Escolha 2 ou mais para alternar as mensagens.')
    expect(container.querySelector('[role="radiogroup"]')).toBeNull()
    await unmount()
  })
})
