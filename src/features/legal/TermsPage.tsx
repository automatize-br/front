import LegalLayout, { LegalList, LegalSection } from './LegalLayout.tsx'

// ============================================================================
// Termos de Uso públicos — URL usada no app Meta:
// https://vupia.com.br/termos
// ============================================================================

const UPDATED_AT = '28 de novembro de 2026'

export default function TermsPage() {
  return (
    <LegalLayout title="Termos de Uso" updatedAt={UPDATED_AT}>
      <LegalSection title="1. Aceitação">
        <p>
          Ao criar uma conta ou usar a Vupia, você concorda com estes Termos de Uso e com a{' '}
          <a className="text-primary hover:underline" href="/privacidade">Política de Privacidade</a>.
          Se não concordar, não utilize o serviço.
        </p>
      </LegalSection>

      <LegalSection title="1.1 Quem pode usar">
        <p>
          O serviço é destinado a pessoas maiores de 18 anos e a empresas. Ao usar a plataforma,
          você declara ter capacidade legal para assumir estas obrigações.
        </p>
      </LegalSection>

      <LegalSection title="2. O que é a Vupia">
        <p>
          A Vupia é uma plataforma de automação de WhatsApp e de engajamento em redes sociais.
          Entre os recursos estão: envio e agendamento de mensagens, gestão de grupos, ofertas,
          métricas, publicação em redes sociais (add-on) e respostas automáticas a comentários
          com mensagem direta reativa (add-on de Engajamento).
        </p>
        <p>
          As integrações usam apenas APIs oficiais e OAuth. Nunca pedimos a senha da sua conta do
          Instagram, Threads, Facebook, TikTok ou WhatsApp.
        </p>
      </LegalSection>

      <LegalSection title="3. Sua conta">
        <LegalList
          items={[
            'Você é responsável pela veracidade dos dados informados e pela guarda das credenciais de acesso.',
            'Toda atividade realizada na sua conta é de sua responsabilidade, inclusive por membros da sua equipe.',
            'Você deve nos avisar imediatamente sobre qualquer acesso não autorizado.',
            'Podemos suspender contas com indícios de fraude, abuso, spam ou violação destes termos ou de políticas de terceiros.',
          ]}
        />
      </LegalSection>

      <LegalSection title="4. Uso aceitável">
        <p>Você concorda em não usar a Vupia para:</p>
        <LegalList
          items={[
            'enviar spam, mensagens em massa não solicitadas ou conteúdo enganoso;',
            'violar os Termos, políticas de uso e diretrizes do WhatsApp, Instagram, Threads, Facebook, TikTok ou de qualquer outra plataforma integrada;',
            'praticar automação não oficial, scraping não autorizado, engenharia reversa ou burlar limites técnicos;',
            'publicar ou enviar conteúdo ilegal, ofensivo, discriminatório, violento, que viole direitos de terceiros ou propriedade intelectual;',
            'coletar dados de terceiros sem base legal ou sem informar a finalidade;',
            'tentar acessar contas, dados ou sistemas de outros usuários;',
            'revender, sublicenciar ou explorar o serviço sem autorização escrita.',
          ]}
        />
        <p>
          O descumprimento pode resultar em suspensão ou encerramento da conta, sem prejuízo das
          medidas legais cabíveis.
        </p>
      </LegalSection>

      <LegalSection title="5. Integrações de terceiros">
        <p>
          O funcionamento depende de APIs de terceiros (Meta, WhatsApp, TikTok e provedores de
          pagamento). Essas plataformas podem alterar regras, limites, permissões ou suspender o
          acesso a qualquer momento. Não controlamos essas mudanças e não garantimos
          disponibilidade contínua de integrações que dependam delas.
        </p>
        <p>
          No Instagram, Threads e Facebook, o uso está sujeito às políticas da Meta, incluindo
          limites de mensagens, janelas de resposta e regras de private reply. O descumprimento
          dessas políticas é de responsabilidade do usuário.
        </p>
      </LegalSection>

      <LegalSection title="6. Add-ons e cobrança">
        <LegalList
          items={[
            'Recursos de Redes Sociais e Engajamento são add-ons cobrados à parte do plano principal, conforme a oferta vigente.',
            'O não pagamento pode suspender o add-on ou a conta, sem apagar imediatamente seus dados.',
            'Cancelamentos seguem a periodicidade contratada. Salvo exigência legal, não há reembolso proporcional por período já iniciado.',
            'Valores e condições podem mudar; avisaremos antes de qualquer reajuste que afete sua assinatura.',
          ]}
        />
      </LegalSection>

      <LegalSection title="7. Conteúdo do usuário">
        <p>
          Você mantém a titularidade do conteúdo que envia. Concede à Vupia uma licença limitada,
          não exclusiva e temporária para armazenar, processar e transmitir esse conteúdo apenas
          para operar o serviço que você solicitou. Você é responsável por ter base legal e
          autorização para tratar os dados de terceiros que inserir na plataforma.
        </p>
      </LegalSection>

      <LegalSection title="8. Propriedade intelectual">
        <p>
          O software, a marca, o layout e os materiais da Vupia são protegidos por direitos de
          propriedade intelectual. Estes termos não transferem esses direitos a você. É proibido
          copiar, modificar, distribuir ou criar obras derivadas sem autorização.
        </p>
      </LegalSection>

      <LegalSection title="9. Disponibilidade e limitações">
        <p>
          O serviço é fornecido “como está” e “conforme disponível”. Trabalhamos para manter alta
          disponibilidade, mas podem ocorrer manutenções, falhas de terceiros, limites de API e
          indisponibilidades. Não garantimos resultados específicos, como vendas, engajamento ou
          alcance.
        </p>
      </LegalSection>

      <LegalSection title="10. Suspensão e encerramento">
        <p>
          Podemos suspender ou encerrar o acesso em caso de violação destes termos, risco de
          segurança, determinação legal ou uso que prejudique a plataforma ou terceiros. Você
          pode encerrar sua conta a qualquer momento; os dados serão tratados conforme a Política
          de Privacidade.
        </p>
      </LegalSection>

      <LegalSection title="11. Limitação de responsabilidade">
        <p>
          Na máxima extensão permitida pela lei, a Vupia não responde por lucros cessantes, perda
          de oportunidade, danos indiretos ou por atos de plataformas de terceiros. Nossa
          responsabilidade total fica limitada ao valor efetivamente pago pelo serviço nos 12
          meses anteriores ao evento, salvo dolo ou culpa grave.
        </p>
      </LegalSection>

      <LegalSection title="12. Privacidade">
        <p>
          O tratamento de dados pessoais é descrito na{' '}
          <a className="text-primary hover:underline" href="/privacidade">Política de Privacidade</a>.
          As instruções para exclusão estão em{' '}
          <a className="text-primary hover:underline" href="/exclusao-de-dados">vupia.com.br/exclusao-de-dados</a>.
        </p>
      </LegalSection>

      <LegalSection title="13. Alterações destes termos">
        <p>
          Podemos atualizar estes termos. A data de “Última atualização” será alterada e mudanças
          relevantes serão comunicadas pelos canais da conta. O uso contínuo após a atualização
          representa concordância com a nova versão.
        </p>
      </LegalSection>

      <LegalSection title="14. Lei aplicável e foro">
        <p>
          Estes termos são regidos pelas leis brasileiras. Fica eleito o foro da comarca da sede
          da Vupia para resolver controvérsias, sem prejuízo do direito do consumidor de escolher
          o foro do seu domicílio, quando aplicável.
        </p>
      </LegalSection>

      <LegalSection title="15. Contato">
        <p>
          Dúvidas sobre estes termos:{' '}
          <a className="text-primary hover:underline" href="mailto:suporte@vupia.com.br">suporte@vupia.com.br</a>.
        </p>
      </LegalSection>
    </LegalLayout>
  )
}
