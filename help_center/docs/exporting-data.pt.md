# Exportar e Importar Dados

O Race Coordinator 2 oferece várias ferramentas de **Exportação** e **Importação** para backups, transferência para outro computador, partilha de configurações e gravação de resultados.

!!! important "Cada exportação e importação está associada à sua página"
    Os botões Exportar e Importar no Race Coordinator 2 são **específicos de cada ecrã e funcionam em par**. Um ficheiro exportado de um ecrã só pode ser importado nesse mesmo ecrã ou menu: por exemplo, um `.zip` exportado em **Configurações → Bancos de dados** deve ser importado em **Configurações → Bancos de dados**, e não em **Arquivo → Importar configurações do navegador**.

---

## Referência rápida: onde está cada exportação / importação {: #quick-reference }

| O que pretende exportar / importar | Onde encontrar | Formato | O que inclui |
| :--- | :--- | :--- | :--- |
| **Banco de dados completo** | **Configurações → Bancos de dados** (barra do Gerenciador) | `.zip` | Base SQLite e todos os ativos: pilotos, equipas, carros slot, pistas (interfaces, pinos, faixas), corridas, eventos, temporadas, layouts, imagens/áudio/rotações, corridas salvas e histórico. |
| **Configurações do navegador** | **Arquivo → Exportar configurações do navegador** / **Arquivo → Importar configurações do navegador** | `racecoordinator_settings.json` | **Apenas preferências locais do navegador**: idioma, IP/porta do servidor, transições, níveis de log, áudio principal e TTS, modelo Excel personalizado, config demo, posições de janelas e IDs selecionados recentemente. **Não inclui dados do banco.** |
| **Configuração de uma corrida** | **Preparação da corrida → Corrida** (barra do Editor de Corridas) | `.rccfg.zip` (importa também `.rccfg.json`) | Regras, pontuação, combustível, Crash & Learn, bandeiras técnicas, imagens e áudio de uma corrida (sem pilotos nem histórico). |
| **Pacote de corrida concluída** | **Exibir → Histórico de corridas** (**Exportar pacote** / **Importar corrida**) ou **Preparação da corrida → Temporadas** | `.rcpack` | Uma corrida concluída com configuração, voltas/baterias, pontos de temporada e pilotos. |
| **Pilotos** | **Pilotos e carros → Pilotos** (barra do Editor de Pilotos) | `.zip`, `.csv`, `.xlsx`, `.json` | Nomes, apelidos, etiquetas, avatares e áudio pessoal. |
| **Carros slot** | **Pilotos e carros → Carros slot** (barra do Editor de Carros) | `.zip`, `.csv`, `.xlsx`, `.json` | Perfis de carros, afinação, campos próprios e fotos. |
| **Layouts de ecrã** | **Editar → Editor de layouts** *(requer Modo de Edição para importar)* | `.json` | Um layout de ecrã (widgets, posições, estilo, fundo e substituições de áudio). |
| **Conjuntos de rotação personalizados** | **Configuração da corrida → Rotações personalizadas** (barra de ferramentas) | `.json` (importa também `.txt`) | Conjuntos de rotação de baterias ou rotações individuais. |
| **Resultados e relatórios** | **Tela de Corrida → Arquivo → Exportar**, Histórico ou **Exibir → Explorador de classificação** | `.csv`, `.xlsx`, `.pdf` | Resultados, tabelas de voltas e classificações ELO. |
| **Sincronização ELO por USB** | **Exibir → Explorador de classificação** → Sincronização do clube | `.rcelo.json` | Corridas pendentes para sincronizar o ranking ELO offline entre PCs do clube. |

---

## Backup do banco de dados vs. Arquivo → Exportar configurações do navegador {: #database-vs-settings }

Uma dúvida comum é a diferença entre **Exportar / Importar banco de dados** e **Arquivo → Exportar / Importar configurações do navegador**:

### O que fazem `Arquivo → Exportar configurações do navegador` e `Arquivo → Importar configurações do navegador`

**Arquivo → Exportar configurações do navegador** grava apenas as **preferências locais do navegador** (`localStorage`) no ficheiro `racecoordinator_settings.json`. **Arquivo → Importar configurações do navegador** carrega esse ficheiro `.json` para o navegador e recarrega a página.

Inclui: idioma, IP/porta do servidor, transições de página, níveis de log, volume principal e definições de voz TTS, modelo Excel personalizado, configuração demo, posições de janelas guardadas e IDs das últimas seleções (corrida, temporada, pilotos, carros).

**Não** inclui: pistas, interfaces ou faixas, pilotos, equipas ou carros slot, corridas, eventos ou temporadas, layouts de ecrã, ativos de imagem/áudio/rotação, corridas salvas ou histórico de corridas.

> [!WARNING]
> Importar `racecoordinator_settings.json` num PC novo **não** restaura pistas, pilotos, carros, corridas, layouts ou histórico. Para isso, utilize **Configurações → Bancos de dados**.

### O que faz **Configurações → Bancos de dados** (Exportar / Importar banco de dados)

**Exportar banco de dados** cria um arquivo `.zip` portátil com o banco de dados SQLite e todos os ficheiros multimédia. Ao importá-lo noutro computador, restaura todos os seus dados. Consulte [Gerenciador de bancos de dados](database-manager.pt.md#import-and-export).

---

## Mover o Race Coordinator 2 para um novo PC {: #moving-to-new-pc }

1. **No PC antigo — Exporte o banco de dados**: Abra **Configurações → Bancos de dados**, selecione o banco, clique em **Exportar banco de dados** (<span class="material-icons" style="vertical-align: middle;">file_download</span>) e guarde o `.zip`.
2. **Opcional — Exporte as configurações do navegador**: Clique em **Arquivo → Exportar configurações do navegador** para guardar `racecoordinator_settings.json`.
3. **Copie os ficheiros** para o novo computador.
4. **No PC novo — Importe o banco de dados**: Abra o Race Coordinator 2, vá a **Configurações → Bancos de dados**, clique em **Importar banco de dados** (<span class="material-icons" style="vertical-align: middle;">file_upload</span>), escolha o `.zip`, digite um nome e clique em **OK**. Confirme que está **Ativo** (ou clique em **Usar Banco de Dados**).
5. **Opcional — Importe as configurações do navegador**: Clique em **Arquivo → Importar configurações do navegador** e selecione `racecoordinator_settings.json`.
6. **Verifique o hardware**: Em **Preparação da corrida → Pistas**, confirme a **Porta COM** da sua interface, que muitas vezes muda num PC novo.

---

## Exportar resultados de corrida (CSV, Excel, PDF) {: #exporting-results }

Na tela de corrida, abra **Arquivo → Exportar** para escolher **Exportar para CSV**, **Exportar para Excel** (personalizável em **Editar → Personalizar UI**, consulte [Personalizar Exportação XLS](custom-xls-export.pt.md)) ou **Exportar para PDF**. Para corridas anteriores, aceda a **Exibir → Histórico de corridas**.
