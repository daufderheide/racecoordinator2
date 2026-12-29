# Configuração do Dia de Corrida

A tela **Configuração do Dia de Corrida** é o ponto de partida de todas as provas no Race Coordinator 2. Nela você monta o grid de pilotos, escolhe corridas individuais ou eventos multi-etapas e temporadas, carrega ou recupera corridas salvas, gerencia atualizações ou conexão com o servidor e inicia provas oficiais ou demo.

## Visão Geral {: #overview }

A tela é organizada em três regiões:

- **Painel de Pilotos (Esquerda)**: Dividido em **Pilotos Disponíveis** (todos os pilotos disponíveis para correr) e **Pilotos na Corrida** (os participantes ativos e sua ordem de largada).
- **Configuração e Controles (Direita)**: Cartões de Início Rápido para corridas recentes, seletores de corrida e temporada, resumos de configuração em tempo real e botões de largada.
- **Barra de Menus Superior**: Sete menus (**Arquivo**, **Editar**, **Exibir**, **Preparação da corrida**, **Pilotos e carros**, **Configurações** e **Ajuda**) mais o ícone **Início** dão acesso rápido às corridas salvas, configurações do cliente e todos os editores.

## Pilotos Disponíveis {: #available-drivers }

- **Adicionar Pilotos**: Arraste um piloto ou equipe para **Pilotos na Corrida**, ou dê duplo clique para adicioná-lo ao fim da lista.
- **Busca e Atalhos de Teclado**: Filtre em tempo real por nome ou apelido. Use **Cima/Baixo** para navegar, **Enter** para adicionar o destacado, **Shift+Enter** (ou **Ctrl+Enter**) para adicionar **todos** os filtrados, ou **Esc** para limpar a busca.
- **Filtros por Etiqueta**: Filtre por etiquetas coloridas em seleção múltipla. Com mais de uma selecionada, clique em **Todas / Qualquer** para alternar a regra (ou limpe o filtro).
- **Gerenciamento de Pilotos e Equipes**: Os botões **Equipes** e **Pilotos** exibem os totais no banco e abrem os gerenciadores. Use **Cmd/Ctrl+Clique** (ou **Cmd/Ctrl+E** no item selecionado) para editar direto.
- **Validação de Escalação**: Pilotos não podem ser duplicados. Ao adicionar uma **equipe**, seus integrantes ficam ocultos em disponíveis (e vice-versa).

## Pilotos na Corrida {: #racing-drivers }

- **Ordem de Largada (Seeding)**: A ordem de cima para baixo define o grid nas baterias. Arraste para reordenar.
- **Remover Pilotos**: Dê duplo clique no participante ou arraste-o de volta para **Pilotos Disponíveis**.
- **Barra de Ações**:
    - **Ver Lista Completa (`visibility`)**: Exibe um resumo completo do grid selecionado.
    - **Adicionar Todos (`+`)**: Move todos os pilotos/equipes elegíveis disponíveis para a corrida.
    - **Remover Todos (`-`)**: Limpa a escalação atual.
    - **Embaralhar (`shuffle`)**: Sorteia a ordem de largada.
    - **Ordenar por Classificação (`leaderboard`)**: Ordena pelo **ranking ELO** (maior primeiro; sem pontuação ao final). Só contam corridas reais, nunca demo; ativo com pelo menos dois competidores avaliados.
