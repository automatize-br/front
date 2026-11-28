import { useState } from 'react'
import Button from '../../../components/ui/Button.tsx'
import Input from '../../../components/ui/Input.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import type { EngagementRule, EngagementSimulation } from '../../../types/engagement.ts'

interface EngagementSimulateModalProps {
  open: boolean
  rule: EngagementRule | null
  running: boolean
  result: EngagementSimulation | null
  onClose: () => void
  onRun: (input: {
    commentText: string
    commenterUsername?: string
    externalPostId?: string
  }) => void
}

const textareaClass =
  'w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20'

export default function EngagementSimulateModal({
  open,
  rule,
  running,
  result,
  onClose,
  onRun,
}: EngagementSimulateModalProps) {
  const [commentText, setCommentText] = useState('quero o link')
  const [commenterUsername, setCommenterUsername] = useState('maria')
  const [externalPostId, setExternalPostId] = useState(() => rule?.externalPostId ?? '')

  return (
    <Modal
      open={open}
      title="Simular regra"
      description="Teste o gatilho e veja o texto renderizado. Nada é enviado nem gravado."
      onClose={onClose}
      className="max-w-xl"
    >
      <div className="space-y-4">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="engagement-sim-comment">
            Comentário
          </label>
          <textarea
            id="engagement-sim-comment"
            className={textareaClass}
            rows={3}
            value={commentText}
            onChange={(event) => setCommentText(event.target.value)}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Usuário do comentarista"
            value={commenterUsername}
            onChange={(event) => setCommenterUsername(event.target.value)}
          />
          <Input
            label="ID do post (opcional)"
            value={externalPostId}
            onChange={(event) => setExternalPostId(event.target.value)}
          />
        </div>

        {result && (
          <div className="space-y-2 rounded-xl border border-line bg-hover/40 p-3">
            <p className="text-sm font-semibold text-ink">
              {result.matched
                ? `Casou${result.matchedKeyword ? ` pela palavra “${result.matchedKeyword}”` : ''}.`
                : 'Não casou com esta regra.'}
            </p>
            {result.matched && (
              <>
                {result.publicReplyText && (
                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-muted">Resposta pública</p>
                    <p className="whitespace-pre-wrap text-sm text-ink">{result.publicReplyText}</p>
                  </div>
                )}
                {result.privateReplyText && (
                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-muted">Mensagem direta</p>
                    <p className="whitespace-pre-wrap text-sm text-ink">{result.privateReplyText}</p>
                  </div>
                )}
                <p className="text-xs text-muted">
                  {result.wouldQueue
                    ? 'Entraria na fila de aprovação.'
                    : 'Seria enviado automaticamente.'}
                </p>
              </>
            )}
          </div>
        )}
      </div>

      <div className="mt-5 flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>
          Fechar
        </Button>
        <Button
          onClick={() =>
            onRun({
              commentText,
              ...(commenterUsername.trim() ? { commenterUsername: commenterUsername.trim() } : {}),
              ...(externalPostId.trim() ? { externalPostId: externalPostId.trim() } : {}),
            })
          }
          loading={running}
        >
          Simular
        </Button>
      </div>
    </Modal>
  )
}
