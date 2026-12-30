# Conjuntos de Rotações Personalizadas

## Visão Geral {: #overview }

O **Editor de Conjuntos de Rotações Personalizadas** permite conceber, editar e organizar esquemas de rotação de baterias sob medida para a sua pista. Enquanto o Race Coordinator 2 fornece rotações algorítmicas padrão como **Round Robin**, **Round Robin Europeu**, **Bateria Única** e **Corridas Step Up**, os conjuntos de rotações personalizadas oferecem aos diretores de prova controlo manual total, pista por pista, sobre o escalonamento dos pilotos, a ordem das baterias e as atribuições de pistas.

Um **Ativo de Conjunto de Rotações Personalizadas** representa uma coleção (ou conjunto) de configurações de rotação individuais especificamente adaptadas ao número de pistas físicas de um traçado (como 2, 4, 6 ou 8 pistas). Dentro de um único ativo de conjunto de rotações personalizadas, pode definir múltiplos padrões de rotação otimizados para diferentes quantidades de participantes.

Os conjuntos de rotações personalizadas são ideais para:

- **Configurações de Pistas Irregulares:** Pistas com características de calha específicas, configurações com handicap ou exigências de via das boxes.
- **Formatos de Clube e Regras Internas:** Cronogramas tradicionais de clubes em que determinados emparelhamentos de pilotos ou sequências de pistas devem ser rigorosamente mantidos.
- **Sequências de Etapas e Turnos Fixos:** Corridas de exibição especiais, derbies ou formatos de equipas em que as sequências algorítmicas Round Robin não se ajustam ao regulamento do evento.

---

## Como Funcionam os Conjuntos de Rotações Personalizadas {: #how-custom-rotations-work }

### Capacidade Máxima de Pilotos por Rotação {: #maximum-driver-capacity }

Um ativo de conjunto de rotações personalizadas não define apenas um cronograma estático individual; contém um **conjunto de rotações**, onde **cada rotação especifica uma rotação para um número máximo de pilotos** (`numDrivers`).

Dentro de cada rotação:

- **Cabeças de Série de Pilotos Virtuais:** Os pilotos são identificados por números de cabeça de série: `Piloto 1`, `Piloto 2`, ... até `Piloto N` (em que `N` é a capacidade máxima de pilotos da rotação).
- **Atribuições de Pista:** Para cada bateria, a cada pista física é atribuída uma cabeça de série virtual específica (por ex. Pista 1: Piloto 1, Pista 2: Piloto 2), ou deixada vazia/não atribuída.
- **Alocação de Participantes:** Quando uma corrida tem início, os pilotos inscritos são alocados às cabeças de série 1 a $M$ de acordo com a sua ordem de qualificação (ou sorteio).

Por exemplo, um ativo "Sprint de Clube de 4 Pistas" pode conter:

- Uma **Rotação para 4 Pilotos:** Um cronograma de 4 baterias em que 4 pilotos competem uma vez em cada uma das 4 pistas.
- Uma **Rotação para 5 Pilotos:** Um cronograma de 5 baterias em que 5 pilotos alternam nas 4 pistas, descansando um piloto em cada bateria.
- Uma **Rotação para 6 Pilotos:** Um cronograma de 6 baterias garantindo tempo de pista equilibrado.
- Uma **Rotação para 8 Pilotos:** Um cronograma de 8 baterias adequado a grelhas de partida mais extensas.

---

### Algoritmo de Seleção de Rotação {: #rotation-selection-algorithm }

Quando começa uma corrida configurada com um formato de rotação personalizada (ou durante a geração da pré-visualização ao vivo das baterias no editor de corridas), o Race Coordinator 2 determina automaticamente qual rotação do conjunto do ativo deve ser utilizada.

O sistema conta o número de pilotos ativos participantes (`driverCount`) e seleciona a rotação ideal através de uma rigorosa **estratégia de priorização de três níveis**:

