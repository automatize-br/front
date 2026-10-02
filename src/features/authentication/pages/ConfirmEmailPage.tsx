import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { CheckCircle2, Loader2, MailWarning } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import InputField from '../../../components/ui/Input.tsx'
import { authenticationApi } from '../../../services/authenticationApi.ts'
import { toApiError } from '../../../services/apiClient.ts'

// Página pública de confirmação de e-mail.
//  • Com ?email&code (magic link do e-mail) → confirma automaticamente.
//  • Sem link / se falhar → formulário manual (e-mail + código).
export default function ConfirmEmailPage() {
  const [searchParams] = useSearchParams()
  const linkEmail = searchParams.get('email') ?? ''
  const linkCode = searchParams.get('code') ?? ''
  const hasLink = Boolean(linkEmail && linkCode)

  const [email, setEmail] = useState(linkEmail)
  const [code, setCode] = useState(linkCode)

  const auto = useQuery({
    queryKey: ['confirm-email', linkEmail, linkCode],
    queryFn: () => authenticationApi.verifyEmail(linkEmail, linkCode),
    enabled: hasLink,
    retry: false,
  })

  const manual = useMutation({
    mutationFn: () => authenticationApi.verifyEmail(email.trim(), code.trim()),
    onSuccess: () => toast.success('E-mail confirmado!'),
    onError: (error) => toast.error(toApiError(error).message),
  })

  const done = auto.isSuccess || manual.isSuccess
  const checking = auto.isLoading || manual.isPending
  const errorText = manual.isError
    ? toApiError(manual.error).message
    : auto.isError
      ? toApiError(auto.error).message
      : ''

  if (done) {
    return (
      <Card className="p-6 text-center sm:p-8">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-success/10 text-success">
          <CheckCircle2 className="size-7" aria-hidden />
        </span>
        <h2 className="mt-4 text-xl font-bold text-ink">E-mail confirmado!</h2>
        <p className="mt-2 text-sm text-muted">Tudo certo! Agora ative sua assinatura para acessar a plataforma.</p>
        <Link to="/login" className="mt-6 block">
          <Button size="lg" fullWidth>Entrar</Button>
        </Link>
      </Card>
    )
  }

  return (
    <Card className="p-6 sm:p-8">
      <div className="text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-info text-primary">
          {checking ? <Loader2 className="size-7 animate-spin" aria-hidden /> : <MailWarning className="size-7" aria-hidden />}
        </span>
        <h2 className="mt-4 text-xl font-bold text-ink">{checking ? 'Confirmando…' : 'Confirme seu e-mail'}</h2>
        <p className="mt-2 text-sm text-muted">
          {errorText || 'Informe o e-mail da conta e o código de 6 caracteres que enviamos.'}
        </p>
      </div>

      <form
        className="mt-6 space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          manual.mutate()
        }}
      >
        <InputField
          label="E-mail"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <InputField
          label="Código"
          maxLength={6}
          value={code}
          onChange={(event) => setCode(event.target.value.toUpperCase())}
        />
        <Button
          type="submit"
          size="lg"
          fullWidth
          loading={manual.isPending}
          disabled={!email.trim() || code.trim().length !== 6}
        >
          Confirmar
        </Button>
      </form>

      <p className="mt-5 text-center text-xs text-muted">
        Não recebeu? Verifique a caixa de spam ou{' '}
        <Link to="/login" className="text-primary hover:underline">
          volte ao login
        </Link>{' '}
        para reenviar.
      </p>
    </Card>
  )
}