- **Busca e Etiquetas na Corrida**: Filtre participantes em tempo real por nome ou etiquetas (**Todas / Qualquer**). **Enter** remove o item ativo, **Shift+Enter** remove todos os filtrados, **Esc** limpa, e **Cmd/Ctrl+Clique** / **Cmd/Ctrl+E** edita.
- **Slotcars e Carros por Fenda**: Se a [base de dados de slotcars](car-editor.md) tiver carros, cada participante mostra o ícone de carro (`directions_car`) para escolher o veículo (ou um por membro da equipe). Com **Os carros ficam na sua pista** ativado, uma barra inferior permite escolher um carro por fenda. Veja [Carros slot numa corrida](car-editor.md#car-in-race) e [Os carros ficam na sua pista](car-editor.md#cars-in-lanes).

## Seleção de Corrida e Temporada {: #race-and-season-selection }

Permite escolher o formato da prova a ser disputada:

- **Seletor de Corrida**: Escolha entre corridas individuais ou eventos de várias etapas. Clique para abrir a lista e comece a digitar imediatamente para filtrar corridas e eventos pelo nome, use as setas Cima/Baixo e Enter para selecionar, ou pressione Esc para fechar. Cada formato define regras de rotação, pontuação e condições de término.
- **Seletor de Temporada**: Associe a corrida a um campeonato ou escolha **Nenhuma** para corrida avulsa.
- **Resumo de Configurações e Classificação**: Mostra detalhes (regras, combustível, modo mãos livres, pista, tema) ou a classificação atual da temporada.
- **Classificação ELO**: sem temporada selecionada, o cartão mostra a [classificação ELO](elo-rankings.md) de todas as corridas reais: posição, pontuação, corridas e vitórias, com **PROV** junto a uma pontuação provisória. As corridas de demonstração nunca contam. O botão de bússola abre o ELO Explorer.
- **Projeções**: nos layouts Passos, Grelha e Cartões, mude para o separador **Projeções** para pré-visualizar as previsões pré-corrida de Monte Carlo (posição projetada, probabilidade de vitória, probabilidade de pódio e voltas ou tempo esperados) para a corrida e grelha selecionadas. Tal como as classificações ELO na configuração do dia de corrida, as projeções utilizam apenas o histórico de corridas reais e excluem corridas demo.
- **Editar Corrida Selecionada**: Clique no ícone de lápis para ajustar parâmetros no Editor de Corrida.

## Corridas de Início Rápido {: #quick-start-races }

Acima do seletor de corridas, dois cartões de **Início Rápido** exibem as duas configurações rodadas por último para seleção imediata.

## Iniciar uma Corrida {: #starting-a-race }

- **Iniciar Corrida**: Começa a prova oficial com o hardware ativo (Arduino, Trackmate, Phidget ou DS).
- **Corrida Demo**: Simula uma prova sem sensores físicos (configure em **Opções → Configuração Demo**).
- **Retornar / Encerrar Corrida**: Se já houver corrida em andamento no servidor, substituem Iniciar e Demo (com confirmação ao encerrar).

## Corridas Salvas, Salvamento Automático e Histórico {: #saved-races }

- **Recuperação Automática**: Após encerramento inesperado com corrida ativa, a tela pergunta ao iniciar se deseja retomar o **auto-salvamento** (removido ao concluir normalmente).
- **Retomar corrida salva (`Arquivo → Retomar corrida salva`)**: Lista arquivos salvos com selos **Demo** e **Corrompido**; permite **Renomear** (`edit`), **Excluir** (`delete`) e **Carregar**.
- **Histórico de corridas (`Exibir → Histórico de corridas`)**: Exibe resultados salvos de corridas finalizadas.
- **Exportar / Importar configurações do navegador (`Arquivo → Exportar configurações do navegador` / `Importar configurações do navegador`)**: Salva ou restaura **apenas preferências locais do navegador** em `racecoordinator_settings.json` (idioma, IP/porta do servidor, transições, áudio/TTS, modelo Excel, config demo, janelas e IDs recentes). **Não** inclui pistas, pilotos, carros, corridas, layouts, ativos ou histórico — use **Configurações → Bancos de dados**. Veja [Exportar e Importar Dados](exporting-data.pt.md).

## Atualizações, Servidor e Acesso {: #updates-and-connection }

- **Tela Inicial e Perda de Conexão**: Exibe versões cliente/servidor, endereço e botão **Servidor** ao conectar ou perder conexão.
- **Servidor e Senha do Diretor (`Configurações → Servidor`)**: Altere IP/Porta ou informe a **Senha do Diretor** para liberar edição e controle quando a autenticação estiver ativa.
- **Atualizações e Canais (`Configurações → Atualizações Automáticas`)**: Alterne entre **Versões de Produção**, **Versões Beta**, **Compilações Alpha Diárias** e **Desativado**, ou clique em **Verificar Atualizações**. O banner permite **Instalar agora**, **Mais tarde**, **Pular versão**, progresso com **Tentar novamente/Cancelar** e confirmação de downgrade. Veja **[Versões, Canais e Atualizações](release-process.pt.md)** para detalhes sobre estabilidade, downgrade e bloqueios (**Duplicar para Executar**).

## Barra de Menus {: #menu-bar }

A barra de menus superior agrupa tudo pelo que você quer fazer. A tela de corrida usa os mesmos nomes quando aplicável.

- **Início**: Voltar à Configuração do Dia de Corrida.
- **Arquivo**: **Retomar corrida salva**, **Importar configurações do navegador** / **Exportar configurações do navegador** (preferências locais do navegador em `racecoordinator_settings.json`, não o banco de dados) e **Sair**.
- **Editar**: **Desfazer**, **Refazer**, **Editor de layouts**, **Personalizar UI** e **Ativos**.
- **Exibir**: **Histórico de corridas** e **Explorador de classificação**.
- **Preparação da corrida**: **Corrida**, **Eventos**, **Temporadas** e **Pistas** (as definições demo ficam na engrenagem junto a **Corrida Demo**).
- **Pilotos e carros**: **Pilotos**, **Equipas** e **Carros slot**.
- **Configurações**: **Idioma**, **Servidor**, **Bancos de dados** (backup completo `.zip`), **Verificar atualizações** e **Níveis de log**.
- **Ajuda**: **Central de ajuda**, **Reportar um bug**, **Atalhos de teclado** (`?`) e **Sobre**.
