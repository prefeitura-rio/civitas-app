import { Clock, LayoutDashboard, MapPinned } from 'lucide-react'
import Image from 'next/image'
import type { ReactNode } from 'react'

import { Tag } from './card/components/sub-card/components/tag'

export type TagType = 'Adicionado' | 'Alterado' | 'Corrigido' | 'Removido'

export interface SubCard {
  title: string
  tag: TagType
  content: ReactNode
}

export interface Card {
  title: string
  subCards: SubCard[]
}

export const changelog: Card[] = [
  {
    title: '9 de Dezembro de 2026',
    subCards: [
      {
        tag: 'Adicionado',
        title: 'Possivelmente parado',
        content: (
          <>
            <p>
              Leituras consecutivas da mesma placa no mesmo local ou em pontos
              próximos agora recebem uma indicação de veículo possivelmente
              parado.
            </p>
            <h4>Busca por Placa</h4>
            <p>
              No ponto de detecção, a indicação{' '}
              <strong>Possivelmente parado</strong> mostra a quantidade de
              detecções; ao passar o cursor, também é possível consultar a
              duração em minutos.
            </p>
            <p>Na lista de detecções da viagem:</p>
            <ul>
              <li>
                <strong>Bolinha cinza:</strong> marca o início ou o fim da
                sequência de detecções do veículo possivelmente parado.
              </li>
              <li>
                <strong>Linha cinza pontilhada:</strong> liga esses dois
                registros. As leituras intermediárias entram na contagem, sem
                aparecer como pontos individuais.
              </li>
              <li>
                <strong>Linha azul contínua:</strong> liga as demais detecções
                da viagem, antes ou depois dessa sequência.
              </li>
            </ul>
            <h4>Busca por Radar</h4>
            <p>
              A coluna <strong>Possivelmente parado até</strong> mostra a data e
              o horário da última leitura da sequência e o total de detecções.
            </p>
            <p>
              A indicação se baseia nas leituras da placa e não confirma que o
              veículo ficou parado ou estacionado durante todo o intervalo.
            </p>
          </>
        ),
      },
    ],
  },
  {
    title: '9 de Dezembro de 2026',
    subCards: [
      {
        tag: 'Alterado',
        title: 'Campo de busca no Mapa',
        content: (
          <>
            <p>
              A busca do mapa agora lista câmeras e equipamentos LPR com código,
              tipo, origem e endereço, respeitando os filtros ativos de camadas
              e origem. Equipamentos ocultos pelos filtros não aparecem nos
              resultados. A busca considera o código completo e ignora zeros à
              esquerda: pesquisar por <strong>123</strong> encontra{' '}
              <strong>0000123</strong> e <strong>000123</strong>. Quando vários
              equipamentos compartilham o mesmo código, todos aparecem na lista
              para escolha.
            </p>
            <Image
              src="https://storage.googleapis.com/rj-civitas-public/assets/busca_mapa_equipamentos.png"
              alt="Campo de busca do mapa exibindo resultados de LPR e Câmera para o código 0000123, com tipo, origem e endereço"
              width={353}
              height={193}
              className="h-auto w-auto rounded-md"
            />
            <p>
              Ao selecionar um equipamento na lista, o mapa aproxima o ponto e
              abre o card correspondente (Informações do Equipamento para LPR ou
              o card da Câmera), com o anel de destaque acompanhando o ícone
              conforme o zoom e o agrupamento. É possível navegar pelas opções
              com as setas do teclado, confirmar com <strong>Enter</strong>{' '}
              (selecionando diretamente quando há resultado único ou mantendo a
              lista aberta quando há vários) e limpar a busca pelo botão{' '}
              <strong>×</strong>. As buscas por endereço ou coordenadas
              continuam exibindo um pin no local selecionado.
            </p>
          </>
        ),
      },
    ],
  },
  {
    title: '1 de Dezembro de 2026',
    subCards: [
      {
        tag: 'Alterado',
        title: 'Busca por radar nas demandas',
        content: (
          <>
            <p>
              O serviço de busca por radar das demandas passou a funcionar como
              a tela de Busca por Equipamento: um período de até 5 horas, uma
              placa (opcional) e os equipamentos, um por campo, com o botão
              &quot;Adicionar equipamento&quot;. Cada equipamento é escolhido
              numa lista pesquisável por código, local ou bairro, que mostra
              onde ele fica. Um código que não existe na lista oficial de pontos
              de coleta é sinalizado no próprio campo e barrado ao salvar.
            </p>
            <p>
              Como nos outros serviços, esses campos podem ficar em branco ao
              criar ou converter a demanda. Para marcar a busca por radar como
              concluída, é preciso informar o período, pelo menos um equipamento
              e a orientação.
            </p>
            <p>
              O campo &quot;Endereço do radar&quot; saiu. Os equipamentos
              escritos nele nas demandas antigas foram trazidos para a nova
              lista, e o dossiê em PDF mostra cada equipamento com o seu local.
            </p>
          </>
        ),
      },
    ],
  },
  {
    title: '30 de Novembro de 2026',
    subCards: [
      {
        tag: 'Alterado',
        title: 'E-mail no levantamento prévio',
        content: (
          <p>
            Agora é possível cadastrar um levantamento prévio sem o e-mail do
            requisitante. O e-mail só é pedido quando o levantamento vira
            demanda, e é para esse endereço que vai a confirmação de recebimento
            com o número da demanda.
          </p>
        ),
      },
      {
        tag: 'Adicionado',
        title: 'Campos obrigatórios em destaque',
        content: (
          <p>
            Nas telas de criar e de converter demandas, os campos que precisam
            ser preenchidos agora aparecem marcados com *. Ao salvar, o sistema
            mostra de uma vez tudo o que ainda falta preencher.
          </p>
        ),
      },
      {
        tag: 'Corrigido',
        title: 'Arquivos ao converter um levantamento prévio',
        content: (
          <p>
            Ao transformar um levantamento prévio em demanda, os arquivos que já
            estavam anexados, inclusive os que chegaram por e-mail, aparecem no
            formulário. Não é mais preciso anexar tudo de novo.
          </p>
        ),
      },
      {
        tag: 'Corrigido',
        title: 'Endereços e avisos ao converter um levantamento prévio',
        content: (
          <p>
            Os endereços dos serviços de imagem voltam a aparecer ao converter
            ou reabrir uma demanda. Quando falta alguma informação, o sistema
            agora mostra qual serviço precisa ser corrigido.
          </p>
        ),
      },
    ],
  },
  {
    title: '25 de Novembro de 2026',
    subCards: [
      {
        tag: 'Adicionado',
        title: 'Desativar e reativar usuários',
        content: (
          <>
            <p>
              Em <strong>Demandas &gt; Cadastro de Perfil</strong>,
              coordenadores podem desativar o acesso de um usuário à CIVITAS sem
              perder o histórico dele. Basta abrir <strong>Editar</strong> e
              usar <strong>Desativar usuário</strong>.
            </p>
            <Image
              src="https://storage.googleapis.com/rj-civitas-public/assets/desativar_usuario_transferencia_v2.png"
              alt="Diálogo Desativar usuário com a lista de motivos, o campo de observação e a escolha de quem assume o chamado aberto"
              width={300}
              height={503}
              className="h-auto w-auto rounded-md"
            />
            <p>
              É preciso escolher o motivo, que fica registrado no histórico do
              usuário:
            </p>
            <ul>
              <li>
                <strong>Desligamento</strong>: a pessoa saiu de vez, por
                exoneração, fim de contrato, fim do projeto ou aposentadoria.
              </li>
              <li>
                <strong>Transferência de órgão/setor</strong>: a pessoa continua
                na Prefeitura, mas foi para um órgão ou setor que não usa a
                CIVITAS ou que não deve ter esse acesso.
              </li>
              <li>
                <strong>Afastamento temporário (férias, licença)</strong>:
                ausência com data para voltar, como férias, licença médica ou
                licença-maternidade. É o caso típico de reativar depois.
              </li>
              <li>
                <strong>Bloqueio administrativo</strong>: corte de acesso
                decidido pela coordenação por conduta ou segurança, como uso
                indevido, apuração em andamento ou suspeita de credencial
                comprometida.
              </li>
              <li>
                <strong>Outro</strong>: quando nenhum dos anteriores se aplica,
                como uma conta duplicada. Nesse caso a observação é obrigatória.
              </li>
            </ul>
            <p>Ao confirmar a desativação:</p>
            <ul>
              <li>
                Se o usuário for o único responsável por chamados abertos, é
                preciso escolher quem vai assumi-los. A lista mostra apenas quem
                pode atuar nesses chamados, começando pela equipe do chamado.
              </li>
              <li>
                O usuário sai das equipes e dos chamados abertos que dividia com
                outras pessoas. O histórico e os chamados arquivados continuam
                com o nome dele.
              </li>
              <li>
                Se ninguém puder assumir esses chamados, o diálogo avisa e a
                desativação fica bloqueada até a configuração do workflow ser
                revista.
              </li>
              <li>
                Se o usuário for o único adjunto ativo de uma equipe, o diálogo
                avisa que novos chamados para essa equipe serão recusados até
                outro adjunto ser cadastrado. O aviso não impede a desativação.
              </li>
              <li>
                O usuário sai das equipes e dos chamados abertos que dividia com
                outras pessoas. O histórico e os chamados arquivados continuam
                com o nome dele.
              </li>
              <li>
                Para reativar, use <strong>Reativar usuário</strong> no mesmo
                lugar. Ali, coordenadores também veem quem desativou, quando, o
                motivo e a observação. O acesso volta no próximo login, mas o
                usuário precisa ser adicionado de novo às equipes.
              </li>
            </ul>
          </>
        ),
      },
      {
        tag: 'Alterado',
        title: 'Novos filtros no Cadastro de Perfil',
        content: (
          <>
            <p>
              O <strong>Cadastro de Perfil</strong> ganhou uma linha de filtros:
            </p>
            <ul>
              <li>
                <strong>Buscar</strong>: por nome, usuário, e-mail ou CPF.
              </li>
              <li>
                <strong>Situação</strong>: <strong>Ativos</strong> (o padrão),{' '}
                <strong>Inativos</strong> ou <strong>Todos</strong>. Em{' '}
                <strong>Todos</strong>, os desativados aparecem esmaecidos e com
                o selo <strong>Inativo</strong>.
              </li>
              <li>
                <strong>Perfil de acesso</strong>: um perfil específico ou{' '}
                <strong>Sem perfil</strong>, para achar quem ainda não recebeu
                acesso.
              </li>
              <li>
                <strong>Motivo da desativação</strong>: disponível com a
                situação <strong>Inativos</strong> ou <strong>Todos</strong>.
              </li>
            </ul>
            <p>
              Com a situação <strong>Inativos</strong> ou <strong>Todos</strong>
              , a tabela mostra as colunas <strong>Motivo</strong> e{' '}
              <strong>Desativado em</strong>.
            </p>
            <Image
              src="https://storage.googleapis.com/rj-civitas-public/assets/cadastro_perfil_filtros.png"
              alt="Cadastro de Perfil com os filtros Buscar, Situação, Perfil de acesso e Motivo da desativação, e as colunas Motivo e Desativado em"
              width={1568}
              height={611}
              className="h-auto w-auto rounded-md"
            />
          </>
        ),
      },
      {
        tag: 'Alterado',
        title: 'Usuários desativados nas Demandas',
        content: (
          <>
            <ul>
              <li>
                Usuários desativados não aparecem mais nas listas para atribuir
                responsáveis ou montar equipes.
              </li>
              <li>
                No cabeçalho do chamado, responsáveis desativados aparecem com o
                selo <strong>Inativo</strong>. Isso acontece nos chamados
                arquivados, que mantêm o histórico de quem atuou neles.
              </li>
              <li>
                No filtro de adjunto dos <strong>Fechamentos</strong>, os
                adjuntos desativados continuam disponíveis, marcados como
                &quot;(inativo)&quot;, para consulta do histórico.
              </li>
              <li>
                Equipes sem colaboradores passam a mostrar a mensagem{' '}
                <strong>Nenhum colaborador nesta equipe.</strong>
              </li>
            </ul>
            <Image
              src="https://storage.googleapis.com/rj-civitas-public/assets/responsavel_inativo_chamado_v2.png"
              alt="Cabeçalho de chamado arquivado com o responsável marcado com o selo Inativo"
              width={560}
              height={114}
              className="h-auto w-auto rounded-md"
            />
          </>
        ),
      },
      {
        tag: 'Alterado',
        title: 'Aviso ao usuário desativado',
        content: (
          <p>
            Quando um usuário é desativado, a sessão dele é encerrada e a tela
            de login mostra o aviso <strong>Seu acesso foi desativado</strong>.
            Ao tentar entrar de novo, ele recebe a orientação de procurar a
            coordenação.
          </p>
        ),
      },
    ],
  },
  {
    title: '10 de Novembro de 2026',
    subCards: [
      {
        tag: 'Adicionado',
        title: 'Mais opções para visualizar o mapa',
        content: (
          <>
            <p>
              Nos controles do mapa, alterne entre os estilos{' '}
              <strong>Padrão</strong>, <strong>Satélite</strong> e{' '}
              <strong>Escuro</strong>. Também é possível escolher entre o
              agrupamento automático de pontos em clusters ou a exibição dos
              pontos individualmente.
            </p>
            <Image
              src="https://storage.googleapis.com/rj-civitas-public/assets/controle_flutuante_estilo.png"
              alt="Controles para alternar o estilo do mapa e escolher entre pontos ou clusters"
              width={150}
              height={150}
              className="h-auto w-auto rounded-md"
            />
          </>
        ),
      },
      {
        tag: 'Adicionado',
        title: 'Mapas com agrupamento de pontos',
        content: (
          <>
            <p>
              Quando há muitos pontos próximos, os mapas passam a reuni-los em
              círculos com a quantidade de pontos. As cores ajudam a distinguir
              as camadas. Clique em um círculo ou aproxime o mapa para explorar
              os pontos da região.
            </p>
            <Image
              src="https://storage.googleapis.com/rj-civitas-public/assets/mapa-origens.png"
              alt="Mapa de veículos com pontos agrupados e filtro de origens de equipamentos LPR aberto"
              width={933}
              height={900}
              className="h-auto w-full rounded-md"
            />
          </>
        ),
      },
      {
        tag: 'Adicionado',
        title: 'Equipamentos Gabriel e filtro por origem',
        content: (
          <p>
            A camada de LPR inclui equipamentos da Gabriel. No menu de camadas,
            use o filtro de origem para escolher quais empresas aparecem no
            mapa, tanto para LPR quanto para câmeras.
          </p>
        ),
      },
      {
        tag: 'Adicionado',
        title: 'Identificação dos equipamentos no sistema de origem',
        content: (
          <>
            <p>
              Os cartões de pontos LPR agora exibem os códigos dos equipamentos
              agrupados no local, facilitando a localização de cada dispositivo
              diretamente no sistema de origem. Além disso, a empresa ou o
              sistema de origem passa a aparecer em destaque ao lado do título
              nos cartões de câmeras e equipamentos LPR.
            </p>
            <Image
              src="https://storage.googleapis.com/rj-civitas-public/assets/detalhe-equipamentos.png"
              alt="Cartão de equipamento com os códigos no sistema de origem e a origem em destaque ao lado do título"
              width={400}
              height={500}
              className="h-auto w-auto rounded-md"
            />
          </>
        ),
      },
      {
        tag: 'Alterado',
        title: 'Câmeras próximas no mapa',
        content: (
          <>
            <p>
              Câmeras localizadas no mesmo ponto ou muito próximas agora
              aparecem ligeiramente afastadas no mapa, facilitando a
              visualização e a seleção de cada equipamento.
            </p>
            <Image
              src="https://storage.googleapis.com/rj-civitas-public/assets/cameras_offset.png"
              alt="Cartão de equipamento com a origem em destaque ao lado do título"
              width={400}
              height={400}
              className="h-auto w-auto rounded-md"
            />
          </>
        ),
      },
    ],
  },
  {
    title: '20 de Outubro de 2026',
    subCards: [
      {
        tag: 'Adicionado',
        title: 'Dados do veículo na busca por placa',
        content: (
          <>
            <p>
              Na busca por placa, informações básicas da PRF podem aparecer como
              alternativa quando a consulta ao Cortex não traz dados. Nesse
              caso, a tela mostra marca e modelo, cor e ano do modelo, com a
              fonte identificada.
            </p>
          </>
        ),
      },
      {
        tag: 'Adicionado',
        title: 'Informações do veículo nos relatórios',
        content: (
          <>
            <p>
              Os relatórios de viagens e de placas conjuntas em PDF e CSV agora
              incluem as informações disponíveis sobre o veículo: tipo, marca e
              modelo, cor e anos de fabricação e do modelo.
            </p>
          </>
        ),
      },
    ],
  },
  {
    title: '19 de Outubro de 2026',
    subCards: [
      {
        tag: 'Adicionado',
        title: 'Filtro de demandas relevantes para imprensa',
        content: (
          <>
            <p>
              As listas de <strong>Demandas</strong> e{' '}
              <strong>Demandas &gt; Arquivados</strong> passaram a ter o filtro{' '}
              <strong>"Relevante para imprensa?"</strong>. Com ele ligado, a
              consulta mostra só chamados com apelido de imprensa. Desligar ou
              limpar os filtros volta a listar todos.
            </p>
          </>
        ),
      },
    ],
  },
  {
    title: '9 de Outubro de 2026',
    subCards: [
      {
        tag: 'Alterado',
        title: 'Busca textual passa a incluir o Relatório de Demanda',
        content: (
          <>
            <p>
              A busca por texto nos chamados abertos e arquivados agora também
              considera o conteúdo registrado na aba{' '}
              <strong>Relatório de Demanda</strong>. Antes, essa aba ficava fora
              da busca; agora ela é consultada junto com as demais.
            </p>
            <p>
              Com isso, é possível encontrar um chamado pesquisando por qualquer
              informação que esteja no relatório — como uma placa de veículo, um
              endereço, o nome de uma pessoa ou qualquer outro texto registrado
              nessa aba.
            </p>
          </>
        ),
      },
    ],
  },
  {
    title: '1 de Outubro de 2026',
    subCards: [
      {
        tag: 'Adicionado',
        title: 'Novo perfil Analista nas Demandas',
        content: (
          <>
            <p>
              O perfil <strong>Analista</strong> foi adicionado ao módulo de
              Demandas para permitir que a equipe de contrainteligência trabalhe
              com requisições restritas.
            </p>
            <ul>
              <li>
                Analistas podem visualizar e executar chamados classificados
                como <strong>Requisição Restrita</strong>.
              </li>
              <li>
                O perfil mantém as permissões do Administrativo para chamados
                comuns.
              </li>
              <li>
                Usuários com perfil Administrativo continuam sem acesso às
                demandas restritas.
              </li>
              <li>
                O perfil pode ser atribuído a vários usuários pelo cadastro de
                perfis.
              </li>
            </ul>
          </>
        ),
      },
    ],
  },
  {
    title: '30 de Setembro de 2026',
    subCards: [
      {
        tag: 'Corrigido',
        title: 'Filtros de Demandas Arquivadas ao abrir um chamado',
        content: (
          <>
            <p>
              Ao abrir uma demanda em <strong>Demandas &gt; Arquivados</strong>{' '}
              e voltar pela seta, os filtros, a busca e a página aplicados na
              lista eram perdidos. Agora o contexto da consulta é restaurado, e
              um aviso informa quando há filtros ativos de novo.
            </p>
          </>
        ),
      },
    ],
  },
  {
    title: '29 de Setembro de 2026',
    subCards: [
      {
        tag: 'Corrigido',
        title: 'Erros ao sincronizar e enviar e-mails',
        content: (
          <>
            <p>
              Quando a senha do e-mail que recebe os chamados era alterada, o
              sistema passava a falhar ao sincronizar a caixa de entrada e ao
              enviar e-mails. A conexão com essa caixa foi ajustada e não
              depende mais dessa senha. Sincronizar e enviar e-mails volta a
              funcionar mesmo depois da troca.
            </p>
          </>
        ),
      },
      {
        tag: 'Corrigido',
        title: 'E-mails que voltavam para a caixa de entrada',
        content: (
          <>
            <p>
              E-mails que já tinham sido lidos, respondidos ou marcados como
              spam voltavam para a caixa de entrada, em{' '}
              <strong>Aguardando resposta</strong>. Agora eles permanecem no
              lugar em que já estavam.
            </p>
          </>
        ),
      },
    ],
  },
  {
    title: '28 de Setembro de 2026',
    subCards: [
      {
        tag: 'Corrigido',
        title: 'Opção “Manter logado”',
        content: (
          <>
            <p>
              A opção <strong>Manter logado</strong> não estava funcionando. A
              sessão encerrava depois de cerca de 1 hora, mesmo com ela marcada.
              Agora, quem escolhe ficar conectado permanece logado.
            </p>
          </>
        ),
      },
    ],
  },
  {
    title: '25 de Setembro de 2026',
    subCards: [
      {
        tag: 'Adicionado',
        title:
          'Histórico de placas monitoradas com vínculos, filtros e ordenação',
        content: (
          <>
            <p>
              A tela de <code>Histórico de placas monitoradas</code> passou a
              reunir registros legados e vínculos com requisitantes.
            </p>
            <ul>
              <li>
                Novas colunas: <strong>Número de referência</strong>,{' '}
                <strong>Demandante</strong>, <strong>Requisitante</strong>,{' '}
                <strong>Status</strong> (ativo ou inativo) e{' '}
                <strong>Tipo desativação</strong> (validade ou manual).
              </li>
              <li>
                Desativação por validade mostra <strong>Sistema</strong> em{' '}
                <strong>Desativado por</strong>.
              </li>
              <li>
                Filtros por número de referência, demandante, requisitante,
                status e tipo de desativação. O demandante controla as opções do
                requisitante. Com status <strong>Ativo</strong>, o tipo de
                desativação fica desabilitado e não entra na consulta.
              </li>
              <li>
                A tabela pode ser ordenada por número de referência, placa,
                demandante, requisitante, observações, data de criação, criado
                por, data de encerramento e desativado por. A ordenação fica na
                URL, vale entre as páginas e volta para a primeira página ao
                mudar.
              </li>
              <li>
                A lista vazia avisa quando há filtros aplicados. Se o
                carregamento falhar, a tela oferece tentar de novo.
              </li>
              <li>
                Demandante e requisitante abertos por link direto mostram o nome
                mesmo fora da primeira página da lista.
              </li>
            </ul>
          </>
        ),
      },
      {
        tag: 'Alterado',
        title: 'Período, rótulos e ordem padrão do histórico',
        content: (
          <>
            <p>
              O que já existia no histórico foi reorganizado para a nova
              consulta.
            </p>
            <ul>
              <li>
                O título da página passou a ser{' '}
                <code>Histórico de placas monitoradas</code>.
              </li>
              <li>
                <strong>Data de exclusão</strong> passou a se chamar{' '}
                <strong>Data de encerramento</strong>, e{' '}
                <strong>Excluído por</strong> passou a se chamar{' '}
                <strong>Desativado por</strong>.
              </li>
              <li>
                As datas de criação e de desativação foram para{' '}
                <code>Período e mais filtros</code>. Ao escolher o dia em{' '}
                <strong>De</strong>, o calendário fecha e o de{' '}
                <strong>Até</strong> abre. Escolher o dia em{' '}
                <strong>Até</strong> apenas fecha o calendário.
              </li>
              <li>
                <code>Limpar</code> remove os filtros e mantém a ordenação.{' '}
                <code>Limpar</code> dentro de{' '}
                <code>Período e mais filtros</code> remove só as datas.
              </li>
              <li>
                Sem ordenação escolhida, a lista segue a atividade mais recente
                (criação ou encerramento) e, no empate, a placa.
              </li>
            </ul>
          </>
        ),
      },
      {
        tag: 'Corrigido',
        title: 'Busca de placa sem histórico',
        content: (
          <>
            <p>
              Buscar uma placa que nunca esteve no cerco deixava de carregar a
              tela e exibia erro. Agora a consulta retorna que não há dados.
            </p>
          </>
        ),
      },
    ],
  },
  {
    title: '24 de Setembro de 2026',
    subCards: [
      {
        tag: 'Alterado',
        title: 'Novos formatos de anexos nas Demandas',
        content: (
          <>
            <p>
              O recebimento e o envio de documentos nas Demandas foram ampliados
              para acomodar mais tipos de arquivos.
            </p>
            <ul>
              <li>
                Além de <code>PDF</code>, <code>DOC</code>, <code>DOCX</code>,
                agora podem ser anexados documentos
                <code>XLS</code>, <code>XLSX</code>, <code>JPEG</code>,
                <code>JPG</code> e <code>PNG</code>.
              </li>
              <li>
                Arquivos em <code>PDF</code> e imagens permanecem disponíveis
                para visualização direta pelo ícone de olho.
              </li>
              <li>
                Documentos do Word e Excel exibem somente a opção de download
                quando a visualização direta não está disponível.
              </li>
              <li>
                As regras também se aplicam aos anexos recebidos por e-mail,
                durante a conversão em demanda e na área de documentos
                recebidos.
              </li>
            </ul>
          </>
        ),
      },
    ],
  },
  {
    title: '18 de Setembro de 2026',
    subCards: [
      {
        tag: 'Alterado',
        title: 'Filtros, vínculos e ordenação em Placas Monitoradas',
        content: (
          <>
            <p>
              A tela de <code>Placas Monitoradas</code> foi aprimorada para
              facilitar a localização e o acompanhamento dos vínculos ativos com
              requisitantes.
            </p>
            <ul>
              <li>
                O filtro de <strong>Demandante</strong> passou a controlar as
                opções disponíveis no filtro de <strong>Requisitante</strong>.
              </li>
              <li>
                Foram adicionados filtros por{' '}
                <strong>Número de referência</strong> e por data de validade,
                com a opção <code>Vence até</code>.
              </li>
              <li>
                A coluna de requisitantes passou a exibir o número de referência
                e a validade de cada vínculo ativo.
              </li>
              <li>
                O botão <code>+N</code> agora abre a lista completa de vínculos
                ativos com seus detalhes, sem exigir a abertura da edição.
              </li>
              <li>
                A tabela pode ser ordenada pelo vencimento mais próximo,
                preservando a ordenação na URL e entre as páginas.
              </li>
              <li>
                Vínculos vencidos ou próximos do vencimento recebem destaque
                visual para facilitar a priorização.
              </li>
            </ul>
          </>
        ),
      },
    ],
  },
  {
    title: '9 de Setembro de 2026',
    subCards: [
      {
        tag: 'Alterado',
        title: 'Filtros e resultados aprimorados em Demandas Arquivadas',
        content: (
          <>
            <p>
              A consulta de demandas arquivadas foi aprimorada para facilitar a
              localização e a leitura das informações relacionadas a cada
              demanda.
            </p>
            <ul>
              <li>
                Foi incluído o filtro por <code>Participante</code>, permitindo
                localizar demandas pelas pessoas que participaram do
                atendimento.
              </li>
              <li>
                A coluna de equipes agora apresenta todas as equipes vinculadas
                à demanda e permite consultar os participantes de cada equipe.
              </li>
              <li>
                A exportação em <code>CSV</code> passou a incluir todas as
                equipes relacionadas à demanda.
              </li>
              <li>
                O painel de filtros foi reorganizado para melhorar a leitura e o
                uso das opções selecionadas.
              </li>
            </ul>
          </>
        ),
      },
    ],
  },
  {
    title: '2 de Setembro de 2026',
    subCards: [
      {
        tag: 'Adicionado',
        title: 'Cadastro de demandantes e requisitantes',
        content: (
          <>
            <p>
              A tela de operações foi substituída pelo cadastro de{' '}
              <code>Demandantes</code> e <code>Requisitantes</code>. O
              monitoramento de placas passa a se organizar nessa cadeia, em vez
              de se ligar diretamente a uma operação.
            </p>
            <ul>
              <li>
                <strong>Demandante</strong> é o órgão solicitante (tipo e nome),
                com busca e cadastro pelo combobox.
              </li>
              <li>
                <strong>Requisitante</strong> é a pessoa de contato daquele
                órgão: telefones, e-mails, um contato principal e indicação de
                ponto focal.
              </li>
              <li>
                As tabelas permitem filtrar e ordenar. O contador de placas do
                requisitante abre a edição da placa correspondente.
              </li>
            </ul>
          </>
        ),
      },
      {
        tag: 'Alterado',
        title: 'Cadastro de placas monitoradas reestruturado',
        content: (
          <>
            <p>
              O cadastro da placa foi separado dos vínculos com requisitantes e
              dos dados do veículo. Cada vínculo concentra validade, canais de
              notificação e equipamentos de LPR.
            </p>
            <ul>
              <li>
                A placa guarda identificação e dados do veículo (tipo, marca,
                modelo, ano e cor).
              </li>
              <li>
                Cada vínculo com requisitante tem número de referência, datas,
                status ativo, canais de notificação e pontos de LPR — ou a opção
                de monitorar todos os equipamentos do cerco.
              </li>
              <li>
                O status da placa passa a refletir os vínculos ativos. Em vez de
                excluir a placa, os vínculos são desativados.
              </li>
              <li>
                Se a placa já existir, o fluxo de adicionar abre a edição. É
                possível cadastrar um requisitante novo durante o vínculo, sem
                perder o formulário da placa.
              </li>
            </ul>
          </>
        ),
      },
      {
        tag: 'Adicionado',
        title: 'Seleção de equipamentos de LPR no vínculo',
        content: (
          <>
            <p>
              No vínculo com o requisitante, os pontos monitorados podem ser
              escolhidos no mapa: todos os equipamentos do cerco ou uma seleção
              específica, inclusive por área (polígono).
            </p>
            <ul>
              <li>
                O seletor <code>Monitorar todos</code> cobre o cerco inteiro; ao
                desligar, o mapa abre para marcar os pontos.
              </li>
              <li>
                As abas <code>Todos</code> e <code>Selecionados</code> separam a
                lista completa da seleção atual. Cancelar a escolha restaura o
                estado anterior.
              </li>
            </ul>
          </>
        ),
      },
    ],
  },
  {
    title: '26 de Agosto de 2026',
    subCards: [
      {
        tag: 'Alterado',
        title: 'Métrica de chamados no fechamento por equipe',
        content: (
          <>
            <p>
              A métrica da Visão Operacional passou a considerar os chamados
              registrados no fechamento de turno de cada equipe, pela data do
              turno.
            </p>
            <ul>
              <li>
                O volume representa chamados atribuídos ou mantidos sob a
                responsabilidade da equipe durante o turno.
              </li>
              <li>
                A visualização não inclui as equipes Administrativo e
                Coordenadores.
              </li>
            </ul>
          </>
        ),
      },
      {
        tag: 'Alterado',
        title: 'Padronização das cores das métricas',
        content: (
          <>
            <p>
              As cores do Dashboard Tático foram ajustadas para facilitar a
              leitura e manter o mesmo significado visual entre os gráficos.
            </p>
            <ul>
              <li>
                Resultados acima da média passam a ser exibidos em azul, e os
                abaixo da média, em vermelho.
              </li>
              <li>
                Chamados criados e o tempo a partir do cadastro usam azul;
                chamados encerrados e o tempo a partir do e-mail usam roxo.
              </li>
              <li>O status Pendente passa a usar um tom âmbar suave.</li>
            </ul>
          </>
        ),
      },
    ],
  },
  {
    title: '25 de Agosto de 2026',
    subCards: [
      {
        tag: 'Alterado',
        title: 'Papel Operador passa a se chamar Agente',
        content: (
          <>
            <p>
              O papel de usuário <strong>Operador</strong> nas Demandas foi
              renomeado para <strong>Agente</strong>, alinhando a nomenclatura
              em telas, permissões, equipes e histórico.
            </p>
            <ul>
              <li>
                Perfis, equipes, workflow e permissões de telas passam a exibir
                e gravar o papel como Agente.
              </li>
              <li>
                Badges no parecer interno e no histórico da demanda reconhecem o
                novo nome.
              </li>
            </ul>
          </>
        ),
      },
    ],
  },
  {
    title: '14 de Agosto de 2026',
    subCards: [
      {
        tag: 'Adicionado',
        title: 'Reenvio de links da resposta de demandas',
        content: (
          <>
            <p>
              O e-mail de resposta enviado ao solicitante pode ser reenviado com
              links atualizados. Assim, caso os links anteriores estejam
              expirados, o solicitante recebe novos acessos válidos sem que seja
              necessário reabrir o chamado.
            </p>
            <ul>
              <li>
                A ação <strong>Reenviar Links</strong> foi adicionada aos
                detalhes da demanda quando o chamado permite reabertura.
              </li>
              <li>
                O conteúdo da resposta é mantido; apenas os links dos anexos são
                renovados antes do envio.
              </li>
              <li>
                Antes de reenviar, o sistema exibe os destinatários que
                receberão novamente o e-mail.
              </li>
              <li>
                O reenvio fica disponível por até 180 dias após a abertura da
                demanda.
              </li>
            </ul>
          </>
        ),
      },
    ],
  },
  {
    title: '29 de Julho de 2026',
    subCards: [
      {
        tag: 'Alterado',
        title: 'Aprimoramento do alerta de suspeita de clonagem',
        content: (
          <>
            <p>
              Os critérios para geração de alertas de suspeita de clonagem foram
              ajustados para aumentar a precisão da análise e reduzir possíveis
              falsos positivos.
            </p>
            <ul>
              <li>
                Adicionado: a distância entre duas detecções consecutivas deve
                ser maior ou igual a 1 km.
              </li>
              <li>
                Mantido: a velocidade média estimada entre as detecções deve ser
                maior ou igual a 110 km/h.
              </li>
            </ul>
          </>
        ),
      },
      {
        tag: 'Alterado',
        title: 'Ajustes no Relatório de Pontos de Detecção',
        content: (
          <>
            <p>
              O relatório de busca por placa recebeu uma nova organização na
              capa, com textos mais claros para apoiar a interpretação dos
              resultados.
            </p>
            <ul>
              <li>
                A capa passou a apresentar a estrutura do relatório, a
                metodologia de geração, os conceitos utilizados na análise e as
                limitações dos dados.
              </li>
              <li>
                Os indicadores analíticos foram reorganizados em uma lista
                explicativa, facilitando a compreensão de cada KPI exibido no
                resumo.
              </li>
              <li>
                A seção <code>Resultados</code> foi adicionada antes da tabela
                de resumo, separando melhor o conteúdo explicativo dos dados
                consultados.
              </li>
              <li>
                Quando a placa não possuir detecções no período consultado, o
                relatório passa a exibir uma mensagem destacada antes da tabela
                de resumo.
              </li>
            </ul>
          </>
        ),
      },
    ],
  },
  {
    title: '08 de Junho de 2026',
    subCards: [
      {
        tag: 'Alterado',
        title: 'Flexibilização da busca de ocorrências do Disque Denúncia',
        content: (
          <>
            <p>
              A busca de ocorrências do <code>Disque Denúncia</code> foi
              ajustada para ficar mais flexível e facilitar a localização dos
              registros.
            </p>
            <ul>
              <li>A pesquisa agora desconsidera acentuação.</li>
              <li>
                A pesquisa também desconsidera diferenças entre letras
                maiúsculas e minúsculas.
              </li>
            </ul>
          </>
        ),
      },
      {
        tag: 'Alterado',
        title:
          'Relatório de Pontos de Detecção com viagens mais recentes primeiro',
        content: (
          <>
            <p>
              O relatório de busca por placa foi ajustado para exibir primeiro
              as viagens mais recentes, facilitando a leitura dos registros mais
              atuais.
            </p>
            <ul>
              <li>
                A numeração das viagens no PDF agora acompanha essa ordenação,
                sendo apresentada em ordem decrescente.
              </li>
              <li>
                O texto explicativo da capa foi atualizado para esclarecer a
                nova lógica de ordenação e numeração.
              </li>
              <li>
                A nomenclatura <code>Cerco Digital</code> foi substituída por{' '}
                <code>Cerco Eletrônico</code> nos relatórios afetados.
              </li>
            </ul>
          </>
        ),
      },
    ],
  },
  {
    title: '21 de Maio de 2026',
    subCards: [
      {
        tag: 'Alterado',
        title: 'Adição dos Parâmetros de Busca nos relatórios CSV de veículos',
        content: (
          <>
            <p>
              Os relatórios em formato <code>CSV</code> das buscas de veículos
              foram ajustados para incluir todos os parâmetros da busca na
              primeira linha, antes da tabela, facilitando a identificação do
              conteúdo exportado.
            </p>
            <ul>
              <li>
                Informando o nome do relatório, a data de geração e o período da
                busca. E quaisquer outros parâmetros a mais dependendo do tipo
                de relatório a ser gerado.
              </li>
              <li>
                Quando filtros dinâmicos são aplicados nas buscas por radar, os
                metadados exibem apenas os filtros efetivamente selecionados
                para a exportação.
              </li>
            </ul>
          </>
        ),
      },
    ],
  },
  {
    title: '18 de Maio de 2026',
    subCards: [
      {
        tag: 'Alterado',
        title:
          'Inserção de Indicadores de Passagem no Relatório de Pontos de Detecção',
        content: (
          <>
            <p>
              O relatório de busca por placa agora inclui indicadores de
              circulação para oferecer mais contexto aos agentes.
            </p>
            <ul>
              <li>
                Foram adicionados os indicadores de Local com maior número de
                passagens, Bairros com mais detecções, Bairro com mais viagens
                distintas e Turno com mais detecções.
              </li>
              <li>
                O indicador de detecções por turno utiliza os períodos
                <code>Madrugada (00h-06h)</code>, <code>Manhã (06h-12h)</code>,
                <code>Tarde (12h-18h)</code> e <code>Noite (18h-00h)</code>.
              </li>
            </ul>
          </>
        ),
      },
    ],
  },
  {
    title: '28 de Abril de 2026',
    subCards: [
      {
        tag: 'Adicionado',
        title: 'Integração de LPR da Sentry',
        content: (
          <>
            <p>
              Foi realizada a integração das leituras de placa (LPR) da{' '}
              <strong>SENTRY</strong> nos relatórios de ponto de detecção e de
              busca por radar.
            </p>
            <ul>
              <li>
                A camada do mapa foi renomeada de <code>radar</code> para{' '}
                <code>LPR</code>.
              </li>
              <li>
                Foram incluídos ícones de câmeras <code>LPR</code> da{' '}
                <code>SENTRY</code> na camada <code>LPR</code>, com cores
                diferentes para distinguir equipamentos da <code>SENTRY</code> e
                da <code>CET-RIO</code>.
              </li>
              <li>
                Na camada <code>LPR</code>, agora é plotado um grupo de
                equipamentos que olham para a mesma <code>pista</code>,{' '}
                <code>sentido</code> e <code>direção</code>, chamado de{' '}
                <code>ponto de coleta</code>.
              </li>
              <li>
                O identificador da câmera <code>LPR</code> foi alterado de{' '}
                <code>CODCET</code> para <code>Código do Equipamento</code>.
              </li>
            </ul>

            <Image
              src="https://storage.googleapis.com/rj-civitas-public/assets/map-layers-radars-sentry-lpr-distinct-colors.png"
              alt="Exemplo de cartão de câmera CIVITAS (DC3) com campo de sistema"
              width={400}
              height={300}
              className="mb-4"
            />
          </>
        ),
      },
      {
        tag: 'Alterado',
        title: 'Camada de câmeras CIVITAS (DC3) com cores diferentes',
        content: (
          <>
            <p>
              A camada de câmeras foi alterada para usar cores diferentes para
              distinguir equipamentos da <code>CIVITAS (DC3)</code> e da{' '}
              <code>TIXXI</code>.
            </p>
            <Image
              src="https://storage.googleapis.com/rj-civitas-public/assets/map-layers-cameras-distinct-colors.png"
              alt="Exemplo de camada de câmeras com cores diferentes"
              width={400}
              height={300}
              className="mb-4"
            />
          </>
        ),
      },
    ],
  },
  {
    title: '11 de Fevereiro de 2026',
    subCards: [
      {
        tag: 'Adicionado',
        title: 'Integração de câmeras CIVITAS (DC3)',
        content: (
          <>
            <p>
              A camada de câmeras do mapa foi expandida para incluir
              equipamentos do sistema <strong>DC3</strong>, além das câmeras já
              existentes do TIXXI.
            </p>
            <p>
              Para facilitar a identificação, foi adicionada uma nova informação
              de <strong>Sistema</strong> no cartão de detalhes da câmera
              (acessível ao clicar com o botão direito ou selecionar a câmera),
              permitindo distinguir a origem de cada equipamento.
            </p>
            <Image
              src="https://storage.googleapis.com/rj-civitas-public/assets/card-camera-civitas-dc3-campo-sistema.png"
              alt="Exemplo de cartão de câmera CIVITAS (DC3) com campo de sistema"
              width={400}
              height={300}
              className="mb-4"
            />
          </>
        ),
      },
    ],
  },
  {
    title: '15 de Setembro de 2025',
    subCards: [
      {
        tag: 'Adicionado',
        title: 'Busca por coordenadas no mapa',
        content: (
          <>
            <p>
              Agora é possível pesquisar locais digitando coordenadas
              diretamente na caixa de busca do mapa. Esta funcionalidade oferece
              maior precisão para localizar pontos específicos na cidade.
            </p>
            <Image
              src="/changelog/september_15_2025/changelog_lat_lon.png"
              alt="Exemplo de busca por coordenadas mostrando sugestões de endereços com coordenadas"
              width={400}
              height={300}
              className="mb-4"
            />
            <p>A busca por coordenadas aceita diferentes formatos:</p>
            <ul>
              <li>
                <code>lat,lon</code> (separadas por vírgula)
              </li>
              <li>
                <code>lat lon</code> (separadas por espaço)
              </li>
              <li>
                <code>lat; lon</code> (separadas por ponto e vírgula)
              </li>
            </ul>
            <p>
              Além disso, as sugestões de endereço agora também exibem as
              coordenadas correspondentes de cada local, facilitando a
              identificação precisa dos pontos de interesse.
            </p>
          </>
        ),
      },
      {
        tag: 'Alterado',
        title: 'Melhorias na interação com câmeras e radares',
        content: (
          <>
            <p>
              A experiência de interação com câmeras e radares no mapa foi
              completamente reformulada para oferecer maior usabilidade e
              organização:
            </p>
            <div className="flex gap-2">
              <MapPinned className="mb-4 mt-6 size-6" />
              <h4>Zoom Inteligente</h4>
            </div>
            <p>
              Ao clicar em uma câmera ou radar, o mapa automaticamente aplica
              zoom no local selecionado, proporcionando uma visualização mais
              detalhada da área.
            </p>
            <div className="flex gap-2">
              <LayoutDashboard className="mb-4 mt-6 size-6" />
              <h4>Interface Reorganizada</h4>
            </div>
            <ul>
              <li>
                <strong>Popups melhorados:</strong> As informações de câmeras e
                radares são exibidas em cartões mais organizados e com layout
                mais limpo
              </li>
              <li>
                <strong>Posicionamento fixo:</strong> Os cartões de informação
                ficam sempre nos mesmos locais da tela - câmeras no canto
                superior esquerdo e radares no superior direito
              </li>
              <li>
                <strong>Seleção exclusiva:</strong> Selecionar uma câmera
                automaticamente desmarca radares selecionados e vice-versa,
                evitando conflitos na visualização
              </li>
              <li>
                <strong>Botão voltar:</strong> Após aplicar zoom, é possível
                retornar facilmente para a visualização anterior
              </li>
            </ul>
          </>
        ),
      },
      {
        tag: 'Alterado',
        title: 'Busca por radar aprimorada',
        content: (
          <>
            <p>
              A funcionalidade de busca por radar recebeu melhorias
              significativas para tornar a experiência mais intuitiva e
              eficiente:
            </p>
            <Image
              src="/changelog/september_15_2025/radar_search.gif"
              alt="Demonstração da nova interface de busca por radar com seleção de período em português"
              width={800}
              height={600}
              className="mb-4"
            />
            <ul>
              <li>
                <strong>Seleção de período simplificada:</strong> Agora é
                possível escolher data e hora de início e fim da busca
                diretamente, sem a necessidade de cálculos manuais
              </li>
              <li>
                <strong>Validação automática:</strong> O sistema garante que o
                período de busca não exceda 5 horas, evitando consultas
                demoradas
              </li>
              <li>
                <strong>Ajuste automático de horário:</strong> Quando você
                altera a data inicial, o horário final se ajusta automaticamente
                para +5 horas, mantendo sempre um período válido
              </li>
              <li>
                <strong>Interface em português:</strong> Todos os calendários e
                seletores de data estão agora em português brasileiro
              </li>
            </ul>
          </>
        ),
      },
      {
        tag: 'Alterado',
        title: 'Melhorias nas camadas do mapa e experiência geral',
        content: (
          <>
            <p>
              Diversas melhorias foram implementadas para tornar a aplicação
              mais intuitiva e performática:
            </p>
            <div className="flex gap-2">
              <MapPinned className="mb-4 mt-6 size-6" />
              <h4>Camadas do Mapa</h4>
            </div>
            <ul>
              <li>
                <strong>Câmeras visíveis por padrão:</strong> As câmeras agora
                aparecem automaticamente quando você abre o mapa, eliminando a
                necessidade de ativação manual
              </li>
              <li>
                <strong>Interface reorganizada:</strong> Layout das camadas do
                mapa mais intuitivo e fácil de usar
              </li>
            </ul>
            <div className="flex gap-2">
              <LayoutDashboard className="mb-4 mt-6 size-6" />
              <h4>Experiência do Usuário</h4>
            </div>
            <ul>
              <li>
                <strong>Streaming simplificado:</strong> O botão "Abrir
                Streaming" das câmeras agora abre em nova aba, mantendo o
                contexto da aplicação principal
              </li>
              <li>
                <strong>Coordenadas visíveis:</strong> Latitude e longitude são
                exibidas nos detalhes das câmeras para referência precisa
              </li>
              <li>
                <strong>Performance otimizada:</strong> Aplicação mais rápida e
                responsiva com melhorias na arquitetura do código
              </li>
              <li>
                <strong>Localização completa:</strong> Todos os seletores de
                data e calendários em português brasileiro
              </li>
              <li>
                <strong>Layout redesenhado:</strong> Popups com layout vertical
                mais limpo para informações de câmeras e radares
              </li>
            </ul>
          </>
        ),
      },
    ],
  },
  {
    title: '04 de Setembro de 2024',
    subCards: [
      {
        tag: 'Adicionado',
        title: 'Alerta de suspeita de placa clonada no relatório',
        content: (
          <>
            <Image
              src="https://storage.googleapis.com/rj-civitas-public/assets/alerta-suspeita-placa-clonada.png"
              alt=""
              width={745}
              height={735}
              className="mb-10"
            />
            <p>
              O alerta de suspeita de placa clonada, já presente no app, foi
              introduzido também no relatório de busca por placa.
            </p>
            <p>
              O alerta é acionado quando o intervalo de tempo e a distância
              entre dois pontos de detecção são incompatíveis, sugerindo que
              dois veículos com a mesma placa possam estar circulando
              simultaneamente.
            </p>
            <p>
              A lógica de detecção considera como anômalo qualquer deslocamento
              que exigiria uma velocidade média superior a 110 km/h entre dois
              pontos consecutivos, considerando a distância em linha reta.
            </p>
          </>
        ),
      },
    ],
  },
  {
    title: '03 de Setembro de 2024',
    subCards: [
      {
        tag: 'Adicionado',
        title: 'Novo módulo Ocorrências',
        content: (
          <>
            <p>
              O módulo Ocorrências visa integrar dados do{' '}
              <span className="code">Disque Denúncia</span> e do{' '}
              <span className="code">1746</span>, proporcionando uma visão ampla
              e detalhada das denúncias registradas na cidade. A seguir,
              detalhamos suas principais funcionalidades:
            </p>
            <div className="flex gap-2">
              <Clock className="mb-4 mt-6 size-6" />
              <h4>Histórico de Denúncias em Linha do Tempo</h4>
            </div>
            <p>
              A nova funcionalidade permite a visualização das ocorrências em um
              formato cronológico, organizado em uma linha do tempo. O objetivo
              é facilitar o acompanhamento do histórico das denúncias
              registradas. Para melhor navegação e análise, o módulo oferece
              paginação e os seguintes filtros:
            </p>
            <ul>
              <li>
                <code>Data</code>: permite a seleção de um período específico de
                ocorrências;
              </li>
              <li>
                <code>Palavras-chave</code>: possibilita a busca por termos
                relevantes contidos nas denúncias;
              </li>
              <li>
                <code>Categoria</code>: filtra as ocorrências de acordo com a
                sua classificação (denúncia ou serviço);
              </li>
              <li>
                <code>Fonte</code>: permite a escolha entre as bases de dados
                "Disque Denúncia" e "1746".
              </li>
            </ul>

            <div className="flex gap-2">
              <MapPinned className="mb-4 mt-6 size-6" />
              <h4>Mapa Interativo</h4>
            </div>
            <p>
              O módulo também apresenta uma visualização por meio de um mapa
              interativo, onde as ocorrências são georreferenciadas e
              representadas por ícones. Ao interagir com o mapa, passando o
              mouse sobre os ícones, é possível visualizar os detalhes de cada
              denúncia. Adicionalmente, o usuário pode alternar entre dois modos
              de exibição:
            </p>
            <ul>
              <li>
                <code>Visualização por ícones</code>: cada ocorrência é
                representada por um marcador individual no mapa;
              </li>
              <li>
                <code>Mapa de calor</code>: as ocorrências são exibidas de
                acordo com a densidade geográfica, destacando áreas com maior
                concentração de denúncias.
              </li>
            </ul>

            <div className="flex gap-2">
              <LayoutDashboard className="mb-4 mt-6 size-6" />
              <h4>Dashboard de Visualizações Gráficas</h4>
            </div>
            <p>
              Para complementar a análise dos dados filtrados, o módulo
              Ocorrências oferece um dashboard com três tipos de gráficos,
              conforme detalhado a seguir:
            </p>
            <ol>
              <li>
                <code>
                  Número Total de Ocorrências ao Longo do Tempo por Fonte
                </code>
                : gráfico de linha que demonstra a variação do número de
                ocorrências, categorizadas por sua fonte de origem, ao longo de
                um período selecionado.
              </li>
              <li>
                <code>Top 5 Subtipos de Ocorrências</code>: gráfico de barras
                que exibe os cinco subtipos de ocorrências mais frequentes.
              </li>
              <li>
                <code>Distribuição das Fontes de Ocorrências</code>: gráfico de
                pizza que apresenta a proporção das denúncias originadas das
                diferentes fontes integradas.
              </li>
            </ol>
          </>
        ),
      },
    ],
  },
  {
    title: '22 de Agosto de 2024',
    subCards: [
      {
        tag: 'Adicionado',
        title: 'Nova camada "Fogo Cruzado" no mapa interativo',
        content: (
          <>
            <p>
              Agora, o mapa interativo conta com a camada "Fogo Cruzado",
              trazendo informações detalhadas sobre tiroteios e disparos de arma
              de fogo na cidade do Rio de Janeiro. Essa camada utiliza dados
              fornecidos pelo Instituto Fogo Cruzado, que monitora a violência
              armada em áreas urbanas.
            </p>
            <p>
              Os dados são coletados em tempo real através de um aplicativo, e
              alimentam o primeiro banco de dados abertos sobre violência armada
              na América Latina. Com esta nova camada, os usuários têm acesso a
              informações relevantes e atualizadas sobre incidentes de violência
              armada no Rio de Janeiro.
            </p>
          </>
        ),
      },
      {
        tag: 'Adicionado',
        title: 'Botão para tornar a senha visível durante o login',
        content: (
          <>
            <p>
              Para melhorar a experiência de login foi adicionado um botão para
              visualizar a senha digitada, facilitando a conferência da senha
              antes de se confirmar as credenciais.
            </p>
            <p className="z-50">
              Essa funcionalidade ajuda a evitar erros de digitação e
              proporciona maior confiança ao fazer login no sistema.
            </p>
            <div className="-mt-4">
              <Image
                src={
                  'https://storage.googleapis.com/rj-civitas-public/assets/login-password-eye-button-edit.gif'
                }
                className="z-10"
                alt=""
                width={968}
                height={544}
              />
            </div>
          </>
        ),
      },
      {
        tag: 'Adicionado',
        title: 'Indicadores de estado sobre as camadas do mapa',
        content: (
          <>
            <p>
              Para garantir uma experiência de usuário mais clara e informativa
              ao interagir com as camadas do mapa, foram criados 3 estados para
              os seus interruptores:
            </p>
            <ul className="list-decoration">
              <li>
                <span className="font-bold text-muted-foreground">
                  Em processamento:
                </span>{' '}
                Indica que os dados da camada estão sendo processados e ainda
                não estão prontos para uso.
              </li>
              <li>
                <span className="font-bold text-emerald-500">Ativo:</span>{' '}
                Indica que os dados da camada foram processados com sucesso e
                estão prontos para uso.
              </li>
              <li>
                <span className="font-bold text-destructive">
                  Indisponível:
                </span>{' '}
                Indica que houve um erro durante o processamento dos dados da
                camada e, em caso de persistência do erro, um administrador do
                sistema deve ser contatado para tratar o erro.
              </li>
            </ul>
            <div className="my-8">
              <Image
                src="https://storage.googleapis.com/rj-civitas-public/assets/map-layers-loading-spinner-and-fail-alert-edit.gif"
                alt=""
                width={1280}
                height={720}
              />
            </div>
          </>
        ),
      },
    ],
  },
  {
    title: '19 de Agosto de 2024',
    subCards: [
      {
        tag: 'Corrigido',
        title: 'Erro na consulta de placas para data específica',
        content: (
          <p>
            Foi corrigido um erro na funcionalidade de consulta de placas de
            veículos, que ocorria ao pesquisar em intervalos de datas que
            incluíam o dia 20/06/2024. Agora, as buscas nessas datas são
            processadas corretamente, sem gerar falhas.
          </p>
        ),
      },
    ],
  },
  {
    title: '13 de Agosto de 2024',
    subCards: [
      {
        tag: 'Alterado',
        title: 'Campo de busca por endereço agora abrange câmeras e radares',
        content: (
          <>
            <p>
              O campo de busca por endereço no mapa foi aprimorado e agora
              permite a pesquisa por câmeras do COR e radares utilizando seus
              respectivos códigos.
            </p>
            <p>
              A identificação do tipo de busca será feita da seguinte maneira:
            </p>
            <ol>
              <li className="ml-4 list-inside list-decimal font-medium">
                Busca por endereço:
              </li>
              <ul>
                <li className="ml-8">
                  Para localizar um endereço, inicie a digitação no campo de
                  busca e selecione uma das <code>sugestões de endereços</code>{' '}
                  que aparecerão abaixo.
                </li>
              </ul>
              <li className="ml-4 list-inside list-decimal font-medium">
                Busca por câmera do COR:
              </li>
              <ul>
                <li className="ml-8">
                  Para encontrar uma câmera do COR, digite os 6 dígitos
                  correspondentes ao código da câmera e pressione{' '}
                  <code>ENTER</code>.
                </li>
              </ul>
              <li className="ml-4 list-inside list-decimal font-medium">
                Busca por radar:
              </li>
              <ul>
                <li className="ml-8">
                  Para localizar um radar, insira o{' '}
                  <code>Número da Câmera</code> ou o <code>Código CET-Rio</code>{' '}
                  correspondente e pressione <code>ENTER</code>. Ambos os
                  códigos devem ter mais de 6 dígitos, o que permite distinguir
                  os radares das câmeras.
                </li>
              </ul>
            </ol>
            <p>
              Se uma câmera ou radar não forem encontrados, uma notificação de
              aviso será exibida, informando a falha na busca.
            </p>
          </>
        ),
      },
      {
        tag: 'Adicionado',
        title: 'Velocidade do veículo na busca por placa',
        content: (
          <>
            <p>
              A informação da velocidade do veículo no ponto de detecção passa a
              ser incluída no resultado de buscas por placa, tanto no resultado
              direto da busca quanto no relatório em PDF."
            </p>
            <div className="flex flex-col items-center gap-3">
              <div>
                <Image
                  src="https://storage.googleapis.com/rj-civitas-public/assets/velocidade_display_trip_list.png"
                  alt=""
                  width={361}
                  height={251}
                />
                <span className="text-sm leading-4 text-muted-foreground"></span>
              </div>
              <div>
                <Image
                  src="https://storage.googleapis.com/rj-civitas-public/assets/velocidade_relatorio.png"
                  alt=""
                  width={790}
                  height={256}
                />
              </div>
            </div>
          </>
        ),
      },
    ],
  },
  {
    title: '8 de Agosto de 2024',
    subCards: [
      {
        tag: 'Alterado',
        title: 'Alertas de placas monitoradas no Discord',
        content: (
          <>
            {/* <Image
              src="https://storage.googleapis.com/rj-civitas-public/assets/Captura%20de%20tela%202024-08-08%20201549.png"
              alt="Exemplo da nova notificação contendo a informação de atraso"
            /> */}
            <span className="">Contexto:</span>
            <p>
              Recentemente, identificamos que alguns alertas têm sido publicados
              com atrasos significativos, chegando a múltiplas horas após a
              detecção inicial. Embora a maioria dos alertas chegue em tempo
              hábil, atrasos maiores podem causar confusão na avaliação da
              situação e no planejamento de respostas.
            </p>

            <span>Alterações implementadas:</span>
            <ol>
              <li className="ml-4 list-inside list-decimal">
                Inclusão da Informação de Atraso nos Alertas:
              </li>
              <ul>
                <li className="ml-8">
                  Agora, todas as mensagens de detecção incluirão uma informação
                  de atraso, indicando o tempo decorrido entre a detecção do
                  veículo e a publicação do alerta. Essa melhoria permite que os
                  agentes avaliem a urgência de cada mensagem com maior
                  precisão.
                </li>
              </ul>

              <li className="ml-4 list-inside list-decimal">
                Redirecionamento de Alertas com Atraso Superior a 1 Hora:
              </li>
              <ul>
                <li className="ml-8">
                  Mensagens com atraso superior a 1 hora não serão mais
                  publicadas nos canais principais de operação. Em vez disso,
                  essas mensagens serão direcionadas para um canal específico
                  chamado #debug, garantindo o registro sem interferir nas
                  operações em tempo real.
                </li>
              </ul>
            </ol>
          </>
        ),
      },
    ],
  },
  {
    title: '5 de Agosto de 2024',
    subCards: [
      {
        title: 'Histórico de Atualizações',
        tag: 'Adicionado',
        content: (
          <>
            <p>
              A partir de agora, todas as novas atualizações do sistema serão
              documentadas aqui, no <code>Histórico de Atualizações</code>.
            </p>
            <p>
              As atualizações serão organizadas por{' '}
              <code>data de publicação</code> e consistirão de uma{' '}
              <code>etiqueta</code>, um <code>título</code> e uma{' '}
              <code>descrição</code> .
            </p>
            <p>Tipos de etiqueta:</p>
            <ul className="space-y-1">
              <li>
                <Tag tag="Adicionado" />: Para novas funcionalidades.
              </li>
              <li>
                <Tag tag="Alterado" />: Para mudanças em funcionalidades já
                existentes.
              </li>
              <li>
                <Tag tag="Removido" />: Para funcionalidades removidas.
              </li>
              <li>
                <Tag tag="Corrigido" />: Para erros corrigidos.
              </li>
            </ul>
          </>
        ),
      },
    ],
  },
  {
    title: '2 de Agosto de 2024',
    subCards: [
      {
        title: 'Relatório de busca por radar',
        tag: 'Adicionado',
        content: (
          <>
            <p>
              No módulo <code>Mapas</code>, após uma consulta por radar, o botão
              que anteriormente fazia o download de um arquivo CSV com as
              detecções do radar agora gera um relatório em PDF sobre a
              consulta.
            </p>

            <span>O relatório inclui:</span>
            <ul>
              <li>
                Uma tabela de detecções, que agora também exibe a{' '}
                <code>velocidade do carro</code> no momento da detecção.
              </li>
              <li>
                Um cabeçalho com <code>título</code> e <code>ID</code>.
              </li>
              <li>
                Uma seção inicial contendo informações gerais da consulta e do
                radar, como <code>código</code>, <code>localização</code>,{' '}
                <code>sentido</code>, <code>período analisado</code>,{' '}
                <code>total de detecções</code>, etc.
              </li>
            </ul>

            <p>
              Caso a consulta resulte em zero detecções, o relatório ainda será
              gerado. Neste caso, em vez de uma tabela de detecções, o relatório
              conterá uma declaração informando que nenhum veículo foi detectado
              no período e radar selecionados.
            </p>
          </>
        ),
      },
      {
        title: 'Limite de intervalo de busca por radar',
        tag: 'Alterado',
        content: (
          <p>
            O intervalo de busca por radar foi ampliado. Anteriormente, era
            limitado a <code>20 minutos</code> (10 minutos para trás e 10
            minutos para frente da data selecionada). Agora, o limite foi
            aumentado para <code>2 horas</code> (1 hora para trás e 1 hora para
            frente da data selecionada).
          </p>
        ),
      },
    ],
  },
]
