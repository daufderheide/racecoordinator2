# Versões, Canais e Atualizações

O Race Coordinator 2 (RC2) utiliza definições claras para seus lançamentos, deixando evidente o nível de estabilidade e o quão recentes são as alterações de cada versão. Este guia explica o que significam as versões **Alpha**, **Beta** e **Oficiais**, como funcionam upgrades e downgrades e as recomendações de uso.

---

## Ciclo de Lançamento e Níveis de Estabilidade {: #release-lifecycle }

Todas as alterações no Race Coordinator 2 seguem este fluxo:

```text
Compilações Alpha (desenvolvimento ativo / diário)
   └─► Versões Beta (recursos completos, apenas correções de bugs)
          └─► Versões Oficiais (prontas para produção, apenas patches seguros)
```

### 🔵 Compilações Alpha (`vX.Y.Z-alpha.YYYYMMDD` / `vX.Y.Z-alpha.<hash>`)
Toda mudança de código começa em uma versão **Alpha**.
- **O que inclui**: Os recursos mais recentes e prévias do que está por vir; pode mudar bastante de um dia para o outro.
- **Estabilidade**: Fazemos o possível para manter o Alpha utilizável, mas regressões e recursos parcialmente funcionais podem acontecer.
- **Para quem é**: Entusiastas, colaboradores ou testes fora de eventos importantes.

### 🟡 Versões Beta (`vX.Y.Z-beta.N`)
Quando um ciclo Alpha tem todos os recursos planejados e eles parecem estáveis, ele é promovido para **Beta** (por exemplo, `v1.2.0-beta.1`).
- **O que inclui**: Candidatas com todos os recursos prontos. Evitamos adicionar novos recursos na Beta—apenas correções de bugs para deixá-la cada vez mais estável.
- **Duração na Beta**: Não há prazo fixo; a promoção para Oficial depende do uso e dos relatos da comunidade.

### 🟢 Versões Oficiais / Produção (`vX.Y.Z` e patches `vX.Y.Z+1`)
Depois que uma Beta fica publicada por um tempo sem relatos de problemas, ela é promovida a **Oficial** (Produção), como `v1.1.0`.
- **O que inclui**: Versões validadas, recomendadas para clubes e corridas regulares.
- **Patches (`v1.1.0` → `v1.1.1` → `vX.Y.Z+1`)**: Versões Oficiais recebem apenas correções simples e seguras que não desestabilizam o lançamento.
- **Correções arriscadas**: Correções complexas vão para a **Beta** ativa (ou para **Alpha**) em vez de colocar a versão Oficial em risco.

---

## Números de Versão e Como Verificar a Sua {: #version-numbers }

| Formato | Significado | Exemplo |
| :--- | :--- | :--- |
| **`vX.Y.Z`** | Lançamento Oficial de Produção (`MAJOR.MINOR.PATCH`) | `v1.1.0`, `v1.1.1` |
| **`vX.Y.Z-beta.N`** | Prévia Beta para `vX.Y.Z` | `v1.2.0-beta.1` |
| **`vX.Y.Z-alpha.YYYYMMDD`** | Compilação Alpha diária automática | `v1.2.0-alpha.20261228` |
| **`vX.Y.Z-alpha.<hash>`** | Compilação Alpha manual de um commit | `v1.2.0-alpha.a1b2c3d` |

### Como ver qual versão você está usando
- **Ajuda → Sobre**: Exibe a **Versão do Cliente** e a **Versão do Servidor**.
- **Tela inicial / conexão**: Mostra ambas as versões durante a inicialização.

> [!IMPORTANT]
> Informe sempre a sua versão exata do RC2 (ex.: `v1.1.0` ou `v1.2.0-beta.1`) ao tirar dúvidas ou usar **Ajuda → Reportar um Bug**.

---

## Canais de Atualização {: #release-channels }

Na tela **Configuração da Corrida**, abra **Configurações → Atualizações Automáticas** (requer acesso de Administrador) para escolher seu canal ou clique em **Verificar Atualizações**:

- **Versões de Produção**: Verifica apenas lançamentos **Oficiais** (`vX.Y.Z`).
- **Versões Beta**: Verifica prévias **Beta** e lançamentos **Oficiais**.
- **Compilações Alpha Diárias**: Verifica compilações **Alpha** diárias e manuais.
- **Desativado**: Desativa verificações automáticas em segundo plano (a verificação manual ainda verifica **Versões de Produção**).

---

## Upgrade e Downgrade {: #upgrading-and-downgrading }

### Upgrade (ir para uma versão mais nova)
Atualizar para frente (ex.: `v1.1.0` → `v1.2.0`) é totalmente compatível e preserva seu banco SQLite (`racecoordinator.db`), pistas, pilotos, corridas, temporadas, layouts, ativos e histórico.

### Downgrade (voltar para uma versão anterior)
Diferente do Race Coordinator 1 (RC1), o **RC2 permite fazer downgrade** (por exemplo, voltar da `v1.2.0` Alpha/Beta para a `v1.1.0` Oficial). Porém, configurações criadas em uma versão mais nova podem usar recursos que não existem na versão anterior:

1. **Confirmação de Downgrade**: O atualizador avisa antes de instalar que alguns recursos podem ficar inacessíveis.
2. **Somente Leitura (Versão Rebaixada) (`lock`)**: Se uma corrida usar recursos essenciais de uma versão mais recente, o RC2 bloqueia a corrida como **Somente Leitura** e desativa edição, **Iniciar Corrida** e **Corrida Demo** para proteger sua configuração.
   - Clique em **Duplicar para Executar** (`content_copy`) na **Configuração da Corrida** (ou duplique no **Editor de Corrida**) para criar uma cópia editável com configurações alternativas compatíveis, mantendo a original intacta para quando você atualizar novamente.
3. **Configurações Ignoradas (`warning_amber`)**: Se houver apenas opções secundárias novas, a corrida ainda pode ser executada e o RC2 preserva os campos desconhecidos ao salvar outras alterações.

> [!WARNING]
> Não é recomendável ficar alternando com frequência entre versões maiores ou menores. Exporte sempre um backup completo do banco de dados (**Configurações → Bancos de Dados → Exportar Banco de Dados**, `.zip`) antes de grandes upgrades ou qualquer downgrade.

---

## Recomendações e Testes da Comunidade {: #recommendations }

- **Nunca atualize na véspera de uma corrida sem tempo para testar**: Atualize apenas quando tiver tempo para testar pista, sensores e formatos, ou quando precisar de uma correção/recurso específico. Faça um teste rápido com **Corrida Demo** ou voltas de teste.
- **Por que testar do Alpha até o Oficial importa**: O RC2 depende de usuários testando **Alpha** → **Beta** → **Oficial**. Se todos ficarem na Oficial, apenas o tempo empurra os lançamentos e os bugs só aparecem depois da publicação.
- **Reporte bugs com sua versão**: Use **Ajuda → Reportar um Bug** (mantendo os logs de diagnóstico anonimizados) ou o [GitHub Issues](https://github.com/daufderheide/racecoordinator2/issues). Correções de bugs têm prioridade sobre novos recursos em qualquer canal.
