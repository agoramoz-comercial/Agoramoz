import type { EspecSkill } from './gerador';

/**
 * SKL-MOD-01 — Pontos de partida. Só estrutura e regras de trabalho da casa:
 * nenhum preço, cliente ou número inventado (cada um preenche os seus).
 */
export const MODELOS_SKILL: readonly { id: string; nome: string; espec: EspecSkill }[] = [
  {
    id: 'formulario-estrategico',
    nome: 'Formulário estratégico (nível 1)',
    espec: {
      nome: 'formulario-estrategico',
      titulo: 'Formulário estratégico',
      descricao: 'Desenha um questionário de diagnóstico estratégico com perguntas fechadas, pronto a importar nos Inquéritos AGORAMOZ.',
      quando: 'o utilizador pede um formulário, questionário, inquérito ou diagnóstico para clientes ou equipa',
      nivel: 1,
      instrucoes:
        'Comece por confirmar o objectivo de decisão (o que vamos decidir com as respostas) e o público. Cada pergunta tem de servir essa decisão. Prefira escolha única, escolha múltipla e escalas de 1 a 5; texto livre no máximo uma vez, no fim.',
      passos: [
        'Escrever o objectivo de decisão numa frase.',
        'Dividir em 3 a 5 secções (situação, prioridades, recursos, obstáculos, próximos passos).',
        'Escrever 2 a 4 perguntas fechadas por secção, com opções mutuamente exclusivas.',
        'Marcar como obrigatórias só as que alimentam a decisão.',
        'Devolver no formato de texto: «Secção N: …», perguntas numeradas, opções em «a)», «b)».',
      ],
      regras: [
        'Nunca pedir dados pessoais que não sejam necessários.',
        'Não usar perguntas duplas («X e Y?»).',
        'Não inventar estatísticas no texto de introdução.',
      ],
      exemplos: 'Pedido: «formulário para PMEs de Maputo sobre digitalização»\nSaída: 4 secções, 12 perguntas fechadas, 1 aberta no fim.',
      referencias: [],
      scripts: [],
      modelos: [],
      globs: '',
    },
  },
  {
    id: 'proposta-comercial',
    nome: 'Proposta comercial (nível 2)',
    espec: {
      nome: 'proposta-comercial',
      titulo: 'Proposta comercial AGORAMOZ',
      descricao: 'Redige propostas comerciais com a estrutura e o tom AGORAMOZ: problema, solução, fases, investimento e próximos passos.',
      quando: 'o utilizador pede uma proposta, cotação, orçamento ou resposta a concurso',
      nivel: 2,
      instrucoes:
        'Leia references/estrutura.md antes de escrever. Use só números fornecidos pelo utilizador ou pelo CRM; o que faltar fica marcado [A CONFIRMAR]. Verifique a aritmética de todas as somas.',
      passos: [
        'Recolher cliente, problema, âmbito, prazo e orçamento.',
        'Seguir a estrutura de references/estrutura.md.',
        'Verificar somas e datas.',
        'Listar o que falta confirmar.',
      ],
      regras: ['Nunca inventar clientes, referências ou preços.', 'Contactos: comercial@agoramoz.com.', 'Valores em MZN com espaço de milhar.'],
      exemplos: '',
      referencias: [
        {
          nome: 'estrutura.md',
          conteudo:
            '# Estrutura da proposta\n\n1. Capa\n2. Carta ao cliente\n3. Sumário executivo\n4. Contexto e problema\n5. Solução\n6. Plano e fases\n7. Investimento e condições\n8. Próximos passos\n9. Contracapa com contactos\n',
        },
      ],
      scripts: [],
      modelos: [],
      globs: '',
    },
  },
  {
    id: 'auditoria-codigo',
    nome: 'Auditoria de código (nível 3)',
    espec: {
      nome: 'auditoria-codigo',
      titulo: 'Auditoria rápida de repositório',
      descricao: 'Audita um repositório: estrutura, segredos expostos e scripts de teste, com relatório de achados por gravidade.',
      quando: 'o utilizador pede para auditar, rever ou avaliar a qualidade de um projecto de software',
      nivel: 3,
      instrucoes: 'Corra scripts/inventario.sh na raiz do projecto e use o resultado como evidência. Cada achado leva ficheiro, linha e gravidade.',
      passos: [
        'Correr scripts/inventario.sh.',
        'Ler o README e os ficheiros de configuração.',
        'Classificar achados: crítico, alto, médio, baixo.',
        'Preencher assets/relatorio.md.',
      ],
      regras: [
        'Não executar comandos destrutivos.',
        'Não copiar segredos para o relatório: indicar só o ficheiro.',
        'Achado heurístico só conta depois de confirmado.',
      ],
      exemplos: '',
      referencias: [
        {
          nome: 'gravidade.md',
          conteudo:
            '# Gravidade\n\n- Crítico: dados ou dinheiro em risco agora.\n- Alto: falha provável em produção.\n- Médio: dívida técnica com impacto.\n- Baixo: estilo e limpeza.\n',
        },
      ],
      scripts: [
        {
          nome: 'inventario.sh',
          conteudo:
            '#!/usr/bin/env bash\nset -euo pipefail\necho "## Ficheiros por extensão"\nfind . -type f -not -path "./node_modules/*" -not -path "./.git/*" | sed -E "s/.*\\.([^./]+)$/\\1/" | sort | uniq -c | sort -rn | head -20\necho "## Possíveis segredos"\ngrep -rIlE "(api[_-]?key|secret|password)\\s*[:=]" --exclude-dir={node_modules,.git} . | head -20 || true\n',
        },
      ],
      modelos: [
        {
          nome: 'relatorio.md',
          conteudo: '# Auditoria — <projecto>\n\n## Resumo\n\n## Achados\n\n| Gravidade | Ficheiro | Descrição | Correcção |\n|---|---|---|---|\n',
        },
      ],
      globs: '',
    },
  },
];
