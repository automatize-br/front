import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import { ArrowLeft, KeyRound, Mail, MailCheck } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import InputField from '../../../components/ui/Input.tsx'
import { authenticationApi } from '../../../services/authenticationApi.ts'
import { toApiError } from '../../../services/apiClient.ts'

const forgotSchema = z.object({
  email: z.string().email('Informe um e-mail válido'),
})

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const validation = forgotSchema.safeParse({ email })
    if (!validation.success) {
      setFieldError(validation.error.flatten().fieldErrors.email?.[0] ?? null)
      return
    }
    setFieldError(null)

    setSubmitting(true)
    try {
      await authenticationApi.forgotPassword(email)
      // A API responde igual exista ou não a conta (anti enumeração)
      setSent(true)
      toast.success('Se o e-mail estiver cadastrado, o código foi enviado.')
    } catch (error) {
      toast.error(toApiError(error).message)
    } finally {
      setSubmitting(false)
    }
  }

  if (sent) {
    return (
      <Card className="p-6 text-center sm:p-8">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-success/10 text-success">
          <MailCheck className="size-7" aria-hidden />
        </span>
        <h2 className="mt-4 text-xl font-bold text-ink">Verifique seu e-mail</h2>
        <p className="mt-2 text-sm text-muted">
          Se <span className="font-semibold text-ink">{email}</span> estiver
          cadastrado, enviamos um código de verificação de 6 caracteres. Ele
          expira em 30 minutos. Se não chegar, confira Spam/Promoções — e use
          sempre o código do <strong>último</strong> e-mail.
        </p>
        <Link
          to={`/reset-password?email=${encodeURIComponent(email)}`}
          className="mt-6 block"
        >
          <Button size="lg" fullWidth>
            <KeyRound className="size-4" aria-hidden />
            Informar código
          </Button>
        </Link>
        <Link
          to="/login"
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Voltar para o login
        </Link>
      </Card>
    )
  }

  return (
    <Card className="p-6 sm:p-8">
      <h2 className="text-xl font-bold text-ink">Recuperar senha</h2>
      <p className="mt-1 text-sm text-muted">
        Informe seu e-mail e enviaremos um código de verificação.
      </p>

      <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
        <InputField
          label="E-mail"
          type="email"
          placeholder="voce@exemplo.com"
          autoComplete="email"
          icon={<Mail className="size-4" aria-hidden />}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={fieldError}
        />

        <Button type="submit" size="lg" fullWidth loading={submitting}>
          {!submitting && <KeyRound className="size-4" aria-hidden />}
          {submitting ? 'Enviando...' : 'Enviar código'}
        </Button>
      </form>

      <Link
        to="/login"
        className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Voltar para o login
      </Link>
    </Card>
  )
}
