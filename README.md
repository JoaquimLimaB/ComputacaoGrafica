# Assistente Visual para Daltonismo e Baixa Visão em Tempo Real (GPU)

Projeto desenvolvido para a avaliação P3 de **Fundamentos de Computação Gráfica**, estruturado em quatro blocos independentes (`src/engine/`, `src/color/`, `src/ui/` e `src/input/` + `src/metrics/`) ligados na etapa de integração via `src/main.js` e `src/shared/`[cite: 2, 3, 4, 15].

## Como executar localmente

A utilização da API de *webcam* e do carregamento de recursos via `fetch` exige origem em `http://localhost` ou `https`[cite: 5, 16].

1. Clonar o repositório:
   ```bash
   git clone <url-do-repositorio>
   cd assistente-visao-gpu
