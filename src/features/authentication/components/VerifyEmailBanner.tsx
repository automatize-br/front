import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { MailWarning } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import { authenticationApi } from '../../../services/authenticationApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { useAuthenticationStore } from '../../../stores/authenticationStore.ts'

// ============================================================================
// Banner de verificação de e-mail — exibido enquanto o e-mail não é confirmado.
// Sem isso, a concessão de assinatura fica em revisão manual (Fase B).
// ============================================================================

export default function VerifyEmailBanner() {
  const user = useAuthenticationStore((state) => state.user)
  const setUser = useAuthenticationStore((state) => state.setUser)
  const [code, setCode] = useState('')
  const [resendCooldown, setResendCooldown] = useState(false)

  const verify = useMutation({
    mutationFn: (value: string) => authenticationApi.verifyEmail(user?.email ?? '', value),
    onSuccess: (updated) => {
      setUser(updated)
      toast.success('E-mail confirmado!')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const resend = useMutation({
    mutationFn: () => authenticationApi.resendVerification(user?.email ?? ''),
    onSuccess: (result) => {
      toast.success(result.message)
      setResendCooldown(true)
      window.setTimeout(() => setResendCooldown(false), 60_000)
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  if (!user || user.emailVerified !== false) return null

  return (
    <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-warning/30 bg-warning/10 p-4">
      <MailWarning className="size-5 shrink-0 text-warning" aria-hidden />
      <div className="min-w-[220px] flex-1">
        <p className="text-sm font-semibold text-ink">Confirme seu e-mail</p>
        <p className="text-xs text-muted">
          Enviamos um código para <strong>{user.email}</strong>. Confirme para liberar todos os recursos.
        </p>
      </div>
      <input
        value={code}
        onChange={(event) => setCode(event.target.value.toUpperCase())}
        placeholder="Código"
        maxLength={6}
        className="h-9 w-28 rounded-lg border border-line-strong bg-surface px-3 text-center text-sm font-semibold tracking-widest text-ink outline-none focus:border-primary"
      />
      <Button
        disabled={code.trim().length !== 6 || verify.isPending}
        loading={verify.isPending}
        onClick={() => verify.mutate(code.trim())}
      >
        Confirmar
      </Button>
      <Button variant="ghost" loading={resend.isPending} disabled={resendCooldown} onClick={() => resend.mutate()}>
        {resendCooldown ? 'Aguarde…' : 'Reenviar'}
      </Button>
    </div>
  )
}
