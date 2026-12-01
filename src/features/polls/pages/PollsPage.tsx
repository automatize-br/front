import { useSearchParams } from 'react-router-dom'
import Tabs from '../../../components/ui/Tabs.tsx'
import PollComposer from '../components/PollComposer.tsx'
import PollResults from '../components/PollResults.tsx'

const TABS = [
  { id: 'create', label: 'Criar enquete' },
  { id: 'results', label: 'Resultados' },
]

export default function PollsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = searchParams.get('aba') === 'resultados' ? 'results' : 'create'
  const selectedId = searchParams.get('enquete') ?? ''

  function changeTab(tabId: string) {
    const params = new URLSearchParams(searchParams)
    if (tabId === 'results') {
      params.set('aba', 'resultados')
    } else {
      params.delete('aba')
      params.delete('enquete')
    }
    setSearchParams(params, { replace: true })
  }

  function handleSent(messageId: string) {
    const params = new URLSearchParams(searchParams)
    params.set('aba', 'resultados')
    params.set('enquete', messageId)
    setSearchParams(params, { replace: true })
  }

  function handleSelect(messageId: string) {
    const params = new URLSearchParams(searchParams)
    params.set('aba', 'resultados')
    params.set('enquete', messageId)
    setSearchParams(params, { replace: true })
  }

  function handleCreate() {
    const params = new URLSearchParams(searchParams)
    params.delete('aba')
    params.delete('enquete')
    setSearchParams(params, { replace: true })
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Enquetes</h1>
        <p className="mt-1 text-sm text-muted">Crie uma pergunta e envie para seus grupos de WhatsApp.</p>
      </div>

      <Tabs tabs={TABS} active={activeTab} onChange={changeTab} className="mb-6" />

      {activeTab === 'results' ? (
        <PollResults selectedId={selectedId} onSelect={handleSelect} onCreate={handleCreate} />
      ) : (
        <PollComposer onSent={handleSent} />
      )}
    </div>
  )
}
