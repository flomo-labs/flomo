import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { ContactInfo } from "@/components/contact-info";
import { BackLink } from "@/components/back-link";
import { Prose, ProseSection, ProseSummary } from "@/components/prose";
import { LEGAL_UPDATED_AT } from "@/content/legal";

export const metadata: Metadata = {
  title: "Política de privacidade · Flomo",
  description:
    "Quais dados o Flomo coleta, para quê, com quem passam e quais são os seus direitos.",
};

export default function PrivacidadePage() {
  return (
    <Prose>
      <PageHeader
        back={<BackLink fallbackHref="/" />}
        title="Política de privacidade"
        description={`Última atualização: ${LEGAL_UPDATED_AT}`}
      />

      <p>
        Esta política explica como o Flomo trata os seus dados pessoais, em
        linha com a Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018). O
        Flomo ainda está em construção, é de uso não comercial e é aberto apenas
        a maiores de 18 anos.
      </p>

      <ProseSummary>
        <ul>
          <li>Guardamos só o que o serviço precisa para funcionar.</li>
          <li>Não vendemos seus dados nem os usamos para publicidade.</li>
          <li>
            Não usamos cookies de rastreamento. Medimos apenas visitas ao site,
            de forma agregada e sem identificar você.
          </li>
          <li>Você escolhe se o seu perfil é público ou privado.</li>
          <li>
            Você exclui a sua conta e todos os seus dados sozinho, em
            Configurações.
          </li>
        </ul>
      </ProseSummary>

      <ProseSection title="Quem é responsável pelos seus dados">
        <p>
          O Flomo é o controlador dos dados pessoais tratados no serviço, ou
          seja, quem decide como e por que eles são usados. O canal para
          qualquer assunto de privacidade, inclusive o de encarregado pelo
          tratamento de dados, é <ContactInfo />.
        </p>
      </ProseSection>

      <ProseSection title="Quais dados coletamos">
        <ul>
          <li>
            <strong>Da sua conta Google</strong>, quando você entra com ela:
            nome, e-mail e foto. O e-mail serve para identificar a conta e não é
            exibido a outros usuários.
          </li>
          <li>
            <strong>Do cadastro por e-mail</strong>, se você preferir: o e-mail
            e a senha. A senha é guardada de forma protegida (hash) e nem nós a
            conseguimos ler.
          </li>
          <li>
            <strong>Do seu perfil</strong>: nome de usuário (handle), nome de
            exibição, foto, bio, país, fuso horário, idioma, data de nascimento
            e se o perfil é público ou privado.
          </li>
          <li>
            <strong>Do que você faz no Flomo</strong>: a sua biblioteca (títulos
            e a situação de cada um), os episódios que marcou como vistos e as
            datas, notas, reações e voto em personagem, comentários, curtidas,
            quem você segue e quem segue você, pessoas que você bloqueou ou
            silenciou e as suas buscas recentes.
          </li>
          <li>
            <strong>Das suas notificações</strong>: os avisos que o Flomo cria
            para você, com o tipo, quem os causou (quando há), se você já leu e
            as suas escolhas de quais avisos receber. Veja a seção sobre
            notificações, mais abaixo.
          </li>
          <li>
            <strong>Da moderação</strong>: as denúncias que você faz (alvo,
            motivo e o texto que escrever), as medidas aplicadas ao seu conteúdo
            ou à sua conta, com o motivo, e as suas contestações. Quem é
            moderado não vê quem denunciou nem quem moderou.
          </li>
          <li>
            <strong>Do que você importa</strong> de outros serviços (TV Time,
            Letterboxd, Suite TV e Bingers): veja a seção sobre importação, mais
            abaixo.
          </li>
          <li>
            <strong>Preferências e acesso antecipado</strong>: a versão do app
            cujas novidades você já viu, as funções em teste liberadas para a
            sua conta e, se você abrir o Rewatch, o seu time de cada ano.
          </li>
          <li>
            <strong>Opinião sobre funções em teste</strong>: a nota, o texto e
            as respostas que você enviar, e o registro de quando você usou,
            concluiu, abandonou ou desfez uma dessas funções, sem título, nota
            de obra nem texto. Só você e quem administra o Flomo leem, para
            decidir quando a função vale para todas as contas. Evite escrever
            dados de outras pessoas. Tudo é apagado junto com a conta.
          </li>
        </ul>
        <p>
          Não pedimos documentos, localização, contatos nem dados sensíveis.
          Evite escrever dados sensíveis (de saúde, religião, orientação sexual
          etc.) em bio ou comentários: eles ficam visíveis conforme a
          visibilidade do seu perfil.
        </p>
      </ProseSection>

      <ProseSection title="Para que usamos e em que base legal">
        <ul>
          <li>
            <strong>Criar e manter a sua conta</strong>, mostrar o seu perfil e
            a sua biblioteca, calcular suas estatísticas, sugerir títulos a
            partir do que você viu e permitir seguir, comentar e avaliar:
            execução do serviço que você pediu ao criar a conta.
          </li>
          <li>
            <strong>Mostrar a sua atividade a quem segue você</strong>, e a
            deles a você: legítimo interesse, com a escolha de desligar cada
            tipo (veja &ldquo;O que os outros usuários veem&rdquo;).
          </li>
          <li>
            <strong>
              Definir as configurações iniciais de privacidade pela sua idade
            </strong>
            , a partir da data de nascimento: cumprimento de obrigação legal
            (ECA Digital, Lei 15.211/2025). A data e a idade não aparecem para
            outras pessoas.
          </li>
          <li>
            <strong>Enviar e-mails do serviço</strong>, como confirmação de
            cadastro e recuperação de senha: execução do serviço.
          </li>
          <li>
            <strong>Enviar avisos de novidades por e-mail</strong>, como o
            lançamento de uma funcionalidade que muda o que outras pessoas veem
            de você: legítimo interesse, só para contas com e-mail confirmado e
            data de nascimento informada de quem tem 18 anos ou mais. Cada aviso
            é enviado uma única vez, e todo e-mail traz o link para deixar de
            receber esses avisos, sem custo e sem precisar entrar na conta. A
            escolha também fica em Configurações &gt; Notificações. Os e-mails
            da conta não são afetados.
          </li>
          <li>
            <strong>Enviar e-mail sobre decisões da moderação</strong> (aviso
            sobre um conteúdo seu, medida aplicada à conta e resultado de uma
            contestação): execução do serviço e cumprimento de obrigação legal
            de informar quem foi moderado. Vai a toda conta com e-mail
            confirmado e não se desliga.
          </li>
          <li>
            <strong>Enviar e-mail quando alguém pede para seguir você</strong>:
            legítimo interesse, só para quem tem data de nascimento informada e
            18 anos ou mais. São no máximo um por dia, e você pode deixar de
            receber pelo link do próprio e-mail, sem custo e sem precisar entrar
            na conta, ou em Configurações &gt; Notificações.
          </li>
          <li>
            <strong>Manter o serviço seguro e funcionando</strong>, o que inclui
            limitar abusos, investigar erros e moderar conteúdo denunciado:
            legítimo interesse, sempre com o mínimo de dados.
          </li>
          <li>
            <strong>Guardar registros de acesso</strong>: cumprimento de
            obrigação legal (Marco Civil da Internet). Guardamos o endereço IP,
            a data e a hora de uso de quem está com a conta aberta.
          </li>
          <li>
            <strong>Funções opcionais</strong>, como a importação de histórico:
            o seu consentimento, que você pode retirar a qualquer momento (veja
            &ldquo;Seus direitos&rdquo;).
          </li>
        </ul>
        <p>
          Não vendemos nem compartilhamos seus dados para publicidade, e não
          tomamos decisões automatizadas que produzam efeitos jurídicos sobre
          você.
        </p>
      </ProseSection>

      <ProseSection title="O que os outros usuários veem">
        <p>
          Quem tem conta no Flomo vê o seu nome de exibição, o nome de usuário e
          a foto, e as contagens de seguidores e de seguindo. Num perfil
          público, a biblioteca, os cinco números do perfil (séries, filmes,
          episódios, horas e notas dadas) e os comentários também ficam visíveis
          a outros usuários. As medalhas do perfil, entre elas a do seu time do
          Rewatch, também. Num perfil privado, isso só aparece para quem você
          aceitou como seguidor. A tela de Estatísticas, com os gráficos e o
          detalhe por período, é só sua e não aparece para mais ninguém. As suas
          notas entram em médias que somam todos os usuários, sem identificar
          ninguém. Com o seu nome, elas aparecem na sua biblioteca, para quem
          pode ver o seu perfil, e na atividade dos amigos, para quem segue
          você. Em Configurações &gt; Privacidade você escolhe cada uma dessas
          exibições. Se você compartilha os assistidos, o que você viu também
          conta, sem identificar você, para as listas Populares no Flomo (só o
          que marcou na hora) e Quem viu também viu (todo o histórico, importado
          também). Você pode bloquear alguém para deixar de ver e de ser visto
          por essa pessoa, ou silenciar alguém para deixar de ver os comentários
          e a atividade dessa pessoa, sem que ela seja avisada. O histórico
          importado e o registro retroativo não geram atividade para os seus
          amigos.
        </p>
        <p>
          <strong>Atividade dos amigos:</strong> quem segue você, com o pedido
          aceito quando o perfil é privado, pode ver o que você marcou como
          assistido na hora e o seu voto em personagem, as notas, os comentários
          publicados e o que você curtiu. Isso aparece num painel de atividade,
          no Descobrir e na tela do título, onde o seu nome pode aparecer entre
          os amigos que assistiram mesmo tempos depois. O painel e o Descobrir
          mostram os últimos 30 dias. São quatro escolhas separadas: o que você
          assistiu, as notas, as curtidas e os comentários. Enquanto você não
          escolhe, elas ficam ligadas para quem informou a data de nascimento e
          tem 18 anos ou mais, e desligadas nos outros casos. Desligar vale
          também para o que já foi registrado. Os ajustes ficam em Configurações
          &gt; Privacidade, nas contas que já têm a atividade disponível.
        </p>
      </ProseSection>

      <ProseSection title="Notificações">
        <p>
          Dentro do app, o Flomo avisa você de coisas como um novo seguidor, um
          pedido para seguir o seu perfil, um pedido aceito, uma curtida num
          comentário seu, a mudança de situação de uma ideia que você sugeriu e
          avisos ou decisões da moderação. Cada aviso fica ligado só à sua
          conta, e quem o causou aparece apenas com o nome de exibição, o nome
          de usuário e a foto que já são visíveis a quem tem conta. Avisos da
          moderação nunca mostram quem moderou nem quem denunciou.
        </p>
        <p>
          Em Configurações, no grupo Notificações, você desliga cada tipo de
          aviso opcional. Os avisos da moderação não se desligam, porque tratam
          de decisões sobre a sua conta. Desligar um tipo impede que novos
          avisos dele sejam criados, e os que já existem continuam na sua lista.
        </p>
        <p>
          Guardamos as notificações por 90 dias. Depois disso elas deixam de
          aparecer e são apagadas aos poucos, quando chega um aviso novo para
          você. Ao excluir a conta, as suas notificações e as que a sua conta
          causou para outras pessoas são apagadas.
        </p>
        <p>
          Algumas notificações também chegam por e-mail: o pedido para seguir o
          seu perfil, que você pode desligar, e os avisos, as medidas e o
          resultado de contestação da moderação, que não se desligam. O e-mail
          não diz quem pediu para seguir nem reproduz o conteúdo moderado: esses
          detalhes só aparecem no app. Os demais avisos ficam só no app.
        </p>
      </ProseSection>

      <ProseSection title="Importação de histórico">
        <p>
          Se você usar a importação, o arquivo exportado do outro serviço é
          aberto e lido no seu próprio navegador. Ao servidor chegam apenas os
          itens já organizados (série, episódio visto ou filme, com data, nota e
          situação, quando o arquivo traz). Não lemos credenciais, dados de
          dispositivo, amigos, comentários nem outros dados pessoais que o
          arquivo possa ter, e o arquivo em si nunca é guardado.
        </p>
        <p>
          Depois que você confirma, esses itens ficam guardados no servidor só
          enquanto a gravação acontece, para ela continuar com a tela fechada.
          São apagados à medida que são gravados. Se a importação parar antes do
          fim, o que sobrar é apagado na própria falha ou em até 8 dias.
        </p>
        <p>
          Guardamos o registro de cada importação (origem, quantidades, situação
          e o que ela criou ou preencheu, para poder desfazer) e, enquanto você
          não resolve, os itens que não conseguimos associar a um título (nome,
          tipo e ano do arquivo e a sua decisão). Tudo isso fica ligado só à sua
          conta e é apagado com ela. O que serve só para desfazer alterações em
          itens que você já tinha vale por 90 dias e é apagado na primeira vez
          que você abrir a tela de importar depois disso.
        </p>
      </ProseSection>

      <ProseSection title="Cookies e armazenamento no aparelho">
        <p>
          O único cookie que usamos é o de sessão, necessário para manter você
          conectado. Não usamos cookies de rastreamento nem de publicidade. A
          medição de visitas (Vercel Web Analytics) não usa cookies nem guarda
          informação no seu aparelho, por isso não exibimos aviso de cookies.
        </p>
        <p>
          Guardamos no próprio aparelho, sem enviar a ninguém, o tema escolhido
          (claro, escuro ou automático), outras preferências de aparência, a
          marca de que você já viu a página de novidades, a escolha de adiar ou
          não ver mais o pedido de feedback e, para quem não entrou na conta, as
          buscas recentes da visita atual.
        </p>
      </ProseSection>

      <ProseSection title="Com quem os dados passam">
        <p>
          Para funcionar, usamos serviços que processam dados em nosso nome:
        </p>
        <ul>
          <li>Google, para o login com a conta Google;</li>
          <li>
            Supabase, para o banco de dados e a autenticação (região do Brasil);
          </li>
          <li>
            Vercel, para servir o site (as funções rodam em São Paulo). Como em
            qualquer hospedagem, ela recebe o endereço IP e os dados técnicos
            das requisições e guarda registros de acesso;
          </li>
          <li>
            Cloudflare (empresa dos Estados Unidos), com o Turnstile, que
            verifica se quem cria a conta, entra com senha ou pede uma senha
            nova é uma pessoa e não um robô. Nessas telas o seu navegador envia
            à Cloudflare o endereço IP e dados técnicos do navegador, usados só
            para essa verificação e para proteger o serviço, conforme o{" "}
            <a href="https://www.cloudflare.com/turnstile-privacy-policy/">
              aviso de privacidade do Turnstile
            </a>
            ;
          </li>
          <li>
            Cloudflare (R2), para guardar as cópias de segurança do banco de
            dados, criptografadas antes do envio;
          </li>
          <li>
            Resend (empresa dos Estados Unidos, com envio pela infraestrutura da
            Amazon em São Paulo), para o envio dos e-mails do serviço, como
            confirmação de cadastro e recuperação de senha, dos avisos de
            novidades e dos e-mails de notificação (recebe o seu endereço de
            e-mail e o texto de cada mensagem). É uma transferência
            internacional de dados, feita com base em cláusulas contratuais;
          </li>
          <li>
            Apple (iCloud), para receber as mensagens que você enviar ao nosso
            e-mail de contato;
          </li>
          <li>
            Sentry (servidores na União Europeia), para registrar erros do
            servidor (mensagem do erro e o caminho da página, sem endereço IP,
            sem cookies e sem o que foi digitado na busca);
          </li>
          <li>
            Vercel Web Analytics, para contar visitas e páginas mais acessadas
            de forma agregada, sem cookies e sem identificar você entre uma
            visita e outra. Os endereços das páginas vão sem o nome de usuário e
            sem o que foi digitado na busca.
          </li>
        </ul>
        <p>
          Os dados de filmes e séries vêm do TMDB. O nosso servidor consulta o
          TMDB sem enviar dados dos usuários, mas os pôsteres e as imagens são
          carregados pelo seu navegador diretamente do servidor de imagens do
          TMDB, que por isso recebe o seu endereço IP e dados técnicos do
          navegador, como em qualquer site que mostra imagens de terceiros. Se
          passarmos a usar outros serviços que tratem dados pessoais,
          atualizaremos esta política antes.
        </p>
      </ProseSection>

      <ProseSection title="Transferência para outros países">
        <p>
          O banco de dados e as funções do site ficam no Brasil. Alguns dos
          serviços listados acima, como Google, Cloudflare, Sentry (União
          Europeia) e o servidor de imagens do TMDB, podem tratar dados fora do
          país. Nesses casos, contamos com as garantias de cada fornecedor para
          a proteção dos dados, como exige a LGPD.
        </p>
      </ProseSection>

      <ProseSection title="Segurança">
        <p>
          Protegemos os dados com conexão criptografada (HTTPS), senhas
          guardadas em hash, regras de acesso no banco que fazem cada pessoa ver
          apenas o que é seu e o que é público, e acesso restrito de quem opera
          o serviço. Nenhum sistema é totalmente à prova de falhas; se ocorrer
          um incidente de segurança que possa causar risco ou dano relevante a
          você, avisaremos você e a ANPD, como a lei exige.
        </p>
      </ProseSection>

      <ProseSection title="Crianças e adolescentes">
        <p>
          O Flomo é só para maiores de 18 anos e não coleta dados de menores de
          propósito. Se soubermos que uma conta é de menor de idade, ela será
          encerrada e os dados, apagados. Se você achar que isso aconteceu, fale
          com a gente.
        </p>
      </ProseSection>

      <ProseSection title="Por quanto tempo guardamos">
        <p>
          Enquanto a sua conta existir. Ao excluir a conta, o perfil, a
          biblioteca, o progresso, o histórico, as notas, os comentários, as
          notificações e o registro das importações são apagados, sem volta. Por
          obrigação legal, os registros de acesso ficam por 6 meses, conforme o
          Marco Civil da Internet. O registro de cada aviso por e-mail enviado e
          a sua escolha de não receber avisos ficam enquanto a conta existir e
          são apagados com ela. O registro de cada e-mail de notificação enviado
          fica por cerca de 90 dias, para não repetir o envio, e é apagado antes
          se a conta for excluída.
        </p>
        <p>
          Fazemos uma cópia de segurança diária e criptografada do banco de
          dados. Cada cópia é apagada depois de cerca de 35 dias, então os dados
          de uma conta excluída continuam nas cópias até esse prazo acabar. Elas
          só servem para recuperar o serviço e, se uma for usada, as exclusões
          pedidas depois dela são refeitas.
        </p>
        <p>
          Os registros de denúncias, medidas, sanções e contestações ficam por 2
          anos depois de o caso encerrar, para tratar reincidência e responder a
          questionamentos. O prazo conta da análise da denúncia, da decisão
          sobre a medida ou a contestação e do fim da sanção. Um banimento em
          vigor fica registrado enquanto a conta existir, e o prazo conta da
          exclusão. Esses registros não são apagados junto com a conta: ficam
          ligados a um identificador interno, sem nome nem e-mail, além do que
          tiver sido escrito nos textos. O valor tirado de um perfil pela
          moderação é apagado com a conta.
        </p>
      </ProseSection>

      <ProseSection title="Seus direitos">
        <p>Pela LGPD, você pode pedir a qualquer momento:</p>
        <ul>
          <li>a confirmação de que tratamos seus dados e o acesso a eles;</li>
          <li>a correção de dados incompletos, inexatos ou desatualizados;</li>
          <li>
            a anonimização, o bloqueio ou a eliminação de dados desnecessários
            ou tratados fora da lei;
          </li>
          <li>a portabilidade dos seus dados;</li>
          <li>a eliminação dos dados tratados com o seu consentimento;</li>
          <li>informações sobre com quem compartilhamos os seus dados;</li>
          <li>
            informações sobre a possibilidade de não consentir e sobre as
            consequências disso, e a revogação do consentimento;
          </li>
          <li>a revisão de decisões tomadas de forma automatizada.</li>
        </ul>
        <p>
          Você corrige o seu perfil, baixa os seus dados e exclui a sua conta
          sozinho em Configurações &gt; Conta. O arquivo é um .zip com um JSON
          completo e planilhas, e inclui os registros de acesso. Sobre a
          moderação, ele traz as denúncias que você fez, as medidas que recebeu,
          com o motivo e a data, e as suas contestações. Não traz quem denunciou
          ou moderou nem o que outra pessoa escreveu ao denunciar você.
        </p>
        <p>
          Para exercer qualquer direito ou tirar dúvidas, escreva para{" "}
          <ContactInfo />. Respondemos o mais rápido possível e, no máximo, no
          prazo que a lei prevê. Se não ficar satisfeito, você pode reclamar à
          Autoridade Nacional de Proteção de Dados (ANPD).
        </p>
      </ProseSection>

      <ProseSection title="Mudanças nesta política">
        <p>
          Se algo mudar de forma relevante, atualizaremos a data no topo desta
          página e avisaremos você no serviço antes de a mudança valer. As
          regras de uso do serviço estão nos{" "}
          <Link href="/termos">termos de uso</Link>.
        </p>
      </ProseSection>
    </Prose>
  );
}
