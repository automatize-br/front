import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { LockKeyhole } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import InputField from '../../../components/ui/Input.tsx'
import { useAuthenticationStore } from '../../../stores/authenticationStore.ts'
import { userApi } from '../../../services/userApi.ts'
import { toApiError } from '../../../services/apiClient.ts'

export default function ForcePasswordChangePage() {
  const navigate = useNavigate()
  const user = useAuthenticationStore((s) => s.user)
  const login = useAuthenticationStore((s) => s.login)
  const clearSession = useAuthenticationStore((s) => s.clearSession)

  const [currentPassword, setCurrentPassword] = useState('12345678')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!newPassword || newPassword.length < 6) {
      toast.error('A nova senha deve ter pelo menos 6 caracteres.')
      return
    }
    if (newPassword !== confirmPassword) {
      toast.error('A confirmação não confere com a nova senha.')
      return
    }
    if (!currentPassword) {
      toast.error('Informe a senha atual.')
      return
    }
    setLoading(true)
    try {
      await userApi.updatePassword(currentPassword, newPassword)
      toast.success('Senha alterada com sucesso. Entrando...')
      try {
        const email = user?.email ?? ''
        await login(email, newPassword)
        navigate('/dashboard', { replace: true })
      } catch (loginError) {
        const apiError = toApiError(loginError)
        toast.error(apiError.message || 'Falha ao entrar com a nova senha.')
        clearSession()
        navigate('/login', { replace: true })
      }
    } catch (error) {
      const apiError = toApiError(error)
      toast.error(apiError.message || 'Falha ao trocar a senha.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-4">
      <Card className="w-full max-w-md p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-primary/10">
            <LockKeyhole className="size-6 text-primary" />
          </div>
          <h1 className="text-xl font-bold text-foreground">Troque sua senha</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Por segurança, você precisa trocar a senha provisória no primeiro acesso.
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <InputField
            label="Senha atual"
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="12345678"
            required
          />
          <InputField
            label="Nova senha"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Mínimo 6 caracteres"
            required
          />
          <InputField
            label="Confirmar nova senha"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Repita a nova senha"
            required
          />
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? 'Salvando...' : 'Salvar e entrar'}
          </Button>
        </form>
      </Card>
    </div>
  )
}
