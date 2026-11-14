interface PollPreviewProps {
  question: string
  choices: string[]
  multiple: boolean
}

export default function PollPreview({ question, choices, multiple }: PollPreviewProps) {
  return (
    <div className="rounded-lg bg-[#ECE5DD] p-3">
      <div className="ml-auto w-full max-w-[95%] rounded-lg rounded-tr-none bg-[#005C4B] p-3 text-sm text-[#E9EDEF] shadow-sm">
        <p className={`font-semibold break-words [overflow-wrap:anywhere] ${question.trim() ? '' : 'opacity-60'}`}>
          {question.trim() || 'Sua pergunta aparece aqui'}
        </p>
        <p className="mt-1 text-[11px] opacity-70">
          {multiple ? 'Selecione uma ou mais opções' : 'Selecione uma opção'}
        </p>
        <ul className="mt-2 space-y-0.5">
          {choices.map((choice, index) => (
            <li key={index} className="flex items-start gap-2 py-1.5">
              <span
                className={`mt-0.5 size-4 shrink-0 border-2 border-[#E9EDEF]/60 ${
                  multiple ? 'rounded-[4px]' : 'rounded-full'
                }`}
              />
              <span
                className={`break-words [overflow-wrap:anywhere] ${choice.trim() ? '' : 'opacity-60'}`}
              >
                {choice.trim() || `Opção ${index + 1}`}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
