import { useMemo, useState } from 'react'
import Button from '../../../components/ui/Button.tsx'
import Input from '../../../components/ui/Input.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import Select from '../../../components/ui/Select.tsx'
import Toggle from '../../../components/ui/Toggle.tsx'
import type {
  EngagementAccount,
  EngagementMatchMode,
  EngagementReplyMode,
  EngagementRule,
  EngagementRuleInput,
  EngagementTriggerMode,
} from '../../../types/engagement.ts'
import { ENGAGEMENT_PLATFORM_META } from '../engagementPlatformMeta.ts'

interface EngagementRuleModalProps {
  open: boolean
  rule: EngagementRule | null
  accounts: EngagementAccount[]
  submitting: boolean
  onClose: () => void
  onSubmit: (input: EngagementRuleInput, engagementRuleId?: string) => void
}

function splitList(value: string): string[] {
  return value
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

const textareaClass =
  'w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20'

export default function EngagementRuleModal({
  open,
  rule,
  accounts,
  submitting,
  onClose,
  onSubmit,
}: EngagementRuleModalProps) {
  const [engagementAccountId, setEngagementAccountId] = useState(
    () => rule?.engagementAccountId ?? accounts[0]?.engagementAccountId ?? '',
  )
  const [name, setName] = useState(() => rule?.name ?? '')
  const [externalPostId, setExternalPostId] = useState(() => rule?.externalPostId ?? '')
  const [triggerMode, setTriggerMode] = useState<EngagementTriggerMode>(
    () => rule?.triggerMode ?? 'ANY_COMMENT',
  )
  const [keywords, setKeywords] = useState(() => rule?.keywords.join(', ') ?? '')
  const [matchMode, setMatchMode] = useState<EngagementMatchMode>(
    () => rule?.matchMode ?? 'CONTAINS',
  )
  const [caseSensitive, setCaseSensitive] = useState(() => rule?.caseSensitive ?? false)
  const [replyMode, setReplyMode] = useState<EngagementReplyMode>(
    () => rule?.replyMode ?? 'APPROVAL',
  )
  const [publicReplyTemplate, setPublicReplyTemplate] = useState(
    () => rule?.publicReplyTemplate ?? '',
  )
  const [privateReplyTemplate, setPrivateReplyTemplate] = useState(
    () => rule?.privateReplyTemplate ?? '',
  )
  const [cooldownSeconds, setCooldownSeconds] = useState(() =>
    String(rule?.cooldownSeconds ?? 86_400),
  )
  const [dailyLimit, setDailyLimit] = useState(() => String(rule?.dailyLimit ?? 200))
  const [priority, setPriority] = useState(() => String(rule?.priority ?? 0))
  const [optOutKeywords, setOptOutKeywords] = useState(() => rule?.optOutKeywords.join(', ') ?? '')
  const [error, setError] = useState<string | null>(null)

  const accountOptions = useMemo(
    () =>
      accounts.map((account) => ({
        value: account.engagementAccountId,
        label: `${ENGAGEMENT_PLATFORM_META[account.platform].label} — ${
          account.displayName || account.username || account.externalAccountId
        }`,
      })),
    [accounts],
  )

  const selectedAccount = accounts.find(
    (account) => account.engagementAccountId === engagementAccountId,
  )

  function handleSubmit(): void {
    setError(null)
    if (!name.trim()) {
      setError('Dê um nome para a regra.')
      return
    }
    if (!engagementAccountId) {
      setError('Conecte uma conta antes de criar a regra.')
      return
    }
    if (!publicReplyTemplate.trim() && !privateReplyTemplate.trim()) {
      setError('Configure ao menos a resposta pública ou a mensagem direta.')
      return
    }
    if (triggerMode === 'KEYWORDS' && splitList(keywords).length === 0) {
      setError('No modo por palavra-chave, informe ao menos uma palavra.')
      return
    }
    if (!selectedAccount) {
      setError('Conta selecionada inválida.')
      return
    }

    onSubmit(
      {
        platform: selectedAccount.platform,
        engagementAccountId,
        name: name.trim(),
        externalPostId: externalPostId.trim() ? externalPostId.trim() : null,
        triggerMode,
        keywords: splitList(keywords),
        matchMode,
        caseSensitive,
        publicReplyTemplate,
        privateReplyTemplate,
        replyMode,
        cooldownSeconds: Number(cooldownSeconds) || 0,
        dailyLimit: Number(dailyLimit) || 200,
        priority: Number(priority) || 0,
        ...(optOutKeywords.trim() ? { optOutKeywords: splitList(optOutKeywords) } : {}),
      },
      rule?.engagementRuleId,
    )
  }

  return (
    <Modal
      open={open}
      title={rule ? 'Editar regra de engajamento' : 'Nova regra de engajamento'}
      description="Comentário que casar com a regra recebe resposta pública e/ou DM."
      onClose={onClose}
      className="max-w-2xl"
    >
      <div className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
        <Select
          label="Conta"
          options={accountOptions}
          value={engagementAccountId}
          onChange={setEngagementAccountId}
          disabled={Boolean(rule)}
          placeholder={accounts.length === 0 ? 'Nenhuma conta conectada' : 'Selecione a conta'}
          emptyMessage="Nenhuma conta conectada."
        />
        {accounts.length === 0 && (
          <p className="text-xs text-warning">
            Conecte uma conta em uma das plataformas acima antes de criar a regra.
          </p>
        )}

        <Input
          label="Nome da regra"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Ex.: Comentário com “link” → direct"
          maxLength={120}
        />

        <Input
          label="Post específico (opcional)"
          value={externalPostId}
          onChange={(event) => setExternalPostId(event.target.value)}
          placeholder="Vazio = qualquer post da conta"
          hint="Use o ID do post na plataforma quando a regra vale só para um conteúdo."
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Gatilho"
            options={[
              { value: 'ANY_COMMENT', label: 'Qualquer comentário' },
              { value: 'KEYWORDS', label: 'Palavra-chave' },
            ]}
            value={triggerMode}
            onChange={(value) => setTriggerMode(value as EngagementTriggerMode)}
          />
          <Select
            label="Como comparar"
            options={[
              { value: 'CONTAINS', label: 'Contém a palavra' },
              { value: 'WORD', label: 'Palavra inteira' },
              { value: 'EXACT', label: 'Comentário exato' },
            ]}
            value={matchMode}
            onChange={(value) => setMatchMode(value as EngagementMatchMode)}
          />
        </div>

        {triggerMode === 'KEYWORDS' && (
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="engagement-keywords">
              Palavras-chave
            </label>
            <input
              id="engagement-keywords"
              className={textareaClass}
              value={keywords}
              onChange={(event) => setKeywords(event.target.value)}
              placeholder="link, preço, desconto"
            />
            <p className="mt-1 text-xs text-muted">Separe por vírgula ou linha.</p>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2">
          <div>
            <p className="text-sm font-medium text-ink">Diferenciar maiúsculas/minúsculas</p>
            <p className="text-xs text-muted">Desligado = “Link” e “link” casam igual.</p>
          </div>
          <Toggle checked={caseSensitive} onChange={setCaseSensitive} label="Diferenciar maiúsculas" />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="engagement-public-reply">
            Resposta pública
          </label>
          <textarea
            id="engagement-public-reply"
            className={textareaClass}
            rows={3}
            value={publicReplyTemplate}
            onChange={(event) => setPublicReplyTemplate(event.target.value)}
            placeholder={'Oi {username}! Te enviei os detalhes no direct. 😉'}
          />
          <p className="mt-1 text-xs text-muted">
            Variáveis: {'{username}'}, {'{nome}'}, {'{comentario}'}, {'{palavra}'}, {'{conta}'},{' '}
            {'{post}'}. Separe variações com uma linha contendo apenas ---.
          </p>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="engagement-private-reply">
            Mensagem direta (DM)
          </label>
          <textarea
            id="engagement-private-reply"
            className={textareaClass}
            rows={3}
            value={privateReplyTemplate}
            onChange={(event) => setPrivateReplyTemplate(event.target.value)}
            placeholder={'Aqui está o link que você pediu: exemplo.com'}
          />
          <p className="mt-1 text-xs text-muted">
            É uma resposta reativa ao comentário (private reply), não prospecção em massa.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Modo de envio"
            options={[
              { value: 'APPROVAL', label: 'Aprovação humana (fila)' },
              { value: 'AUTO', label: 'Automático' },
            ]}
            value={replyMode}
            onChange={(value) => setReplyMode(value as EngagementReplyMode)}
          />
          <Input
            label="Prioridade"
            type="number"
            value={priority}
            onChange={(event) => setPriority(event.target.value)}
            hint="Maior vence quando mais de uma regra casa."
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Intervalo por comentarista (segundos)"
            type="number"
            min={0}
            value={cooldownSeconds}
            onChange={(event) => setCooldownSeconds(event.target.value)}
            hint="86400 = 1 resposta por pessoa por dia."
          />
          <Input
            label="Limite diário da regra"
            type="number"
            min={1}
            value={dailyLimit}
            onChange={(event) => setDailyLimit(event.target.value)}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="engagement-opt-out">
            Palavras de opt-out (opcional)
          </label>
          <input
            id="engagement-opt-out"
            className={textareaClass}
            value={optOutKeywords}
            onChange={(event) => setOptOutKeywords(event.target.value)}
            placeholder="parar, sair, cancelar"
          />
          <p className="mt-1 text-xs text-muted">
            Quem responder uma dessas palavras não recebe mais automação desta conta.
          </p>
        </div>

        {error && <p className="text-sm text-danger">{error}</p>}
      </div>

      <div className="mt-5 flex justify-end gap-2">
        <Button variant="outline" onClick={onClose} disabled={submitting}>
          Cancelar
        </Button>
        <Button onClick={handleSubmit} loading={submitting}>
          {rule ? 'Salvar alterações' : 'Criar regra'}
        </Button>
      </div>
    </Modal>
  )
}
