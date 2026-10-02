import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { z } from 'zod'
import { CheckCircle2, CreditCard, LockKeyhole, Mail, ShieldCheck, User, UserPlus } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import InputField from '../../../components/ui/Input.tsx'
import { authenticationApi } from '../../../services/authenticationApi.ts'
import { useAuthenticationStore } from '../../../stores/authenticationStore.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { useSubscriptionCheckout } from '../../../hooks/useSubscriptionCheckout.ts'
import { safeExternalUrl } from '../../../utils/urlSafety.ts'

const registerSchema = z
  .object({
    name: z.string().min(2, 'Informe seu nome'),
    lastName: z.string().min(2, 'Informe seu sobrenome'),
    email: z.string().email('Informe um e-mail válido'),
    password: z.string().min(6, 'A senha deve ter pelo menos 6 caracteres'),
    confirmPassword: z.string().min(1, 'Confirme a senha'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'As senhas não coincidem',
    path: ['confirmPassword'],
  })

type RegisterFields = Partial<Record<'name' | 'lastName' | 'email' | 'password' | 'confirmPassword', string>>

export default function RegisterPage() {
  const register = useAuthenticationStore((state) => state.register)
  const { data: checkout } = useSubscriptionCheckout()
  const checkoutUrl = safeExternalUrl(checkout?.checkoutUrl)

  const [form, setForm] = useState({
    name: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [fieldErrors, setFieldErrors] = useState<RegisterFields>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  // Após criar a conta, mostramos a tela de "ativação" (intersticial): primeiro
  // CONFIRMAR O E-MAIL (obrigatório p/ liberar a concessão) e depois o checkout.
  const [createdEmail, setCreatedEmail] = useState<string | null>(null)
  const [emailConfirmed, setEmailConfirmed] = useState(false)
  const [verifyCode, setVerifyCode] = useState('')

  const verify = useMutation({
    mutationFn: () => authenticationApi.verifyEmail(createdEmail ?? '', verifyCode.trim()),
    onSuccess: () => {
      setEmailConfirmed(true)
      toast.success('E-mail confirmado!')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const [resendCooldown, setResendCooldown] = useState(false)
  const resend = useMutation({
    mutationFn: () => authenticationApi.resendVerification(createdEmail ?? ''),
    onSuccess: (result) => {
      toast.success(result.message)
      setResendCooldown(true)
      window.setTimeout(() => setResendCooldown(false), 60_000)
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  function update(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)

    const validation = registerSchema.safeParse(form)
    if (!validation.success) {
      const flattened = validation.error.flatten().fieldErrors
      setFieldErrors({
        name: flattened.name?.[0],
        lastName: flattened.lastName?.[0],
        email: flattened.email?.[0],
        password: flattened.password?.[0],
        confirmPassword: flattened.confirmPassword?.[0],
      })
      return
    }
    setFieldErrors({})

    setSubmitting(true)
    try {
      // Sem auto-login: cria a conta e mostra a tela de ativação (intersticial),
      // que leva ao CHECKOUT. Só entra após a assinatura ficar ativa.
      await register({
        name: form.name,
        lastName: form.lastName,
        email: form.email,
        password: form.password,
      })
      setCreatedEmail(form.email.trim())
    } catch (error) {
      const apiError = toApiError(error)
      setFormError(apiError.message)
      toast.error(apiError.message)
    } finally {
      setSubmitting(false)
    }
  }

  // Intersticial pós-cadastro: confirmar e-mail (obrigatório) → ativar assinatura → login
  if (createdEmail) {
    return (
      <Card className="p-6 text-center sm:p-8">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-success/10 text-success">
          {emailConfirmed ? <ShieldCheck className="size-6" aria-hidden /> : <CheckCircle2 className="size-6" aria-hidden />}
        </span>

        {emailConfirmed ? (
          <>
            <h2 className="mt-4 text-xl font-bold text-ink">E-mail confirmado!</h2>
            <p className="mt-2 text-sm text-muted">
              Tudo pronto. Para acessar a plataforma, ative sua assinatura.
            </p>
            <div className="mt-6 space-y-3">
              {checkoutUrl ? (
                <a href={checkoutUrl} target="_blank" rel="noopener noreferrer" className="block">
                  <Button size="lg" fullWidth>
                    <CreditCard className="size-4" aria-hidden />
                    Ir para o pagamento
                  </Button>
                </a>
              ) : (
                <p className="text-xs text-muted">Checkout indisponível no momento. Tente novamente mais tarde.</p>
              )}
              <Link to="/login" className="block text-sm font-semibold text-primary hover:underline">
                Já ativei — entrar
              </Link>
            </div>
          </>
        ) : (
          <>
            <h2 className="mt-4 text-xl font-bold text-ink">Confirme seu e-mail</h2>
            <p className="mt-2 text-sm text-muted">
              Enviamos um código de 6 caracteres para <strong className="text-ink">{createdEmail}</strong>.
              Confirme para continuar.
            </p>
            <div className="mt-5 flex items-center justify-center gap-2">
              <input
                value={verifyCode}
                onChange={(event) => setVerifyCode(event.target.value.toUpperCase())}
                placeholder="Código"
                maxLength={6}
                inputMode="text"
                className="h-11 w-32 rounded-lg border border-line-strong bg-surface px-3 text-center text-sm font-semibold tracking-widest text-ink outline-none focus:border-primary"
              />
              <Button
                loading={verify.isPending}
                disabled={verifyCode.trim().length !== 6}
                onClick={() => verify.mutate()}
              >
                Confirmar
              </Button>
            </div>
            <button
              type="button"
              className="mt-4 text-sm font-medium text-primary hover:underline disabled:opacity-60"
              disabled={resend.isPending || resendCooldown}
              onClick={() => resend.mutate()}
            >
              {resendCooldown ? 'Aguarde para reenviar…' : 'Reenviar código'}
            </button>
          </>
        )}
      </Card>
    )
  }

  return (
    <Card className="p-6 sm:p-8">
      <h2 className="text-xl font-bold text-ink">Criar nova conta</h2>
      <p className="mt-1 text-sm text-muted">
        Crie sua conta e ative o plano para liberar o acesso à plataforma.
      </p>

      <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <InputField
            label="Nome"
            placeholder="Seu nome"
            autoComplete="given-name"
            icon={<User className="size-4" aria-hidden />}
            value={form.name}
            onChange={(event) => update('name', event.target.value)}
            error={fieldErrors.name}
          />
          <InputField
            label="Sobrenome"
            placeholder="Seu sobrenome"
            autoComplete="family-name"
            icon={<User className="size-4" aria-hidden />}
            value={form.lastName}
            onChange={(event) => update('lastName', event.target.value)}
            error={fieldErrors.lastName}
          />
        </div>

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
          label="Senha"
          showPasswordToggle
          placeholder="Mínimo 6 caracteres"
          autoComplete="new-password"
          icon={<LockKeyhole className="size-4" aria-hidden />}
          value={form.password}
          onChange={(event) => update('password', event.target.value)}
          error={fieldErrors.password}
        />

        <InputField
          label="Confirmar senha"
          showPasswordToggle
          placeholder="Repita a senha"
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
          {!submitting && <UserPlus className="size-4" aria-hidden />}
          {submitting ? 'Criando conta...' : 'Criar conta'}
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-muted">
        Já tem uma conta?{' '}
        <Link to="/login" className="font-semibold text-primary hover:underline">
          Entrar
        </Link>
      </p>
    </Card>
  )
}