#### 1. Nível 1: Correspondência Exata {: #selection-tier-1 }
O sistema procura primeiro uma rotação cuja capacidade máxima de pilotos configurada (`numDrivers`) **corresponda exatamente** ao número de pilotos ativos (`numDrivers == driverCount`).

- **Resultado:** A rotação com correspondência exata é selecionada.
- **Mapeamento de Pistas:** Cada piloto participante corresponde 1:1 à sua cabeça de série virtual (o Piloto 1 corre como Cabeça de série 1, o Piloto 2 como Cabeça de série 2, etc.). Não existem pistas vazias, a menos que a própria rotação tenha sido desenhada com pistas desocupadas.

#### 2. Nível 2: Mais Próxima Superior (Menor Rotação Maior que o Número de Pilotos) {: #selection-tier-2 }
Caso nenhuma rotação corresponda ao número exato de pilotos, o sistema procura todas as rotações do conjunto cuja capacidade máxima de pilotos seja **maior** do que o número de pilotos ativos (`numDrivers > driverCount`). De entre estas, seleciona a rotação com a **menor diferença**:

$$\min(\text{numDrivers} - \text{driverCount})$$

- **Resultado:** A rotação superior mais próxima é selecionada para garantir que todos os pilotos presentes possam correr.
- **Tratamento de Pistas Vazias:** Uma vez que existem menos pilotos presentes do que aqueles para os quais a rotação foi concebida, qualquer posição de pista atribuída a uma cabeça de série virtual superior ao número de pilotos ativos (`Cabeça de série > driverCount`) é automaticamente preenchida com uma **posição de piloto vazio** (`Driver.EMPTY_DRIVER`). Essa pista ficará desocupada nessa bateria, enquanto todos os participantes competem nas suas posições programadas.

#### 3. Nível 3: Mais Próxima Inferior (Maior Rotação Menor que o Número de Pilotos) {: #selection-tier-3 }
Se o número de pilotos ativos exceder a capacidade máxima de **todas** as rotações definidas no conjunto (por exemplo, se participarem 9 pilotos, mas a maior rotação do ativo suportar apenas 8), o sistema recorre à rotação com a **maior capacidade inferior ao número de pilotos ativos**:

$$\min(\text{driverCount} - \text{numDrivers})$$

- **Resultado:** A rotação inferior mais próxima é selecionada.
- **Limitação de Capacidade:** Apenas os pilotos cuja cabeça de série se situe dentro da capacidade da rotação selecionada (Pilotos 1 a `numDrivers`) serão agendados para as baterias. Os pilotos com índices superiores a `numDrivers` não receberão alocação de bateria.

!!! tip "Dica de Criação: Cubra Todas as Dimensões da Grelha"
    Para garantir que todos os pilotos competem sem participantes excluídos nem pistas vazias imprevistas, crie uma rotação para cada dimensão esperada da grelha (por ex., 4, 5, 6, 7 e 8 pilotos) dentro do mesmo ativo de conjunto de rotações personalizadas.

---

### Exemplos Práticos de Seleção {: #selection-examples }

Suponha um ativo de conjunto de rotações personalizadas com três rotações definidas: **4 Pilotos**, **6 Pilotos** e **8 Pilotos**. A tabela abaixo ilustra qual rotação é selecionada pelo Race Coordinator 2 consoante o número de participantes:

