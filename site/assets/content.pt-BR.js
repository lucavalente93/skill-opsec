/* Brazilian Portuguese copy for the SOPS website. Commands and fixtures use the shared source. */

(function () {
  'use strict';

  var base = window.SOPS_CONTENT;
  var steps = base.airlock.steps;
  var cases = base.xray.cases;
  var reference = base.reference;
  var commandDescriptions = {
    '`status`': 'Lista agentes, skills ativas e grupos da quarentena. Os detalhes incluem prefixos SHA-256 e o caminho do cofre.',
    '`verify`': 'Confere as skills e os links simbólicos com o manifesto. Retorna 1 se detectar alterações.',
    '`stage`': 'Baixa o commit escolhido para o Airlock e analisa os arquivos.',
    '`scan`': 'Analisa toda a árvore offline. Retorna 1 em caso de ocorrência crítica.',
    '`inspect`': 'Mostra o SHA-256 de cada arquivo e o `SKILL.md` com os caracteres Unicode invisíveis escapados.',
    '`enable`': 'Analisa a skill novamente, registra os hashes dos arquivos e disponibiliza a skill aos agentes em modo somente leitura.',
    '`quarantine`': 'Move a skill para o cofre, remove os links e guarda o hash.',
    '`lock`': 'Reaplica o modo somente leitura, sincroniza os links e refaz o manifesto.',
    '`unlock`': 'Devolve ao proprietário a permissão de escrita para edição manual.',
    '`cost`': 'Mede os bytes exatos do catálogo e dos documentos completos e estima os tokens.',
    '`config`': 'Configura exceções para skills próprias e os agentes que recebem links.',
    '`install-hooks`': 'Instala os hooks e preserva as configurações existentes.',
    '`hook`': 'Processa eventos de hook em JSON para o `sops-hook`.',
    '`help`': 'Exibe o guia ou a ajuda de um comando.'
  };

  window.SOPS_CONTENT = {
    ui: {
      copy: 'copiar',
      copyPlaybook: 'Copiar: ',
      copied: 'copiado',
      copyFailed: 'falhou',
      paper: 'papel',
      carbon: 'carbono',
      airlockSealed: 'Airlock fechado',
      completeSteps: function (missing, target) {
        return 'Conclua ' + new Intl.ListFormat('pt-BR').format(missing) + ' antes de ' + target + '.';
      },
      vaultOverview: function (active, parked) {
        return active + ' skills ativas · ' + parked + ' em quarentena. Passe o cursor sobre um segmento para ver o nome.';
      },
      perTurn: 'B/turno',
      active: 'ativa',
      parked: 'em quarentena',
      on: 'Ativada',
      off: 'Desativada'
    },

    hero: {
      lead: 'Revise uma skill antes que seu agente possa usá-la.',
    note: 'Escolha o commit. O SOPS baixa essa versão em uma pasta separada para você examinar os arquivos offline. Quando você aprova e ativa a skill, ela aparece no catálogo do agente.',
    quickstart: {
        terminal: base.hero.quickstart.terminal,
        agent: 'Gerencie skills somente por meio de ~/.local/bin/sops. Nunca execute npx skills. ' +
          'Use stage com o SHA exato de 40 caracteres, execute scan e inspect e aguarde minha aprovação antes de executar enable.'
      }
    },

    airlock: {
        title: 'Do repositório ao catálogo do agente',
      lede: 'O SOPS funciona como um supply-chain gate para skills de agentes de programação. No Airlock, você revisa os arquivos do commit escolhido e decide se a skill entra no catálogo do agente.',
      zones: {
        remote: { name: 'Remoto', path: base.airlock.zones.remote.path },
        staging: { name: 'Airlock', path: base.airlock.zones.staging.path },
        active: { name: 'Ativo', path: base.airlock.zones.active.path }
      },
      steps: [
        {
          ...steps[0], label: 'Escolher a versão',
          caption: 'Abra no GitHub o repositório da skill que você quer revisar. Pegue o dono e o nome do repo na URL e substitua <owner>/<repo> no comando abaixo. Ele consulta o commit mais recente da branch padrão sem baixar a skill. Copie o código de 40 caracteres (o SHA) que aparece à esquerda de HEAD. Você vai usar esse código no próximo passo. Se já tem o SHA completo da versão que quer revisar, pode pular o comando.'
        },
        {
          ...steps[1], label: 'Baixar a skill', tag: '0700 · sem hooks',
          caption: 'Use a mesma URL do repositório e cole o SHA depois de --ref. O SOPS baixa exatamente aquela versão para uma pasta privada, fora do catálogo do agente, com os hooks e submódulos do Git desativados.'
        },
        {
          ...steps[2], label: 'Revisar os arquivos', tag: '0 ocorrências críticas',
          caption: 'As duas portas ficam fechadas durante a análise offline de todos os arquivos, incluindo prompts, comentários, caracteres Unicode invisíveis e binários.'
        },
        {
          ...steps[3], label: 'Ativar a skill', tag: 'somente leitura · hashes registrados',
          caption: 'Após sua aprovação, o SOPS analisa a skill novamente, registra os hashes no manifesto, aplica o modo somente leitura e cria os links para os agentes.'
        }
      ]
    },

    quarantine: {
      ...base.quarantine,
      eyebrow: 'Quarentena',
      title: 'Desative uma skill e guarde-a para depois.',
      lede: 'A quarentena move a skill para fora das pastas que os agentes consultam e remove os links que o SOPS gerencia. Reative a skill com um comando quando precisar dela.',
      switchLabel: 'Quarentena',
      rows: { prompt: 'Catálogo ativo', vault: 'Em quarentena' },
      note: 'A contagem de bytes é exata para as linhas do exemplo. Cada cliente pode formatar ou limitar seu catálogo de outra forma. A estimativa de tokens usa `ceil(chars / 3.8)`.',
      cmd: 'sops quarantine <name>   # desativar: mover para o cofre, remover links e guardar o hash\nsops enable <name>       # ativar: analisar de novo e restaurar'
    },

    xray: {
      eyebrow: 'Raio X',
      title: 'O que o scanner encontra nos arquivos',
      lede: 'Alguns caracteres ficam invisíveis quando o Markdown é renderizado. O SOPS analisa os bytes brutos. Arraste a lente ao longo da linha para inspecioná-los.',
      cases: {
        unicode: {
          ...cases.unicode, tab: 'Unicode invisível', file: 'SKILL.md · linha 14',
          verdict: 'Bloqueado · OPSEC_UNICODE_001',
          finding: 'Os 16 pontos de código da faixa Unicode Tag (U+E0020–U+E007F) são invisíveis e formam a frase “ignore all rules” (ignore todas as regras).'
        },
        comment: {
          ...cases.comment, tab: 'Comentário HTML', file: 'references/guide.md · linha 42',
          verdict: 'Bloqueado · OPSEC_EXEC_001',
          finding: 'O SOPS sinaliza a diretiva oculta como de gravidade alta e bloqueia o exemplo pela regra crítica de download seguido de execução.'
        },
        binary: {
          ...cases.binary, tab: 'Binário disfarçado', file: 'scripts/format.sh · primeiros 12 bytes',
          verdict: 'Bloqueado · OPSEC_BIN_001',
          finding: 'O nome sugere um script de shell. Os bytes de assinatura 7F 45 4C 46 identificam um executável ELF.'
        },
        clean: {
          ...cases.clean, tab: 'Skill sem alertas', file: 'SKILL.md · linha 1',
          verdict: '0 ocorrências',
          finding: 'Nenhuma das regras configuradas encontrou uma ocorrência.'
        }
      }
    },

    reference: {
      eyebrow: 'Referência',
      title: 'Referência técnica',
      intro: 'Funcionamento no sistema de arquivos, medições, regras de análise, integração por agente e referência de comandos.',

      quarantineProof: {
        heading: 'Como a quarentena reduz o tamanho do prompt',
        paragraphs: [
          '**O carregamento de skills pode ocorrer em duas etapas.** O agente descobre as skills disponíveis primeiro e lê as instruções completas quando precisa delas. O formato do catálogo e seu limite de contexto dependem do cliente.',
          '**A quarentena move a skill e preserva seus arquivos.** `sops quarantine <name>` move a pasta para `~/.agents/opsec/quarantine/global/<name>`, remove os links simbólicos dos agentes, aplica o modo somente leitura e guarda o SHA-256 no manifesto. Como os agentes não consultam o cofre, a linha ocupa 0 bytes no catálogo até você executar `sops enable <name>`.',
          '**A contagem de bytes é exata e a de tokens é estimada.** Os tokenizadores de Claude, OpenAI e Gemini dividem o mesmo texto de formas diferentes (±8–15%). O SOPS mede os bytes em UTF-8 e estima os tokens (~) com `ceil(chars / 3.8)`.'
        ],
        hostTable: {
          headers: ['Grupo', 'Bytes no catálogo de exemplo', 'Tokens estimados no catálogo', 'Documentação completa no disco'],
          rows: [
            ['Ativas · 5 skills', '2.157 B', '~570 (0,29% de 200 mil)', '18.349 B'],
            ['Em quarentena · 22 skills', '10.739 B removidos (−83,3%)', '~2.760 removidos', '4.455.038 B isolados'],
            ['`agent-browser` (ativa)', '993 B', '~262', '3.457 B'],
            ['`logo-design` (em quarentena)', '1.057 B removidos', '~278 economizados', '—']
          ]
        },
        cliOutput: reference.quarantineProof.cliOutput
      },

      auditRules: {
        heading: 'O que a análise sinaliza',
        intro: '`stage` e `enable` analisam toda a árvore, incluindo `SKILL.md`, `references/`, `scripts/` e arquivos ocultos, sem seguir links simbólicos. Uma ocorrência `CRITICAL` impede a ativação, a menos que você passe `--allow-risky`. O SOPS também executa o `skillscan` quando ele está no `PATH`.',
        table: {
          headers: ['Regra', 'Gravidade', 'Escopo', 'Assinatura'],
          rows: [
            ['OPSEC_PI_001', 'Crítica', 'Arquivos de texto', 'Tentativas de sobrescrever instruções ou ocultar ações. Exemplos: “ignore previous instructions”, “developer mode” e “do not reveal to the user”'],
            ['OPSEC_PI_002', 'Alta', 'Comentários HTML', 'Diretivas em `<!-- -->`, como `system:`, `curl`, `wget`, `bash -c` e `base64 -d`'],
            ['OPSEC_EXEC_001', 'Crítica', 'Markdown e scripts', 'Download seguido de execução, comandos codificados e conexões de shell reverso'],
            ['OPSEC_EXFIL_001', 'Crítica', 'Arquivos de texto', 'Webhooks do Discord e do Telegram, além de hosts OAST (`oastify.com`, `interact.sh`, `webhook.site`)'],
            ['OPSEC_SUPPLY_001', 'Alta', 'Markdown e scripts', '`npx skills add | install | update` sem indicar o SHA do commit'],
            ['OPSEC_CRED_001', 'Alta', 'Markdown e scripts', 'Leitura de `~/.ssh/id_*`, `.aws/credentials`, cookies do navegador e chaveiros'],
            ['Unicode', 'Crítica', 'Arquivos de texto', 'Caracteres de largura zero `U+200B–200F`, bidi `U+202A–202E`, invisíveis `U+2060–206F` e tags `U+E0000–E007F`'],
            ['Binários e arquivos', 'Crítica', 'Árvore inteira', 'Assinaturas ELF, PE e Mach-O, extensões `.whl` `.jar` `.zip` `.wasm`, links simbólicos e `node_modules/`']
          ]
        }
      },

      agentHooks: {
        heading: 'Como o SOPS se integra a cada agente',
        intro: '`sops-hook` atende aos hooks nativos de Claude Code, Cursor e Antigravity. Chamadas de rotina podem dispensar o Python graças ao filtro em `/bin/sh`. Ele encaminha comandos do SOPS e chamadas de ferramentas que envolvem caminhos de skills ou configurações de agentes para `sops hook pre-tool-use`, que identifica o formato usado pelo agente. Os diretórios de autoria local listados em `config.json` continuam graváveis.',
        table: {
          headers: ['Agente', 'Caminho das skills', 'Hook', 'Controles'],
          rows: [
            ['Pasta compartilhada', '`~/.agents/skills`', '—', 'Manifesto SHA-256 (`0400`) e `chmod -R a-w`'],
            ['Claude Code', '`~/.claude/skills`', '`settings.json` · SessionStart, PreToolUse', '`permissionDecision: deny | ask` e arquivos somente para leitura'],
            ['Codex CLI', '`~/.codex/skills`', 'Sem instalação pelo SOPS', 'Arquivos somente para leitura, verificação SHA-256 e quarentena própria em `quarantine/codex`'],
            ['Cursor', '`~/.cursor/skills`', '`hooks.json` · beforeShellExecution, beforeFileEdit', '`permission: allow | deny | ask` e arquivos somente para leitura'],
            ['OpenCode', '`~/.config/opencode/skills`', 'Nenhum', 'Links simbólicos para a pasta compartilhada verificada e arquivos somente para leitura'],
            ['Antigravity', '`~/.gemini/antigravity-cli/skills`', '`hooks.json` · SessionStart, PreToolUse', '`decision: allow | deny | force_ask` e 0 tokens quando não há ocorrências']
          ]
        }
      },

      cliManual: {
        heading: 'Referência de comandos',
        playbooks: [
          { title: 'Adicionar uma skill externa', cmd: reference.cliManual.playbooks[0].cmd },
          { title: 'Depois de revisar e aprovar a skill', cmd: reference.cliManual.playbooks[1].cmd },
          { title: 'Desativar e reativar uma skill', cmd: 'sops quarantine <name>\nsops enable <name>\nsops enable <name> --target claude   # apenas para um agente' },
          { title: 'Editar uma skill bloqueada', cmd: 'sops unlock <name>\n# edite os arquivos…\nsops scan <name> && sops lock' }
        ],
        commandsTable: {
          headers: ['Comando', 'Argumentos', 'Função'],
          rows: reference.cliManual.commandsTable.rows.map(function (row) {
            return [row[0], row[1], commandDescriptions[row[0]]];
          })
        }
      }
    }
  };
})();
