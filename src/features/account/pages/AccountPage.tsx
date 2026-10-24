import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  ArrowLeft,
  Briefcase,
  Building2,
  KeyRound,
  LockKeyhole,
  Mail,
  MapPin,
  Phone,
  Save,
  Trash2,
  User,
} from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import PlanSummaryCard from '../components/PlanSummaryCard.tsx'
import PlanLimitsPanel from '../../plans/components/PlanLimitsPanel.tsx'
import InputField from '../../../components/ui/Input.tsx'
import { authenticationApi } from '../../../services/authenticationApi.ts'
import { userApi } from '../../../services/userApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { useAuthenticationStore } from '../../../stores/authenticationStore.ts'
import { formatCpfCnpj, maskCep, maskPhone } from '../../../utils/format.ts'
import type { IUser } from '../../../types/user.ts'

// ============================================================================
// Meu Perfil — referência FRONT/docs/000.png (4 cards com salvamento por
// seção): Dados do Usuário · Dados da Empresa · Endereço · Segurança.
// Regras da API: CPF é set-once (bloqueado após definido) e email é imutável.
// ============================================================================

interface ViaCepResult {
  erro?: boolean
  logradouro?: string
  bairro?: string
  localidade?: string
  uf?: string
}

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

  // --- Dados do usuário ---
  const [name, setName] = useState(me.name)
  const [lastName, setLastName] = useState(me.lastName)
  const [phone, setPhone] = useState(me.phone ?? '')
  const [cpfCnpj, setCpfCnpj] = useState(me.cpfCnpj ?? '')

  // --- Empresa ---
  const [companyName, setCompanyName] = useState(me.company?.name ?? '')
  const [companyCnpj, setCompanyCnpj] = useState(me.company?.cnpj ?? '')

  // --- Endereço ---
  const [cep, setCep] = useState(me.address?.cep ?? '')
  const [street, setStreet] = useState(me.address?.street ?? '')
  const [number, setNumber] = useState(me.address?.number ?? '')
  const [district, setDistrict] = useState(me.address?.district ?? '')
  const [city, setCity] = useState(me.address?.city ?? '')
  const [state, setState] = useState(me.address?.state ?? '')

  // --- Segurança ---
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  function invalidateMe() {
    void queryClient.invalidateQueries({ queryKey: ['me'] })
    void queryClient.invalidateQueries({ queryKey: ['plan-limits'] })
  }

  const savePersonal = useMutation({
    mutationFn: () =>
      userApi.updateMe({
        name,
        lastName,
        phone,
        ...(!me.cpfCnpj && cpfCnpj ? { cpfCnpj } : {}),
      }),
    onSuccess: (user) => {
      setUser(user)
      invalidateMe()
      toast.success('Dados pessoais salvos!')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const saveCompany = useMutation({
    mutationFn: () => userApi.updateMe({ company: { name: companyName, cnpj: companyCnpj } }),
    onSuccess: (user) => {
      setUser(user)
      invalidateMe()
      toast.success('Dados da empresa salvos!')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const saveAddress = useMutation({
    mutationFn: () => userApi.updateMe({ address: { cep, street, number, district, city, state } }),
    onSuccess: (user) => {
      setUser(user)
      invalidateMe()
      toast.success('Endereço salvo!')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const savePassword = useMutation({
    mutationFn: () => userApi.updatePassword(currentPassword, newPassword),
    onSuccess: () => {
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      toast.success('Senha alterada! Todas as outras sessões foram encerradas.')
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

  async function handleCepBlur() {
    const digits = cep.replace(/\D/g, '')
    if (digits.length !== 8) return
    try {
      const response = await fetch(`https://viacep.com.br/ws/${digits}/json/`)
      const data = (await response.json()) as ViaCepResult
      if (data.erro) {
        toast.error('CEP não encontrado')
        return
      }
      if (data.logradouro) setStreet(data.logradouro)
      if (data.bairro) setDistrict(data.bairro)
      if (data.localidade) setCity(data.localidade)
      if (data.uf) setState(data.uf)
      toast.success('Endereço preenchido pelo CEP')
    } catch {
      toast.error('Não foi possível consultar o CEP')
    }
  }

  function handleSubmitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (newPassword !== confirmPassword) {
      toast.error('As senhas não coincidem')
      return
    }
    savePassword.mutate()
  }

  const cpfLocked = Boolean(me.cpfCnpj)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Meu Perfil</h1>
        <p className="mt-1 text-sm text-muted">Gerencie suas informações pessoais e da sua empresa.</p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        {/* Dados do Usuário */}
        <Card className="p-6">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-lg bg-info text-primary">
              <User className="size-4.5" aria-hidden />
            </span>
            <div>
              <h2 className="text-sm font-bold text-ink">Dados do Usuário</h2>
              <p className="text-xs text-muted">Suas informações pessoais</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <InputField label="Nome" value={name} onChange={(event) => setName(event.target.value)} />
              <InputField
                label="Sobrenome"
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
              />
            </div>
            <InputField
              label="CPF"
              value={cpfCnpj}
              onChange={(event) => setCpfCnpj(formatCpfCnpj(event.target.value))}
              disabled={cpfLocked}
              readOnly={cpfLocked}
              hint={cpfLocked ? 'Não é possível alterar o CPF' : 'Pode ser definido apenas uma vez'}
              className={cpfLocked ? 'cursor-not-allowed bg-canvas text-muted' : ''}
            />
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
            <Button fullWidth loading={savePersonal.isPending} onClick={() => savePersonal.mutate()}>
              {!savePersonal.isPending && <Save className="size-4" aria-hidden />}
              Salvar Alterações
            </Button>
          </div>
        </Card>

        <div className="space-y-6">
          {/* Dados da Empresa */}
          <Card className="p-6">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-lg bg-info text-primary">
                <Briefcase className="size-4.5" aria-hidden />
              </span>
              <div>
                <h2 className="text-sm font-bold text-ink">Dados da Empresa</h2>
                <p className="text-xs text-muted">Informações do seu negócio</p>
              </div>
            </div>

            <div className="space-y-4">
              <InputField
                label="Nome da Empresa"
                icon={<Building2 className="size-4" aria-hidden />}
                value={companyName}
                onChange={(event) => setCompanyName(event.target.value)}
              />
              <InputField
                label="CNPJ"
                value={companyCnpj}
                onChange={(event) => setCompanyCnpj(formatCpfCnpj(event.target.value))}
                placeholder="00.000.000/0000-00"
              />
              <Button fullWidth loading={saveCompany.isPending} onClick={() => saveCompany.mutate()}>
                {!saveCompany.isPending && <Save className="size-4" aria-hidden />}
                Salvar Alterações
              </Button>
            </div>
          </Card>

          {/* Endereço */}
          <Card className="p-6">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-lg bg-info text-primary">
                <MapPin className="size-4.5" aria-hidden />
              </span>
              <div>
                <h2 className="text-sm font-bold text-ink">Endereço</h2>
                <p className="text-xs text-muted">Endereço de cobrança da empresa</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
                <InputField
                  label="CEP"
                  value={cep}
                  onChange={(event) => setCep(maskCep(event.target.value))}
                  onBlur={() => void handleCepBlur()}
                  placeholder="00000-000"
                />
                <InputField
                  label="Endereço"
                  value={street}
                  onChange={(event) => setStreet(event.target.value)}
                  placeholder="Rua / Avenida"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-[100px_1fr]">
                <InputField label="Número" value={number} onChange={(event) => setNumber(event.target.value)} />
                <InputField
                  label="Bairro"
                  value={district}
                  onChange={(event) => setDistrict(event.target.value)}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-[1fr_80px]">
                <InputField label="Cidade" value={city} onChange={(event) => setCity(event.target.value)} />
                <InputField
                  label="UF"
                  value={state}
                  onChange={(event) => setState(event.target.value.toUpperCase().slice(0, 2))}
                />
              </div>
              <Button fullWidth loading={saveAddress.isPending} onClick={() => saveAddress.mutate()}>
                {!saveAddress.isPending && <Save className="size-4" aria-hidden />}
                Salvar Alterações
              </Button>
            </div>
          </Card>
        </div>

        {/* Segurança */}
        <Card className="p-6 lg:col-span-2">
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
            <div className="grid gap-4 md:grid-cols-3">
              <InputField
                label="Senha Atual"
                showPasswordToggle
                autoComplete="current-password"
                icon={<KeyRound className="size-4" aria-hidden />}
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                required
              />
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
            </div>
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
