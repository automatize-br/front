import { Link, useSearchParams } from 'react-router-dom'
import { Unlink } from 'lucide-react'
import Button from '../components/ui/Button.tsx'
import Card from '../components/ui/Card.tsx'

// Página amigável para links curtos inválidos/expirados (o encurtador redireciona
// para cá quando o destino não existe). Pública — funciona sem login.
export default function LinkNotFoundPage() {
  const [params] = useSearchParams()
  const expirado = params.get('motivo') === 'expirado'

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-4">
      <Card className="w-full max-w-sm p-8 text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-info text-primary">
          <Unlink className="size-7" aria-hidden />
        </span>
        <h1 className="mt-4 text-xl font-bold text-ink">Não encontramos esse link</h1>
        <p className="mt-1 text-sm text-muted">
          {expirado
            ? 'Esse link expirou ou foi desativado.'
            : 'O link que você abriu não está mais disponível. Ele pode ter sido removido ou o endereço está incompleto.'}
        </p>
        <p className="mt-3 text-xs text-muted">
          Se você recebeu este link de uma oferta, ela pode ter saído do ar. Que tal descobrir novas promoções?
        </p>
        <Link to="/" className="mt-6 block">
          <Button size="lg" fullWidth>
            Ver ofertas na Vupia
          </Button>
        </Link>
      </Card>
    </div>
  )
}
