import LegalLayout, { LegalList, LegalSection } from './LegalLayout.tsx'

// ============================================================================
// Instruções públicas de exclusão de dados — URL usada no app Meta:
// https://vupia.com.br/exclusao-de-dados
//
// A Meta aceita esta página como "URL de instruções de exclusão de dados".
// ============================================================================

const UPDATED_AT = '28 de novembro de 2026'

export default function DataDeletionPage() {
  return (
    <LegalLayout title="Exclusão de dados" updatedAt={UPDATED_AT}>
      <LegalSection title="Como excluir seus dados">
        <p>
          Você pode excluir os dados que a Vupia armazena de duas formas: revogando o acesso
          diretamente na plataforma ou solicitando a exclusão por e-mail. As duas funcionam; a
          revogação na plataforma já impede novos acessos imediatamente.
        </p>
      </LegalSection>

      <LegalSection title="Opção 1 — Revogar o acesso na plataforma">
        <p>
          Ao remover o aplicativo nas configurações da sua conta, a plataforma invalida o token
          de acesso. A Vupia deixa de conseguir ler comentários ou responder em seu nome.
        </p>
        <LegalList
          items={[
            <>
              <strong className="text-ink">Instagram:</strong> abra o Instagram → Configurações →
              Apps e sites → encontre a Vupia → Remover.
            </>,
            <>
              <strong className="text-ink">Threads:</strong> abra o Threads → Configurações →
              Conta → Apps e sites (ou “Aplicativos e sites”) → encontre a Vupia → Remover.
            </>,
            <>
              <strong className="text-ink">Facebook:</strong> abra o Facebook → Configurações e
              privacidade → Configurações → Apps e sites → encontre a Vupia → Remover.
            </>,
          ]}
        />
        <p>
          Depois de revogar, você ainda pode pedir a eliminação dos registros já armazenados pelo
          e-mail abaixo.
        </p>
      </LegalSection>

      <LegalSection title="Opção 2 — Solicitar a exclusão por e-mail">
        <p>
          Envie um e-mail para{' '}
          <a className="text-primary hover:underline" href="mailto:suporte@vupia.com.br">suporte@vupia.com.br</a>{' '}
          com o assunto <strong className="text-ink">“Exclusão de dados”</strong> e informe:
        </p>
        <LegalList
          items={[
            'a plataforma (Instagram, Threads, Facebook ou WhatsApp);',
            'o nome de usuário ou número conectado;',
            'o e-mail cadastrado na Vupia (para localizarmos a conta);',
            'se deseja excluir a conta inteira ou apenas os dados de uma plataforma.',
          ]}
        />
        <p>
          Não envie senha, token ou código de acesso. Para proteger sua conta, podemos pedir uma
          confirmação adicional de identidade.
        </p>
      </LegalSection>

      <LegalSection title="O que é excluído">
        <LegalList
          items={[
            'tokens de acesso e credenciais OAuth armazenados;',
            'registro da conta conectada e dados públicos obtidos pela API (nome de usuário, identificador, foto e descrição);',
            'regras de automação, comentários, respostas e mensagens armazenadas para a operação;',
            'eventos, métricas e registros de auditoria vinculados à conta.',
          ]}
        />
      </LegalSection>

      <LegalSection title="O que pode ser mantido">
        <p>
          Alguns dados podem ser retidos pelo prazo legal ou para exercício regular de direitos:
        </p>
        <LegalList
          items={[
            'registros fiscais e de transações financeiras, pelo prazo exigido pela legislação;',
            'logs de segurança e prevenção a fraude, pelo período necessário (em regra, até 6 meses);',
            'dados anonimizados ou agregados, que não identificam você.',
          ]}
        />
      </LegalSection>

      <LegalSection title="Prazo">
        <p>
          Confirmamos o recebimento em até 15 dias e concluímos a exclusão em até 30 dias. Cópias
          de segurança são sobrescritas em até 30 dias após a exclusão. Se houver impedimento
          legal para excluir algum dado, informaremos o motivo e o prazo aplicável.
        </p>
      </LegalSection>

      <LegalSection title="Dúvidas">
        <p>
          Este é o canal oficial para exclusão de dados da Vupia. Para outros direitos, consulte a{' '}
          <a className="text-primary hover:underline" href="/privacidade">Política de Privacidade</a>{' '}
          ou escreva para{' '}
          <a className="text-primary hover:underline" href="mailto:suporte@vupia.com.br">suporte@vupia.com.br</a>.
        </p>
      </LegalSection>
    </LegalLayout>
  )
}
