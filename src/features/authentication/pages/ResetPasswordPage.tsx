import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import { ArrowLeft, KeyRound, LockKeyhole, Mail } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import InputField from '../../../components/ui/Input.tsx'
import { authenticationApi } from '../../../services/authenticationApi.ts'
import { toApiError } from '../../../services/apiClient.ts'

const resetSchema = z
  .object({
    email: z.string().email('Informe um e-mail válido'),
    token: z.string().length(6, 'O código tem 6 caracteres'),
    newPassword: z.string().min(6, 'A senha deve ter pelo menos 6 caracteres'),
    confirmPassword: z.string().min(1, 'Confirme a nova senha'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'As senhas não coincidem',
    path: ['confirmPassword'],
  })

type ResetFields = Partial<Record<'email' | 'token' | 'newPassword' | 'confirmPassword', string>>

export default function ResetPasswordPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [form, setForm] = useState({
    email: searchParams.get('email') ?? '',
    token: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [fieldErrors, setFieldErrors] = useState<ResetFields>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [resending, setResending] = useState(false)

  function update(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  // Reenvio do código (mesma rota anti-enumeração + rate limit de 5/hora)
  async function handleResendCode() {
    const validation = z.string().email().safeParse(form.email)
    if (!validation.success) {
      toast.error('Informe o e-mail para reenviar o código')
      return
    }
    setResending(true)
    try {
      await authenticationApi.forgotPassword(form.email)
      toast.success('Se o e-mail estiver cadastrado, um novo código foi enviado.')
    } catch (error) {
      toast.error(toApiError(error).message)
    } finally {
      setResending(false)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)

    const validation = resetSchema.safeParse(form)
    if (!validation.success) {
      const flattened = validation.error.flatten().fieldErrors
      setFieldErrors({
        email: flattened.email?.[0],
        token: flattened.token?.[0],
        newPassword: flattened.newPassword?.[0],
        confirmPassword: flattened.confirmPassword?.[0],
      })
      return
    }
    setFieldErrors({})

    setSubmitting(true)
    try {
      // A API espera o campo `token` (o código de 6 caracteres do email)
      await authenticationApi.resetPassword(form.email, form.token, form.newPassword)
      toast.success('Senha alterada! Entre com a nova senha.')
      navigate('/login', { replace: true })
    } catch (error) {
      const apiError = toApiError(error)
      setFormError(apiError.message)
      toast.error(apiError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Card className="p-6 sm:p-8">
      <h2 className="text-xl font-bold text-ink">Redefinir senha</h2>
      <p className="mt-1 text-sm text-muted">
        Informe o código de 6 caracteres enviado para o seu e-mail e defina a
        nova senha.
      </p>

      <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
        <InputField
          label="E-mail"
          type="email"
          placeholder="voce@exemplo.com"
          autoComplete="email"
          icon={<Mail className="size-4" aria-hidden />}
          value={form.email}
          onChange={(event) => update('email', event.target.value)}
          error={fieldErrors.email}
        />

        <InputField
          label="Código de verificação"
          placeholder="ABC123"
          maxLength={6}
          autoComplete="one-time-code"
          icon={<KeyRound className="size-4" aria-hidden />}
          value={form.token}
          onChange={(event) => update('token', event.target.value.toUpperCase())}
          error={fieldErrors.token}
          hint={
            <span>
              Use o código do <strong>último e-mail</strong> (vale 2 horas). Cada novo
              pedido invalida o anterior. 5 tentativas erradas invalidam o código.{' '}
              <button
                type="button"
                onClick={() => void handleResendCode()}
                disabled={resending}
                className="font-semibold text-primary hover:underline disabled:opacity-60"
              >
                {resending ? 'Reenviando...' : 'Reenviar código'}
              </button>
            </span>
          }
          className="tracking-[0.3em] uppercase"
        />

        <InputField
          label="Nova senha"
          showPasswordToggle
          placeholder="Mínimo 6 caracteres"
          autoComplete="new-password"
          icon={<LockKeyhole className="size-4" aria-hidden />}
          value={form.newPassword}
          onChange={(event) => update('newPassword', event.target.value)}
          error={fieldErrors.newPassword}
        />

        <InputField
          label="Confirmar nova senha"
          showPasswordToggle
          placeholder="Repita a nova senha"
          autoComplete="new-password"
          icon={<LockKeyhole className="size-4" aria-hidden />}
          value={form.confirmPassword}
          onChange={(event) => update('confirmPassword', event.target.value)}
          error={fieldErrors.confirmPassword}
        />

        {formError && (
          <div
            role="alert"
            className="rounded-lg border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-sm font-medium text-danger"
          >
            {formError}
          </div>
        )}

        <Button type="submit" size="lg" fullWidth loading={submitting}>
          {submitting ? 'Salvando...' : 'Salvar nova senha'}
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
