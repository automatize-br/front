import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import Button from '../components/ui/Button.tsx'
import Card from '../components/ui/Card.tsx'

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-4">
      <Card className="w-full max-w-sm p-8 text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-info text-primary">
          <Compass className="size-7" aria-hidden />
        </span>
        <h1 className="mt-4 text-xl font-bold text-ink">Página não encontrada</h1>
        <p className="mt-1 text-sm text-muted">
          O endereço acessado não existe ou foi movido.
        </p>
        <Link to="/dashboard" className="mt-6 block">
          <Button size="lg" fullWidth>
            Voltar para o Dashboard
          </Button>
        </Link>
      </Card>
    </div>
  )
}
