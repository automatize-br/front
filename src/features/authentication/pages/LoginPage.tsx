import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import { CreditCard, LockKeyhole, LogIn, Mail } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import InputField from '../../../components/ui/Input.tsx'
import { useAuthenticationStore } from '../../../stores/authenticationStore.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { useSubscriptionCheckout } from '../../../hooks/useSubscriptionCheckout.ts'
import { safeExternalUrl } from '../../../utils/urlSafety.ts'

const loginSchema = z.object({
  email: z.string().email('Informe um e-mail válido'),
  password: z.string().min(6, 'A senha deve ter pelo menos 6 caracteres'),
})

type LoginFields = { email?: string; password?: string }

export default function LoginPage() {
  const navigate = useNavigate()
  const login = useAuthenticationStore((state) => state.login)
  const { data: checkout } = useSubscriptionCheckout()
  const checkoutUrl = safeExternalUrl(checkout?.checkoutUrl)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState<LoginFields>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [needsSubscription, setNeedsSubscription] = useState(false)
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false)
  const [emailSent, setEmailSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    setNeedsSubscription(false)
    setNeedsEmailVerification(false)

    const validation = loginSchema.safeParse({ email, password })
    if (!validation.success) {
      const flattened = validation.error.flatten().fieldErrors
      setFieldErrors({
        email: flattened.email?.[0],
        password: flattened.password?.[0],
      })
      return
    }
    setFieldErrors({})

    setSubmitting(true)
    try {
      const user = await login(email, password)
      toast.success(`Bem-vindo de volta, ${user.name}!`)
      navigate('/dashboard', { replace: true })
    } catch (error) {
      const apiError = toApiError(error)
      if (apiError.code === 'PAYMENT_REQUIRED') {
        setFormError('Sua assinatura não está ativa. Ative para acessar a plataforma.')
        setNeedsSubscription(true)
        setEmailSent(apiError.emailSent === true)
        toast.error('Assinatura necessária')
      } else if (apiError.code === 'EMAIL_NOT_VERIFIED') {
        setFormError(apiError.message)
        setNeedsEmailVerification(true)
        toast.error('Confirme seu e-mail')
      } else {
        setFormError(apiError.message)
        toast.error(apiError.message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-ink">Bem-vindo à Vupia</h1>
      <p className="mt-1.5 text-sm text-muted">Transforme seus grupos em canais de venda.</p>

      <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
        <InputField
          label="E-mail"
          type="email"
          placeholder="voce@exemplo.com"
          autoComplete="email"
          icon={<Mail className="size-4" aria-hidden />}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={fieldErrors.email}
        />

        <InputField
          label="Senha"
          showPasswordToggle
          placeholder="••••••••"
          autoComplete="current-password"
          icon={<LockKeyhole className="size-4" aria-hidden />}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={fieldErrors.password}
        />

        <div className="flex justify-end">
          <Link
            to="/forgot-password"
            className="text-sm font-medium text-primary hover:underline"
          >
            Esqueceu a senha?
          </Link>
        </div>

        {formError && (
          <div
            role="alert"
            className="rounded-lg border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-sm font-medium text-danger"
          >
            {formError}
          </div>
        )}

        {needsEmailVerification && (
          <div className="space-y-1.5 rounded-lg bg-info/40 px-3.5 py-2.5 text-xs text-ink">
            <p>Confirme seu e-mail para acessar. Enviamos um novo código de verificação.</p>
            <Link
              to={`/confirmar-email?email=${encodeURIComponent(email)}`}
              className="font-semibold text-primary hover:underline"
            >
              Tenho o código — confirmar e-mail
            </Link>
          </div>
        )}

        {needsSubscription && emailSent && (
          <p className="rounded-lg bg-info/40 px-3.5 py-2.5 text-xs text-ink">
            Enviamos um e-mail com as instruções para ativar sua conta (verifique também a caixa de spam).
          </p>
        )}

        {needsSubscription && checkoutUrl && (
          <a href={checkoutUrl} target="_blank" rel="noopener noreferrer" className="block">
            <Button type="button" variant="outline" size="lg" fullWidth>
              <CreditCard className="size-4" aria-hidden />
              Ative sua assinatura
            </Button>
          </a>
        )}

        <Button type="submit" size="lg" fullWidth loading={submitting}>
          {!submitting && <LogIn className="size-4" aria-hidden />}
          {submitting ? 'Entrando...' : 'Entrar'}
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-line" aria-hidden />
        ou
        <span className="h-px flex-1 bg-line" aria-hidden />
      </div>

      <Link to="/register" className="block">
        <Button variant="outline" size="lg" fullWidth>
          Criar nova conta
        </Button>
      </Link>

      <p className="mt-5 text-center text-xs text-muted">
        Ao entrar, você concorda com os Termos de Uso e a Política de Privacidade.
      </p>
    </div>
  )
}