| Pilotos Registados | Disponíveis no Conjunto | Rotação Selecionada | Regra de Seleção | Comportamento na Pista e Pistas Vazias |
| :---: | :---: | :---: | :---: | :--- |
| **4 Pilotos** | 4, 6, 8 | **Rotação para 4 Pilotos** | **Nível 1 (Correspondência Exata)** | Ajuste perfeito. Todas as pistas ocupadas; competem os 4 pilotos. |
| **5 Pilotos** | 4, 6, 8 | **Rotação para 6 Pilotos** | **Nível 2 (Mais Próxima Superior)** | As posições de cabeça de série 6 correm vazias. Competem os pilotos 1–5. |
| **6 Pilotos** | 4, 6, 8 | **Rotação para 6 Pilotos** | **Nível 1 (Correspondência Exata)** | Ajuste perfeito. Todas as pistas ocupadas; competem os 6 pilotos. |
| **7 Pilotos** | 4, 6, 8 | **Rotação para 8 Pilotos** | **Nível 2 (Mais Próxima Superior)** | As posições de cabeça de série 8 correm vazias. Competem os pilotos 1–7. |
| **8 Pilotos** | 4, 6, 8 | **Rotação para 8 Pilotos** | **Nível 1 (Correspondência Exata)** | Ajuste perfeito. Todas as pistas ocupadas; competem os 8 pilotos. |
| **9 Pilotos** | 4, 6, 8 | **Rotação para 8 Pilotos** | **Nível 3 (Mais Próxima Inferior)** | Competem os pilotos 1–8. O piloto 9 não é agendado. |

---

## Criação de um Conjunto de Rotações Personalizadas {: #creating-custom-rotations }

Para abrir o Editor de rotações personalizadas e criar um conjunto de rotações:

