import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import { marketplaceApi } from '../../../services/marketplaceApi.ts'
import { toApiError } from '../../../services/apiClient.ts'

// ============================================================================
// /oauth/mercadolivre — retorno do OAuth de USUÁRIO do Mercado Livre.
//
// O callback registrado no ML aponta para o FRONT (este caminho). O ML devolve
// ?code&state; a página NÃO redireciona para a API: ela captura o código e
// envia via POST autenticado para `/platforms/mercadolivre/oauth` (a API troca
// o code por tokens e guarda o refresh criptografado).
// ============================================================================

type Phase = 'connecting' | 'success' | 'error'

interface OAuthReturn {
  code: string
  state: string
  error: string | null
}

/** Valida o retorno ANTES do efeito (evita setState síncrono em effect). */
function readOAuthReturn(params: URLSearchParams): OAuthReturn {
  const code = params.get('code') ?? ''
  const state = params.get('state') ?? ''
  const oauthError = params.get('error') ?? ''
  console.info('[ML:oauth] retorno do Mercado Livre recebido', {
    temCode: code.length > 0,
    temState: state.length > 0,
    erroDoProvedor: oauthError || null,
  })
  if (oauthError) {
    return { code, state, error: `O Mercado Livre recusou a autorização (${oauthError}). Tente novamente.` }
  }
  if (!code) {
    return {
      code,
      state,
      error: 'Código de autorização não encontrado. Volte às Plataformas e clique em “Autorizar API oficial”.',
    }
  }
  // Exige o state SEMPRE: sem ele (outra aba/storage limpo) não dá para provar
  // que este retorno pertence à autorização iniciada por este usuário.
  const expectedState = sessionStorage.getItem('ml_oauth_state') ?? ''
  if (!state || !expectedState || state !== expectedState) {
    return { code, state, error: 'A sessão de autorização não confere. Volte às Plataformas e tente novamente.' }
  }
  return { code, state, error: null }
}

export default function MercadoLivreOAuthPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const oauthReturn = useMemo(() => readOAuthReturn(searchParams), [searchParams])
  const [phase, setPhase] = useState<Phase>(oauthReturn.error ? 'error' : 'connecting')
  const [error, setError] = useState(oauthReturn.error ?? '')
  const started = useRef(false)
  const navigateTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (started.current || oauthReturn.error) {
      if (oauthReturn.error) console.warn('[ML:oauth] retorno inválido:', oauthReturn.error)
      return
    }
    started.current = true
    // Tira o `code` da URL/histórico assim que ele é lido (React Router).
    navigate('/oauth/mercadolivre', { replace: true })

    console.info('[ML:oauth] enviando code para a API (POST /platforms/mercadolivre/oauth)')
    marketplaceApi
      .connectMercadoLivreOAuth(oauthReturn.code, oauthReturn.state)
      .then(() => {
        console.info('[ML:oauth] API confirmou a autorização — token gravado')
        sessionStorage.removeItem('ml_oauth_state')
        setPhase('success')
        toast.success('Mercado Livre autorizado! A busca de ofertas está liberada.')
        navigateTimer.current = setTimeout(() => navigate('/settings/platforms', { replace: true }), 1200)
      })
      .catch((err) => {
        const info = toApiError(err)
        console.error('[ML:oauth] falha ao trocar o code por token', {
          status: info.status,
          code: info.code,
          message: info.message,
        })
        setPhase('error')
        setError(info.message)
      })

    return () => {
      if (navigateTimer.current) clearTimeout(navigateTimer.current)
    }
  }, [navigate, oauthReturn])

  return (
    <div className="flex min-h-[70vh] items-center justify-center p-4">
      <Card className="w-full max-w-lg p-6 text-center sm:p-8">
        {phase === 'connecting' ? (
          <>
            <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-info text-primary">
              <Loader2 className="size-7 animate-spin" aria-hidden />
            </span>
            <h1 className="mt-4 text-xl font-bold text-ink">Conectando o Mercado Livre…</h1>
            <p className="mt-2 text-sm text-muted">
              Estamos validando a autorização e guardando o acesso com segurança. Não feche esta página.
            </p>
          </>
        ) : phase === 'success' ? (
          <>
            <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-success/10 text-success">
              <CheckCircle2 className="size-7" aria-hidden />
            </span>
            <h1 className="mt-4 text-xl font-bold text-ink">Mercado Livre autorizado!</h1>
            <p className="mt-2 text-sm text-muted">
              A busca de ofertas está liberada. Voltando para as Plataformas…
            </p>
            <Button className="mt-6" fullWidth onClick={() => navigate('/settings/platforms', { replace: true })}>
              Ir para Plataformas
            </Button>
          </>
        ) : (
          <>
            <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-danger/10 text-danger">
              <AlertTriangle className="size-7" aria-hidden />
            </span>
            <h1 className="mt-4 text-xl font-bold text-ink">Não foi possível autorizar</h1>
            <p className="mt-2 text-sm text-muted">{error}</p>
            <Button className="mt-6" fullWidth onClick={() => navigate('/settings/platforms', { replace: true })}>
              Voltar para Plataformas
            </Button>
          </>
        )}
      </Card>
    </div>
  )
}
