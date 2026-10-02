import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import { LockKeyhole, Mail, User, UserPlus } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import InputField from '../../../components/ui/Input.tsx'
import { useAuthenticationStore } from '../../../stores/authenticationStore.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { PLAN_CHECKOUT_URL } from '../../subscription/planCheckout.ts'

const registerSchema = z
  .object({
    name: z.string().min(2, 'Informe seu nome'),
    lastName: z.string().min(2, 'Informe seu sobrenome'),
    email: z.string().email('Informe um email válido'),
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
      // Sem auto-login: cria a conta e leva direto pro CHECKOUT (pagamento).
      // Após pagar, o usuário é redirecionado para o login (assinatura ativa).
      const user = await register({
        name: form.name,
        lastName: form.lastName,
        email: form.email,
        password: form.password,
      })
      toast.success(`Conta criada, ${user.name}! Agora ative sua assinatura para acessar.`)
      window.location.href = PLAN_CHECKOUT_URL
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
          label="Email"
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