1. Abra **Configuração da corrida → Rotações personalizadas** no menu principal (ou no [Editor de Corridas](race-editor.md), defina **Tipo de rotação de baterias** como **Conjunto de rotações personalizadas** e clique no **lápis** para editar um conjunto compatível ou em **`+`** para criar um pré-selecionado para essa pista).
2. Clique em **`+`** na barra de ferramentas superior para criar um novo conjunto (ou em **Novo conjunto de rotações** quando ainda não existir nenhum). Conjuntos novos abrem no modo **Edição**; conjuntos salvos abrem no modo **Visualização** até clicar no **lápis** (`edit`) ou pressionar `Ctrl+E`.
3. Digite um **Nome do conjunto** exclusivo no topo do painel esquerdo.
4. Em **Configuração → Pista e grupos**, escolha a **Pista** que define o número de raias de todas as rotações do conjunto.
5. Em **Rotações**, clique em **+ Rotação** no final da lista (ou no cartão vazio) para adicionar a primeira rotação (ver [Adição de Rotações ao Conjunto](#adding-rotations)). As alterações são salvas automaticamente com Desfazer/Refazer (`Ctrl+Z` / `Ctrl+Y`).

### Como se orientar {: #section-menu }

O Editor de rotações personalizadas usa o layout padrão de duas colunas:

- **Painel esquerdo:** o campo **Nome do conjunto** e o índice recolhível **Seções** (**Pista e grupos**, além de **Geral**, **Lista de baterias** e **Resumo** para cada rotação). Ao rolar à direita, a seção ativa é destacada automaticamente; `«` / `»` recolhe o painel lateral.
- **Painel direito:** cartões organizados em **Configuração** (**Pista e grupos** com o seletor de **Pista** e a tabela **Tamanhos de grid**) e **Rotações** (um cartão expansível por quantidade de pilotos dividido em **Geral**, **Lista de baterias** e **Resumo**). A barra superior inclui **Zoom** (`50%`–`150%`), **Expandir/Recolher tudo** e **Ordenar rotações** (`swap_vert`). Mesmo no modo **Visualização**, você pode expandir cartões, filtrar grupos ou degraus, recolher linhas de descanso, destacar pilotos e usar **Exportar rotação** ou **Exportar** na barra superior.

---

## Desenho de Baterias e Pistas {: #designing-heats }

### Adição de Rotações ao Conjunto {: #adding-rotations }

Cada rotação tem seu próprio cartão expansível (nomeado pelo número de pilotos, ex. **4 pilotos** ou **6 pilotos**) com três subcartões: **Geral**, **Lista de baterias** e **Resumo**.

1. Clique em **+ Rotação** na parte inferior de **Rotações** (abaixo do último cartão). Novas rotações são adicionadas ao final com uma bateria vazia e recebem o próximo número de pilotos disponível acima da rotação anterior (`numDrivers + 1`).
2. Em **Geral**, defina **Pilotos**, informe opcionalmente uma **Descrição** e ajuste as posições **Step-Up**. Se duas rotações tiverem a mesma quantidade de pilotos, ambas exibem um emblema e alerta de erro.
3. Escolha uma rotação padrão (**Round Robin**, **Friendly Round Robin**, **Round Robin Europeu**, **Bateria Única**, **Bateria Única (Solo)** ou **Bateria Única (Solo Todas as Pistas)**) em **Geral** e clique em **Preencher** para gerar automaticamente as baterias para essa quantidade de pilotos e raias.
4. **Geral** também traz o botão **Exportar rotação** para exportar apenas esta rotação individual.

### Adição e Reordenação de Baterias {: #adding-heats }

Dentro de **Lista de baterias**, há uma linha por bateria e uma coluna por pista na sua cor. Os pilotos que não correm uma bateria aparecem na linha **Descansa** logo abaixo das pistas.

- **Adicionar bateria:** clique em **+ Bateria** na parte inferior da **Lista de baterias**.
- **Etiqueta:** cada linha exibe **Bateria k**, o grupo e o degrau (quando há limites).
- **Reordenar baterias:** arraste uma linha pela alça (`drag_indicator`) à direita.
- **Eliminar bateria:** clique na lixeira (`delete`) ao final da linha.

### Atribuição de Pilotos às Pistas {: #assigning-drivers }

No modo **Edição**, cada pista é diretamente interativa no próprio local:

- **Atribuir ou esvaziar pista (Seletor de pista):** clique em uma pista vazia ou na seta (`▾`) de uma pista ocupada para abrir o seletor ancorado. Escolha um piloto em **Disponíveis** (ordenados pelo menor número de baterias), clique em **Pista vazia** ou selecione uma vaga **Step-Up** (`Avanço 1`, `Avanço 2`, etc.).
- **Trocar pilotos entre pistas:** arraste uma pista ocupada até outra pista na mesma bateria — ou em outra bateria — para trocar os dois pilotos.
- **Destacar piloto:** clique no nome do piloto em qualquer pista (ou em **Descansa** ou **Resumo**) para destacá-lo em todas as baterias tanto em Visualização quanto em Edição. Vários pilotos podem ser destacados ao mesmo tempo com cores distintas.

### Atribuição de Grupos {: #group-assignments }

No modo Edição, cada linha de bateria tem um campo numérico **Grupo** abaixo do título da bateria, à esquerda:

- Atribua baterias a diferentes números de grupo (por ex., `1`, `2`) ao organizar corridas por grupos.
- Os pilotos de grupos diferentes correm independentemente, e as classificações podem ser separadas por grupo na configuração da corrida.
- Se a rotação usar vários grupos ou degraus, filtros no topo da **Lista de baterias** permitem isolar um grupo ou degrau e alternar os divisores.
- Atribuir o mesmo número de piloto a baterias de mais de um grupo exibe um ícone de aviso nessas baterias e um indicador de erro no cartão da rotação.

### Resumo: Equilíbrio das pistas e descanso entre baterias {: #lane-equality-validation }

O subcartão **Resumo** verifica a equidade de cada rotação enquanto você edita:

- **Emblema no cabeçalho:** o cabeçalho exibe um visto verde quando a distribuição das pistas é igual, um aviso laranja se for desigual ou um ícone vermelho em erros de validação (como contagens de pilotos duplicadas ou pilotos Step-Up no Degrau 1).
- **Equilíbrio das pistas:** mostra quantas vezes cada piloto corre em cada pista (verde = igual, laranja = pouco, vermelho = excesso).
- **Descanso entre baterias:** exibe uma faixa por piloto ao longo das baterias para identificar sequências seguidas ou longas esperas.

### Tamanhos de grelha {: #field-sizes }

A tabela **Tamanhos de grelha** em **Configuração → Pista e grupos** mostra qual rotação do conjunto será escolhida para cada número de pilotos:

- **exata:** há uma rotação para exatamente esse número de pilotos.
- **k vazia(s):** usa-se a rotação maior mais próxima e as `k` vagas extras ficam vazias.
- **k não correm:** há apenas rotações menores; usa-se a mais próxima e `k` pilotos não correm.

### Ordenação e Organização de Rotações {: #sorting-rotations }

- **Ordenar rotações:** clique em **Ordenar rotações por número de pilotos** (`swap_vert`) na barra superior para ordenar os cartões em ordem crescente de pilotos.

---

## Corridas Step Up e Degraus de Progressão {: #step-up-races }

O Race Coordinator 2 suporta integralmente as **corridas Step Up** (também denominadas corridas em escada, progressão por finais principais ou bump-up) nos conjuntos de rotações personalizadas. Num formato step up, a competição é estruturada em degraus ou fases ascendentes—tais como **Final D $\rightarrow$ Final C $\rightarrow$ Final B $\rightarrow$ Final A**. Os pilotos com cabeças de série inferiores correm nos primeiros degraus e os primeiros classificados avançam ("Step Up") para as fases seguintes a fim de enfrentar os pilotos diretamente qualificados nessas categorias superiores.

### Posições de acesso (Step-Up) {: #step-up-driver-pool }

Dentro de **Geral** de cada rotação, o ajuste **Step-Up** define quantas posições classificatórias (`Avanço 1`, `Avanço 2`, etc.) aparecem na seção **Step-Up** do seletor de pista:

- **Configurar quantidade:** ajuste **Step-Up** entre `1` e `99` (por padrão, o índice mais alto usado no conjunto ou `2`).
- **Atribuição às pistas:** no Degrau 2 ou superior, clique em uma pista vazia ou na seta (`▾`) e escolha uma vaga **Step-Up** (`↑ Step-Up 1`, `↑ Step-Up 2`, etc.). Durante a corrida essas posições são preenchidas automaticamente com os classificados do degrau anterior.

### Limites de Avanço e Degraus {: #step-up-boundaries }

A transição entre degraus é coordenada através de **Limites de Avanço**:

- **Terminar um degrau:** passe o rato entre duas baterias e clique em **+ terminar o degrau aqui**. Aparece uma linha roxa, por exemplo *"O degrau 1 termina aqui · os melhores sobem para o degrau 2"*. A bateria por cima é a última desse degrau.
- **Remover um limite:** clique em **Remover** na linha roxa.
- **Cálculo automático de degraus:** cada bateria a seguir a um limite nesse grupo passa para o degrau seguinte (Degrau 1, depois **Degrau 2**, **Degrau 3**, etc.). O degrau aparece na etiqueta de cada bateria (`Degrau N`), e a barra de filtro permite mostrar um degrau de cada vez.
- **Avanço Dinâmico no Dia da Corrida:** Assim que a bateria limite se conclui durante a prova, o motor calcula a classificação acumulada do degrau e promove de imediato os pilotos mais bem classificados para os lugares `Avanço 1`, `Avanço 2`, etc. do degrau seguinte.

### Avanços Variáveis por Degrau {: #variable-step-ups }

Ao contrário das corridas step up algorítmicas padrão que impõem um número fixo e uniforme de avanços em todas as rondas (por ex., avançam sempre exatamente 2 pilotos), os conjuntos de rotações personalizadas permitem **avanços variáveis por degrau**:

- **Esquemas Personalizados de Avanço:** Pode definir números distintos de pilotos promovidos em cada nível. Por exemplo:
  - **Degrau 1 (Final D):** Os 2 melhores pilotos avançam para o Degrau 2 (`Avanço 1` e `Avanço 2`).
  - **Degrau 2 (Final C):** Os 3 melhores pilotos avançam para o Degrau 3 (`Avanço 1`, `Avanço 2` e `Avanço 3`).
  - **Degrau 3 (Final B):** Apenas o melhor 1 piloto avança para a Final A (`Avanço 1`).
- O motor de corrida verifica as fichas de avanço atribuídas em cada degrau e promove com precisão o número estipulado de participantes.

### Regras e Validação de Avanço {: #step-up-validation }

O editor assegura regras estritas para garantir o rigor desportivo:

- **Sem Pilotos de Avanço no Degrau 1:** O Degrau 1 é a ronda de abertura onde todos os concorrentes têm de ser pilotos inscritos regularmente. Inserir um piloto de avanço no Degrau 1 é inválido dado que não existe qualquer fase anterior para apurar concorrentes. O editor exibe um ícone de aviso (`warning`) com a mensagem *"O degrau 1 não pode conter pilotos de avanço."*, e o servidor recusará guardar configurações inválidas no degrau 1.
- **Grupos Independentes:** Na presença de vários grupos (por ex., Grupo 1 e Grupo 2), as progressões e as transições de limites são calculadas de forma totalmente autónoma em cada grupo.
- **Segurança da Ordem Cronológica:** As corridas step up exigem uma realização rigorosamente sequencial das baterias para apurar os qualificados antes de iniciar o degrau seguinte. Deste modo, opções como **Ciclos Completos de Baterias** ($> 1$) e **Inverter Baterias** são desativadas automaticamente em corridas com avanços para não corromper a tabela de qualificação.

---

## Importação e Exportação de Rotações {: #importing-exporting }

Pode partilhar rotações entre computadores ou arquivá-las:

- **Exportar Ativo Completo:** Clique no botão **Exportar** na barra de ferramentas superior para descarregar todo o ativo de conjunto de rotações personalizadas em formato `.json`.
- **Exportar Rotação Individual:** clique em **Exportar rotação** no cartão **Geral** da rotação para exportar apenas essa rotação.
- **Importar Rotações:** Clique em **Importar** para carregar ficheiros `.json` ou ficheiros legados do Race Coordinator (`.txt` em formato RC1) no seu ativo. A descrição da rotação assume automaticamente o nome do ficheiro importado como padrão.

---

## Utilização de Conjuntos de Rotações Personalizadas em Corridas {: #using-in-races }

Após guardar o seu ativo de conjunto de rotações personalizadas:

1. Abra o [Editor de Corridas](race-editor.md).
2. Em **Configuração da Corrida** (ou **Baterias**), defina **Tipo de rotação de baterias** para **Conjunto de rotações personalizadas**.
3. Selecione um conjunto compatível no menu **Conjunto de rotações personalizadas** (filtrado pelas raias da pista selecionada). Clique no **lápis (`edit`)** para abrir o editor ou em **`+`** caso nenhum conjunto corresponda à pista.
4. Ajuste as opções da corrida:
   - **Ciclos Completos de Baterias:** Repete a sequência completa de rotação personalizada $N$ vezes (desativado se houver avanços).
   - **Inverter Baterias:** Inverte a ordem das baterias para realizar a sequência ao contrário (desativado se houver avanços).
   - **Grupos:** Como o seu conjunto de rotações personalizadas já define pilotos, faixas vazias, ordem das baterias e números de grupo, **Máximo de Grupos**, **Equilibrar Sementes**, **Permitir Faixas Vazias**, **Forçar Múltiplo do Máximo** e **Intercalar Mangas de Grupo** ficam desativadas. Ainda é possível ligar ou desligar **Habilitar Grupos** (se desligado, os grupos da rotação são ignorados) e definir **Mín. Avanço** e **Nomes dos grupos**.
5. **Integração Step Up:** Se o seu conjunto de rotações personalizadas contiver limites de avanço e pilotos de avanço, o Race Coordinator 2 coordena as promoções de concorrentes ao longo da prova de modo automático. Na **Pré-visualização de Baterias ao Vivo**, os degraus iniciais indicam os pilotos atribuídos enquanto os degraus seguintes apresentam vagas transitórias que se preencherão no dia da corrida.
6. Utilize a barra de deslocamento de **Pré-visualização do Número de Pilotos** e analise a **Pré-visualização de Baterias ao Vivo** no painel direito para conferir as atribuições antes do dia da corrida.
