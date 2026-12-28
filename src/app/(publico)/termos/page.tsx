import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { ContactInfo } from "@/components/contact-info";
import { BackLink } from "@/components/back-link";
import { Prose, ProseSection, ProseSummary } from "@/components/prose";
import { LEGAL_UPDATED_AT } from "@/content/legal";

export const metadata: Metadata = {
  title: "Termos de uso · Flomo",
  description: "As regras para usar o Flomo.",
};

export default function TermosPage() {
  return (
    <Prose>
      <PageHeader
        back={<BackLink fallbackHref="/" />}
        title="Termos de uso"
        description={`Última atualização: ${LEGAL_UPDATED_AT}`}
      />

      <p>
        Ao criar uma conta ou usar o Flomo, você concorda com estes termos. Se
        não concordar, não use o serviço.
      </p>

      <ProseSummary>
        <ul>
          <li>O Flomo é para maiores de 18 anos.</li>
          <li>
            O que você escreve é seu, mas precisa respeitar as regras de
            conteúdo.
          </li>
          <li>O serviço está em construção e pode mudar ou sair do ar.</li>
          <li>
            Você pode excluir a sua conta quando quiser, em Configurações.
          </li>
        </ul>
      </ProseSummary>

      <ProseSection title="Quem pode usar">
        <p>
          O Flomo só pode ser usado por pessoas com 18 anos ou mais. Ao entrar,
          você declara ter essa idade. Podemos encerrar contas que não cumpram
          essa regra.
        </p>
      </ProseSection>

      <ProseSection title="Sua conta">
        <p>
          Você entra com a sua conta Google ou com e-mail e senha. Você é
          responsável pelo que acontece na sua conta, deve manter a senha em
          segredo e nos avisar se achar que ela foi usada por outra pessoa. Cada
          pessoa deve ter uma conta, com informações verdadeiras o bastante para
          não se passar por outra pessoa.
        </p>
      </ProseSection>

      <ProseSection title="O que você publica">
        <p>
          Notas, comentários, bio e outros conteúdos continuam sendo seus. Ao
          publicá-los, você nos autoriza a exibi-los no Flomo, conforme a
          visibilidade que escolher. Publique apenas o que você tem direito de
          publicar.
        </p>
        <p>É proibido publicar conteúdo que:</p>
        <ul>
          <li>seja ilegal, ofensivo, discriminatório ou de assédio;</li>
          <li>exponha dados pessoais de terceiros;</li>
          <li>seja spam ou tente enganar outras pessoas;</li>
          <li>
            faça uso de um nome de usuário ou foto para se passar por outra
            pessoa.
          </li>
        </ul>
        <p>
          Não use o serviço para sobrecarregá-lo, burlar seus limites ou coletar
          dados em massa.
        </p>
      </ProseSection>

      <ProseSection title="Denúncias e moderação">
        <p>
          Você pode denunciar comentários e perfis de outras pessoas pelo botão
          Denunciar. Quem é denunciado não fica sabendo quem denunciou, e você é
          avisado no app quando a denúncia é analisada. Há um limite de
          denúncias por período.
        </p>
        <p>
          Quando um conteúdo ou uma conta descumpre estes termos, mesmo sem
          denúncia, a moderação pode:
        </p>
        <ul>
          <li>marcar um comentário como spoiler;</li>
          <li>
            ocultar um comentário, que deixa de aparecer para os outros, ou
            removê-lo;
          </li>
          <li>
            tirar do perfil o nome de exibição, a bio, a foto ou o nome de
            usuário (você não consegue gravar de novo o mesmo texto);
          </li>
          <li>
            advertir, suspender a conta por 1, 7 ou 30 dias ou bani-la de forma
            permanente.
          </li>
        </ul>
        <p>
          Durante uma suspensão, você continua entrando, lendo, usando a sua
          biblioteca e apagando o que é seu, mas não comenta, não segue, não
          denuncia e não edita o perfil. Com a conta banida, você não cria nem
          altera conteúdo, mas continua podendo ver os avisos, contestar, apagar
          o que é seu, pedir os seus dados e excluir a conta.
        </p>
        <p>
          Cada medida vem com um aviso no app e o motivo. Você pode contestá-la
          uma vez, em Avisos da moderação, e quem decide é uma pessoa diferente
          da que a aplicou. A medida continua valendo durante a análise. Se for
          desfeita, o que foi alterado volta quando ainda for possível, mas uma
          foto apagada não é recuperada. A decisão encerra o caso no Flomo e não
          afasta os direitos que a lei garante a você.
        </p>
      </ProseSection>

      <ProseSection title="Importação de histórico">
        <p>
          Você só deve importar dados da sua própria conta em outros serviços e
          é responsável por respeitar os termos deles. O Flomo não é afiliado a
          TV Time, Letterboxd, Suite TV nem Bingers. A importação só acrescenta
          ou completa o que você já tem, e você pode desfazer cada importação;
          mesmo assim, confira o resultado, pois a associação com os títulos do
          catálogo pode não ser perfeita.
        </p>
      </ProseSection>

      <ProseSection title="Dados de filmes e séries">
        <p>
          As informações e imagens de filmes e séries pertencem a seus
          respectivos titulares e vêm do TMDB (veja{" "}
          <Link href="/sobre">Sobre</Link>
          ). Você não deve copiá-las em massa nem redistribuí-las. As médias e
          notas do TMDB, quando aparecem, não são do Flomo.
        </p>
      </ProseSection>

      <ProseSection title="Serviço em construção">
        <p>
          O Flomo é de uso não comercial e novas funções chegam aos poucos,
          algumas antes em acesso antecipado para parte das contas. O serviço é
          oferecido como está, sem garantia de disponibilidade, e pode mudar,
          ficar fora do ar ou ser encerrado. Dados podem ser perdidos em falhas
          ou mudanças; por enquanto, não há garantia de cópia de segurança. Não
          nos responsabilizamos por perdas que a lei não nos obrigue a assumir.
        </p>
      </ProseSection>

      <ProseSection title="Propriedade intelectual do Flomo">
        <p>
          O nome, a marca, o design e o código do Flomo pertencem ao Flomo. Você
          pode usar o serviço, mas não pode copiar a marca nem se passar pelo
          Flomo.
        </p>
      </ProseSection>

      <ProseSection title="Como encerrar a sua conta">
        <p>
          Você pode excluir a sua conta quando quiser, em Configurações. A
          exclusão apaga os seus dados sem volta, como descrito na{" "}
          <Link href="/privacidade">política de privacidade</Link>. Podemos
          suspender ou encerrar contas que descumpram estes termos ou a lei.
        </p>
      </ProseSection>

      <ProseSection title="Privacidade">
        <p>
          O tratamento dos seus dados está descrito na{" "}
          <Link href="/privacidade">política de privacidade</Link>.
        </p>
      </ProseSection>

      <ProseSection title="Mudanças e contato">
        <p>
          Podemos atualizar estes termos; a data no topo mostra a versão em
          vigor. Quando a mudança for relevante, avisaremos você no serviço
          antes de ela valer e, se necessário, pediremos um novo aceite. Usar o
          serviço depois disso significa concordar com a nova versão. Estes
          termos seguem a lei brasileira. Dúvidas: <ContactInfo />.
        </p>
      </ProseSection>
    </Prose>
  );
}
