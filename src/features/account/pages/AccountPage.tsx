import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ArrowLeft, LockKeyhole, Mail, Phone, Save, Trash2, User } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import PlanSummaryCard from '../components/PlanSummaryCard.tsx'
import PlanLimitsPanel from '../../plans/components/PlanLimitsPanel.tsx'
import InputField from '../../../components/ui/Input.tsx'
import { authenticationApi } from '../../../services/authenticationApi.ts'
import { userApi } from '../../../services/userApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { useAuthenticationStore } from '../../../stores/authenticationStore.ts'
import { maskPhone } from '../../../utils/format.ts'
import type { IUser } from '../../../types/user.ts'

// ============================================================================
// Meu Perfil — referência FRONT/docs/000.png (2 seções com salvamento por
// seção): Dados de acesso (e-mail e telefone da compra) · Segurança (senha e
// exclusão da conta). Regra da API: o e-mail é imutável.
// ============================================================================

export default function AccountPage() {
  const { data: me, isLoading } = useQuery({
    queryKey: ['me'],
    queryFn: authenticationApi.me,
  })

  if (isLoading || !me) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-64 animate-pulse rounded bg-hover" />
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="h-72 animate-pulse rounded-lg bg-hover" />
          <div className="h-72 animate-pulse rounded-lg bg-hover" />
        </div>
      </div>
    )
  }

  // A chave remonta o formulário quando os dados do servidor mudam (version
  // incrementa a cada save) — estado inicial vem de `me`, sem setState em effect.
  return (
    <div className="space-y-6">
      {/* Todos os dados do plano do usuário */}
      <PlanSummaryCard />
      <PlanLimitsPanel />
      <ProfileForms key={`${me.userId}:${me.version}`} me={me} />
    </div>
  )
}

function ProfileForms({ me }: { me: IUser }) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const setUser = useAuthenticationStore((state) => state.setUser)
  const logout = useAuthenticationStore((state) => state.logout)
  const login = useAuthenticationStore((state) => state.login)

  // --- Dados de acesso ---
  const [phone, setPhone] = useState(me.phone ?? '')

  // --- Segurança ---
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  function invalidateMe() {
    void queryClient.invalidateQueries({ queryKey: ['me'] })
    void queryClient.invalidateQueries({ queryKey: ['plan-limits'] })
  }

  const savePhone = useMutation({
    mutationFn: () => userApi.updateMe({ phone }),
    onSuccess: (user) => {
      setUser(user)
      invalidateMe()
      toast.success('Telefone salvo!')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const savePassword = useMutation({
    // Autenticado: não pedimos a senha atual (decisão de produto 26/11/2026).
    mutationFn: () => userApi.updatePassword(newPassword),
    onSuccess: async () => {
      const password = newPassword
      setNewPassword('')
      setConfirmPassword('')
      toast.success('Senha alterada!')
      // O backend revoga TODAS as sessões; entra de novo com a senha nova para
      // não derrubar o usuário na próxima renovação do token.
      try {
        await login(me.email, password)
      } catch {
        await logout()
        navigate('/login', { replace: true })
      }
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const deleteAccount = useMutation({
    mutationFn: async () => {
      await userApi.deleteMe()
      await logout()
    },
    onSuccess: () => {
      toast.success('Conta excluída.')
      navigate('/login', { replace: true })
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  function handleSubmitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (newPassword.length < 6) {
      toast.error('A nova senha deve ter pelo menos 6 caracteres.')
      return
    }
    if (newPassword !== confirmPassword) {
      toast.error('As senhas não coincidem')
      return
    }
    savePassword.mutate()
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Meu Perfil</h1>
        <p className="mt-1 text-sm text-muted">Gerencie seus dados de acesso e sua senha.</p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        {/* Dados de acesso */}
        <Card className="p-6">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-lg bg-info text-primary">
              <User className="size-4.5" aria-hidden />
            </span>
            <div>
              <h2 className="text-sm font-bold text-ink">Dados de acesso</h2>
              <p className="text-xs text-muted">E-mail e telefone da sua compra</p>
            </div>
          </div>

          <div className="space-y-4">
            <InputField
              label="E-mail"
              type="email"
              icon={<Mail className="size-4" aria-hidden />}
              value={me.email}
              disabled
              readOnly
              hint="Não é possível alterar o e-mail"
              className="cursor-not-allowed bg-canvas text-muted"
            />
            <InputField
              label="Telefone"
              icon={<Phone className="size-4" aria-hidden />}
              placeholder="(71) 9 8894-3924"
              value={phone}
              onChange={(event) => setPhone(maskPhone(event.target.value))}
            />
            <Button fullWidth loading={savePhone.isPending} onClick={() => savePhone.mutate()}>
              {!savePhone.isPending && <Save className="size-4" aria-hidden />}
              Salvar telefone
            </Button>
          </div>
        </Card>

        {/* Segurança */}
        <Card className="p-6">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-lg bg-danger/10 text-danger">
              <LockKeyhole className="size-4.5" aria-hidden />
            </span>
            <div>
              <h2 className="text-sm font-bold text-ink">Segurança</h2>
              <p className="text-xs text-muted">Alterar sua senha de acesso</p>
            </div>
          </div>

          <form onSubmit={handleSubmitPassword} className="space-y-4">
            <p className="text-xs text-muted">
              Você já está conectado — informe apenas a nova senha. As outras
              sessões serão encerradas.
            </p>
            <InputField
              label="Nova Senha"
              showPasswordToggle
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              required
              minLength={6}
            />
            <InputField
              label="Confirmar Nova Senha"
              showPasswordToggle
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
              minLength={6}
            />
            <Button type="submit" variant="danger" loading={savePassword.isPending}>
              Alterar Senha
            </Button>
          </form>

          <div className="mt-6 border-t border-line pt-5">
            <h3 className="text-sm font-bold text-danger">Zona de perigo</h3>
            <p className="mt-1 text-xs text-muted">
              Excluir sua conta remove todos os dados. Esta ação não pode ser desfeita.
            </p>
            {!confirmDelete ? (
              <Button
                variant="outline"
                className="mt-3 border-danger text-danger hover:bg-danger/5"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 className="size-4" aria-hidden />
                Excluir minha conta
              </Button>
            ) : (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button variant="danger" loading={deleteAccount.isPending} onClick={() => deleteAccount.mutate()}>
                  Confirmar exclusão definitiva
                </Button>
                <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
                  <ArrowLeft className="size-4" aria-hidden />
                  Cancelar
                </Button>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}
