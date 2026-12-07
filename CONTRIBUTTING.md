---

### 2. `CONTRIBUTING.md`

```markdown
# Guia de Contribuição e Fluxo Git

Para manter o trabalho independente entre os quatro integrantes e evitar conflitos de *merge*, seguimos as regras abaixo[cite: 2, 15, 16]:

## Branches e tags

* `main`: deve permanecer sempre funcional[cite: 2, 16].
* `blocol-motor`: desenvolvimento do Bloco 1 (`src/engine/`)[cite: 2, 14].
* `bloco2-cor`: desenvolvimento do Bloco 2 (`src/color/`)[cite: 2, 14].
* `bloco3-ui`: desenvolvimento do Bloco 3 (`src/ui/`)[cite: 2, 14].
* `bloco4-entrada-medicao`: desenvolvimento do Bloco 4 (`src/input/`, `src/metrics/`, `tools/`, `assets/test-images/`, `tests/`, `results/`, documentação do repositório)[cite: 2, 13, 14].

Tags principais do ciclo:
* `shared-v1`: criada no Dia 0 após o contrato em `src/shared/` (`constants.js` e `store.js`) ficar pronto[cite: 2, 5, 15].
* `shared-v2`: criada caso a equipe aprove alterações posteriores no contrato compartilhado[cite: 2, 16].
* `blocos-prontos`: marca a conclusão dos testes isolados de cada bloco antes da costura[cite: 14, 15].
* `v0.9-integrado`: pós-costura de integração em `src/main.js` e `index.html`[cite: 15].
* `v1.0-entrega`: congelamento da versão final antes da entrega[cite: 15].

## Regras de ouro

1. **Contrato congelado (`src/shared/`):** cada bloco importa apenas de `src/shared/` de fora da sua própria pasta[cite: 2, 14]. Mudanças em `src/shared/constants.js` ou `src/shared/store.js` exigem consenso da equipe, aviso a todos os donos de bloco e criação de `shared-v2`[cite: 2, 16].
2. **Isolamento de pastas:** cada integrante edita apenas a sua própria pasta[cite: 2, 16]. Dependências externas entram por parâmetro nas funções de criação (injeção de dependências)[cite: 2, 14].
3. **Pull Requests pequenos:** abra PRs curtos e objetivos para a `main` com revisão de outro integrante do grupo[cite: 14, 16].