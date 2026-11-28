import LegalLayout, { LegalList, LegalSection } from './LegalLayout.tsx'

// ============================================================================
// Política de Privacidade pública — URL usada no app Meta:
// https://vupia.com.br/privacidade
//
// Cobre os dados das APIs oficiais da Meta (Instagram, Threads e Facebook) e
// os dados gerais da plataforma (WhatsApp, conta, cobrança), com direitos
// LGPD/GDPR e instruções de exclusão.
// ============================================================================

const UPDATED_AT = '28 de novembro de 2026'

export default function PrivacyPolicyPage() {
  return (
    <LegalLayout title="Política de Privacidade" updatedAt={UPDATED_AT}>
      <LegalSection title="1. Quem somos">
        <p>
          A <strong className="text-ink">Vupia</strong> oferece uma plataforma de automação de
          WhatsApp e de engajamento em redes sociais. Nesta política, “Vupia”, “nós” ou “nosso”
          se referem ao serviço e ao aplicativo disponibilizado em vupia.com.br.
        </p>
        <p>
          Controlador dos dados pessoais: Vupia. Contato do encarregado de proteção de dados
          (DPO): <a className="text-primary hover:underline" href="mailto:suporte@vupia.com.br">suporte@vupia.com.br</a>.
        </p>
        <p>
          Este aplicativo não é afiliado, patrocinado ou endossado pela Meta Platforms, Inc.,
          pelo WhatsApp, pelo Instagram, pelo Threads, pelo Facebook ou pelo TikTok. As marcas
          pertencem aos seus respectivos titulares.
        </p>
      </LegalSection>

      <LegalSection title="2. Dados que coletamos">
        <p>Coletamos apenas o necessário para operar o serviço:</p>
        <LegalList
          items={[
            <>
              <strong className="text-ink">Cadastro e conta:</strong> nome, sobrenome, e-mail,
              telefone, empresa, senha (armazenada como hash), preferências e data de criação.
            </>,
            <>
              <strong className="text-ink">Uso da plataforma:</strong> endereço IP, navegador,
              dispositivo, páginas e recursos acessados, datas/horários e registros de erro.
            </>,
            <>
              <strong className="text-ink">WhatsApp:</strong> números, nomes de grupos, contatos
              e mensagens enviadas/recebidas por meio da integração que você configurar.
            </>,
            <>
              <strong className="text-ink">Plataformas Meta (Instagram, Threads e Facebook):</strong>{' '}
              identificador da conta, nome de usuário, nome de exibição, foto e descrição
              públicas, comentários/respostas, mensagens diretas quando a plataforma permite,
              identificadores de publicações e comentários, e tokens de acesso OAuth.
            </>,
            <>
              <strong className="text-ink">Cobrança:</strong> status da assinatura,
              identificadores de transação e dados fiscais. Dados completos de cartão são
              processados pelo provedor de pagamento e não são armazenados por nós.
            </>,
            <>
              <strong className="text-ink">Cookies e tecnologias semelhantes:</strong> cookie de
              sessão, preferências (como tema) e cookies de segurança. Não usamos cookies de
              publicidade de terceiros.
            </>,
          ]}
        />
      </LegalSection>

      <LegalSection title="3. Como usamos os dados">
        <LegalList
          items={[
            'Criar e manter sua conta, autenticar o acesso e prestar o serviço contratado.',
            'Executar as automações que você configura: envios de WhatsApp, respostas públicas a comentários e mensagens diretas reativas permitidas pela plataforma.',
            'Registrar métricas, histórico de eventos e auditoria para você acompanhar o funcionamento.',
            'Garantir segurança, prevenir fraude, abuso e uso indevido, e cumprir obrigações legais.',
            'Prestar suporte e melhorar a qualidade do produto.',
            'Enviar comunicações operacionais e, quando autorizado, avisos sobre o serviço.',
          ]}
        />
        <p>
          <strong className="text-ink">Não vendemos dados pessoais.</strong> Não usamos dados
          obtidos das plataformas Meta para treinar modelos de inteligência artificial de
          terceiros. Também não enviamos mensagens em massa não solicitadas: no engajamento, a
          mensagem direta é uma resposta reativa ao comentário, conforme as regras da plataforma.
        </p>
      </LegalSection>

      <LegalSection title="4. Bases legais (LGPD)">
        <p>Tratamos dados pessoais com base em:</p>
        <LegalList
          items={[
            'execução de contrato e procedimentos preliminares (art. 7º, V, da LGPD);',
            'consentimento, quando exigido (art. 7º, I), inclusive para conexões OAuth;',
            'legítimo interesse para segurança, prevenção a fraude e melhoria do serviço (art. 7º, IX), sempre respeitando seus direitos;',
            'cumprimento de obrigação legal ou regulatória (art. 7º, II);',
            'exercício regular de direitos (art. 7º, VI).',
          ]}
        />
      </LegalSection>

      <LegalSection title="5. Compartilhamento">
        <p>Compartilhamos dados apenas com quem é necessário para o serviço funcionar:</p>
        <LegalList
          items={[
            'Meta Platforms (Instagram, Threads e Facebook), para executar as ações que você autoriza por OAuth;',
            'provedores de WhatsApp e de infraestrutura de mensagens usados na sua integração;',
            'provedores de hospedagem, banco de dados, armazenamento, e-mail e pagamento;',
            'autoridades públicas, quando houver obrigação legal, ordem judicial ou requisição válida;',
            'sucessores em caso de reorganização societária, com manutenção desta política.',
          ]}
        />
        <p>Não vendemos, alugamos ou trocamos dados pessoais com terceiros para marketing.</p>
      </LegalSection>

      <LegalSection title="6. Transferência internacional">
        <p>
          Alguns provedores podem processar dados fora do Brasil, inclusive nos Estados Unidos.
          Quando isso ocorre, adotamos salvaguardas contratuais e medidas de segurança compatíveis
          com a LGPD e, quando aplicável, com o GDPR.
        </p>
      </LegalSection>

      <LegalSection title="7. Retenção">
        <LegalList
          items={[
            'Dados da conta: enquanto a conta estiver ativa. Após a exclusão, são eliminados em até 30 dias, salvo obrigação legal.',
            'Tokens de acesso: mantidos até a revogação, expiração ou desconexão da conta.',
            'Comentários, respostas e mensagens processadas: mantidos pelo tempo necessário para executar a automação, prestar suporte e manter auditoria; podem ser excluídos a pedido.',
            'Registros fiscais e de transações: pelo prazo legal aplicável.',
            'Logs de segurança: pelo período necessário à prevenção a fraude e ao cumprimento de obrigações legais.',
          ]}
        />
      </LegalSection>

      <LegalSection title="8. Segurança">
        <p>
          Adotamos medidas técnicas e organizacionais para proteger os dados, incluindo HTTPS,
          controle de acesso, princípio do menor privilégio, registro de auditoria e criptografia
          dos tokens de acesso (AES-256-GCM). Nenhum sistema é totalmente imune a incidentes; se
          ocorrer um incidente relevante, comunicaremos os titulares e as autoridades conforme a
          lei.
        </p>
      </LegalSection>

      <LegalSection title="9. Seus direitos">
        <p>Você pode solicitar, a qualquer momento:</p>
        <LegalList
          items={[
            'confirmação da existência de tratamento e acesso aos dados;',
            'correção de dados incompletos, inexatos ou desatualizados;',
            'anonimização, bloqueio ou eliminação de dados desnecessários ou excessivos;',
            'portabilidade, observados os segredos comercial e industrial;',
            'eliminação dos dados tratados com consentimento;',
            'informação sobre compartilhamentos;',
            'revogação do consentimento e oposição a tratamentos específicos.',
          ]}
        />
        <p>
          Para exercer seus direitos, escreva para{' '}
          <a className="text-primary hover:underline" href="mailto:suporte@vupia.com.br">suporte@vupia.com.br</a>.
          Responderemos em até 15 dias. Podemos pedir uma confirmação de identidade para proteger
          sua conta.
        </p>
        <p>
          Você também pode revogar o acesso do aplicativo às plataformas Meta diretamente nas
          configurações da sua conta do Instagram, Threads ou Facebook, em “Apps e sites”.
        </p>
      </LegalSection>

      <LegalSection title="10. Exclusão de dados">
        <p>
          As instruções completas estão em{' '}
          <a className="text-primary hover:underline" href="/exclusao-de-dados">vupia.com.br/exclusao-de-dados</a>.
          Em resumo: revogue o acesso nas configurações da plataforma e/ou envie um e-mail para{' '}
          <a className="text-primary hover:underline" href="mailto:suporte@vupia.com.br">suporte@vupia.com.br</a>{' '}
          com o assunto “Exclusão de dados”, informando a plataforma e o nome de usuário. A
          exclusão é concluída em até 30 dias, salvo dados que precisem ser mantidos por
          obrigação legal.
        </p>
      </LegalSection>

      <LegalSection title="11. Cookies">
        <p>
          Usamos cookies essenciais para autenticação e segurança e cookies de preferência, como
          o tema claro/escuro. Você pode bloquear cookies no navegador, mas partes do serviço
          podem deixar de funcionar. Não usamos cookies de publicidade de terceiros.
        </p>
      </LegalSection>

      <LegalSection title="12. Crianças e adolescentes">
        <p>
          O serviço é destinado a maiores de 18 anos e a empresas. Não coletamos
          intencionalmente dados de crianças ou adolescentes. Se identificarmos esse tipo de
          dado, ele será eliminado.
        </p>
      </LegalSection>

      <LegalSection title="13. Alterações desta política">
        <p>
          Podemos atualizar esta política para refletir mudanças no serviço ou na legislação. A
          data de “Última atualização” será alterada e, em mudanças relevantes, comunicaremos
          você pelos canais da conta. O uso contínuo após a atualização representa ciência da
          nova versão.
        </p>
      </LegalSection>

      <LegalSection title="14. Contato">
        <p>
          Dúvidas, solicitações ou reclamações sobre privacidade:{' '}
          <a className="text-primary hover:underline" href="mailto:suporte@vupia.com.br">suporte@vupia.com.br</a>.
        </p>
        <p>
          Você também pode apresentar reclamação à Autoridade Nacional de Proteção de Dados
          (ANPD), sem prejuízo do contato direto conosco.
        </p>
      </LegalSection>
    </LegalLayout>
  )
}
