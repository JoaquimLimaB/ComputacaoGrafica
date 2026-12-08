# Assistente Visual para Daltonismo e Baixa Visão em Tempo Real (GPU)

Projeto desenvolvido para a avaliação P3 de **Fundamentos de Computação Gráfica**, estruturado em quatro blocos independentes (`src/engine/`, `src/color/`, `src/ui/` e `src/input/` + `src/metrics/`) ligados na etapa de integração via `src/main.js` e `src/shared/`.

## Como executar localmente

A utilização da API de *webcam* e do carregamento de recursos via `fetch` exige origem em `http://localhost` ou `https`.

1. Clonar o repositório:
   ```bash
   git clone <url-do-repositorio>
   cd assistente-visao-gpu
# Assistente Visual para Daltonismo e Baixa Visão em Tempo Real (GPU)

Aplicação web de processamento digital de imagens acelerada por GPU (**WebGL2** e **GLSL ES 3.00**) desenvolvida para a avaliação **P3** da disciplina **Fundamentos de Computação Gráfica**.

O sistema captura o fluxo ao vivo da webcam ou imagens estáticas (arquivos locais, *drag-and-drop* ou cenas sintéticas de teste) e aplica transformações matemáticas de percepção visual em tempo real, oferecendo:
1. **Modo Simulação:** reproduz como uma pessoa com **Protanopia**, **Deuteranopia**, **Tritanopia** ou **baixa nitidez óptica (catarata/baixa visão)** enxerga a cena.
2. **Modo Daltonização Assistiva:** redistribui o vetor de erro cromático para espectros perceptíveis, restaurando o contraste visual em gráficos, mapas e interfaces.
3. **Comparação Interativa e Benchmarking:** interface *split-screen* com três painéis (*Original | Simulada | Corrigida*), inspetor de pixels em tempo real, caminho de referência na CPU e suíte de avaliação de desempenho (FPS/latência) e recuperação de contraste perceptual ($\Delta E$ CIELAB).

---

## Sumário

- [Fundamentação Matemática](#fundamentação-matemática)
- [Arquitetura Modular (4 Blocos Independentes)](#arquitetura-modular-4-blocos-independentes)
- [Pré-requisitos](#pré-requisitos)
- [Como Executar Localmente](#como-executar-localmente)
- [Demos Isoladas por Bloco](#demos-isoladas-por-bloco)
- [Interface Interativa (Bloco 3)](#interface-interativa-bloco-3)
- [Geração de Imagens de Teste](#geração-de-imagens-de-teste)
- [Benchmark e Métricas](#benchmark-e-métricas)
- [Estrutura de Pastas](#estrutura-de-pastas)
- [Fluxo Git e Convenções](#fluxo-git-e-convenções)

---

## Fundamentação Matemática

O pipeline gráfico opera em espaço linear de cor e aplica transformações matriciais e espaciais no *Fragment Shader*:

* **Linearização sRGB:** conversão de sRGB para RGB linear antes das operações matriciais e reaplicação da curva gama na saída.
* **Transformação de Espaço de Cor ($\text{RGB} \leftrightarrow \text{LMS}$):** multiplicação matricial $3 \times 3$ para converter valores RGB lineares para o espaço fisiológico dos cones da retina humana (Longo, Médio e Curto), atenuando ou zerando a resposta do cone afetado conforme a severidade ($[0, 1]$):
  $$[L, M, S]^T = M_{\text{RGB}\to\text{LMS}} \cdot [R, G, B]^T$$
* **Algoritmo de Daltonização:** cálculo do vetor de erro entre a cor original e a simulada, projetando esse erro nos canais intactos:
  $$C_{\text{corrigida}} = C_{\text{original}} + M_{\text{ajuste}} \cdot (C_{\text{original}} - C_{\text{simulada}})$$
* **Convolução Espacial (Desfoque Gaussiano $5 \times 5$):** filtro separável em duas passadas (horizontal e vertical) com pesos binomiais $[1, 4, 6, 4, 1] / 16$ para simular perda de acuidade visual.
* **Recuperação de Contraste ($\Delta E$ CIE76):** avaliação objetiva da distância perceptual no espaço **CIELAB** antes e depois da daltonização para pares de cores frequentemente confundíveis.

---

## Arquitetura Modular (4 Blocos Independentes)

O projeto é dividido em quatro módulos desacoplados que se comunicam exclusivamente por meio de um **contrato congelado** (`src/shared/`) e **injeção de dependências**, sendo conectados na etapa de integração em `src/main.js`:

| Bloco | Pasta(s) | Responsabilidade Principal |
| :--- | :--- | :--- |
| **Bloco 1** | `src/engine/` | Motor gráfico **WebGL2**: contexto, compilação/cache de *shaders*, *quad* de tela cheia, texturas dinâmicas, FBOs (*ping-pong*) e *pipeline* de renderização. |
| **Bloco 2** | `src/color/` | Núcleo matemático e *shaders* **GLSL** (`fullscreen.vert`, `passthrough.frag`, `simulate.frag`, `daltonize.frag`, `blur.frag`, `compose.frag`) + espelho em JavaScript puro (`cpuFilters.js`). |
| **Bloco 3** | `src/ui/` | Interface interativa: painel de controles, divisores arrastáveis (*mouse*/toque/teclado), HUD de FPS, inspetor de *pixel*, captura de tela (*screenshot*) e persistência de preferências. |
| **Bloco 4** | `src/input/` e `src/metrics/` | Gerenciamento de entrada (*webcam* com *fallback*, *upload*, *drag-and-drop* e imagens de teste), caminho de referência na CPU, *benchmark* síncrono com exportação CSV, cálculo de $\Delta E$ e QA. |

---

## Pré-requisitos

* **Navegador moderno** com suporte a **WebGL2** e **ES Modules** (Chrome, Edge ou Firefox atualizados).
* **Python 3.10+** (utilizado tanto para subir o servidor HTTP local quanto para gerar as imagens de teste).
* **Pillow** (opcional, necessário apenas se desejar regenerar as imagens de teste em `assets/test-images/`).

---

## Como Executar Localmente

A API `getUserMedia` (webcam) e as requisições `fetch` (carregamento de *shaders* e `manifest.json`) exigem que a aplicação seja servida via `http://localhost` ou `https` (não funciona abrindo `file://` diretamente).

1. **Clone o repositório:**
   ```bash
   git clone <url-do-repositorio>
   cd assistente-visao-gpu
   ```

2. **Inicie o servidor HTTP local na raiz do projeto:**
   ```bash
   python -m http.server 8000
   ```

3. **Acesse a aplicação no navegador:**
   ```text
   http://localhost:8000/
   ```

4. **Permissões:** autorize o uso da webcam quando solicitado pelo navegador. Caso não haja câmera disponível ou a permissão seja negada, o sistema alterna automaticamente para uma imagem de teste e exibe um aviso na interface.

---

## Demos Isoladas por Bloco

Cada bloco possui uma página de demonstração independente que funciona sem depender dos demais módulos:

* **Bloco 1 (Motor WebGL2):** `http://localhost:8000/src/engine/demo.html`
* **Bloco 2 (Shaders e Matemática):** `http://localhost:8000/src/color/playground.html` e `http://localhost:8000/src/color/tests.html`
* **Bloco 3 (Interface Interativa):** `http://localhost:8000/src/ui/demo.html`
* **Bloco 4 (Entrada de Vídeo/Imagem):** `http://localhost:8000/src/input/demo.html`
* **Bloco 4 (CPU, Benchmark e Contraste):** `http://localhost:8000/src/metrics/demo.html`

---

## Interface Interativa (Bloco 3)

O Bloco 3 (`src/ui/`) implementa os controles e a apresentação da interface. Ele recebe o elemento raiz, o canvas,
o store compartilhado e os serviços por injeção; não cria o motor WebGL nem acessa diretamente a webcam.

### API e integração

```js
import { createUI } from './src/ui/index.js';

const ui = createUI({ root, canvas, store, services });

ui.reportFrame(deltaMs); // alimentar com o tempo do quadro do motor
ui.extraContainer;       // container para painéis adicionados pela integração
ui.destroy();            // remover listeners e assinaturas ao desmontar
```

`root`, `canvas`, `store` e `services` são obrigatórios. O store deve expor `get()`, `set(patch)` e
`subscribe(callback)`, como `src/shared/store.js`. O canvas precisa estar dentro de um elemento para que os
divisores possam ser posicionados.

Os serviços injetados são síncronos:

```js
const services = {
  listTestImages() {
    return ['nome-da-imagem.png'];
  },
  sampleColors(u, v) {
    return {
      original: [220, 38, 38],
      simulated: [165, 89, 89],
      corrected: [231, 57, 20],
    };
  },
};
```

`sampleColors(u, v)` recebe coordenadas normalizadas entre `0` e `1` e pode retornar `null`. Na integração, o
chamador conecta esses serviços ao gerenciador de fontes e aos filtros; a UI não importa os módulos dos outros
blocos. `reportFrame(deltaMs)` alimenta o HUD com o tempo de quadro. `extraContainer` pode receber, por exemplo,
o painel de benchmark do Bloco 4.

### Controles e interações

Os controles atualizam `source`, `imageName`, `imageFile`, `deficiency`, `severity`, `lowVision`, `viewMode`,
`split`, `resolution`, `backend` e `running` no store. Como o store substitui objetos aninhados por inteiro,
atualizações de `lowVision` devem preservar os campos que não estão sendo alterados.

- A seleção de fonte, imagem de teste e arquivo atualiza o store; a abertura da webcam e o carregamento de imagens
  para o motor pertencem à integração.
- Os divisores da comparação suportam mouse, toque e teclado, e mantêm pelo menos 5% de distância entre si.
  Com um divisor focado, `←`/`→` movem 1%, `Shift` + seta movem 5%, e `Home`/`End` vão aos limites permitidos.
- Ao selecionar CPU enquanto a visualização está em `split3`, a UI seleciona `corr` e oculta os divisores; o HUD
  mostra backend e resolução.
- Atalhos: `1`/`2`/`3` selecionam protanopia/deuteranopia/tritanopia; `V` alterna a visualização; `P` pausa ou
  retoma; `S` salva o canvas em PNG; `F` alterna tela cheia. Eles não são acionados enquanto um campo editável ou
  botão está em foco.
- O inspetor mostra as cores recebidas de `services.sampleColors(u, v)` e desaparece ao sair do canvas.
- Deficiência, severidade, modo e resolução são persistidos em `localStorage` sob a chave
  `assistente-visao-ui-prefs`. Capturas são nomeadas como `print_<deficiencia>_<modo>_<data-hora>.png`.

### Limites da demonstração isolada

A demo do Bloco 3 usa canvas 2D e serviços de `src/ui/mocks.js`, sem depender do motor ou dos shaders. Ela busca as
imagens de teste em `assets/test-images/` e decodifica arquivos selecionados no navegador para exercitar a
pré-visualização. As transformações de cor e o desfoque nessa demo são aproximações locais, não substituem os
filtros do Bloco 2. A opção Webcam não solicita acesso à câmera. O FPS apresentado é baseado nos quadros do
navegador e não mede o desempenho da GPU ou do caminho CPU. A demo não é ferramenta de avaliação clínica.

---

## Geração de Imagens de Teste

O script `tools/gen_test_images.py` gera automaticamente **12 imagens PNG** nas resoluções **HD (`1280x720`)** e **Full HD (`1920x1080`)**, acompanhadas do índice `assets/test-images/manifest.json`:

1. **Gráfico de linhas:** séries em vermelho, verde e laranja.
2. **Mapa de calor (*Jet*):** distribuição térmica contínua com barra de referência.
3. **Mapa de metrô fictício:** cruzamento entre linha vermelha e linha verde.
4. **Gráfico de barras:** categorias em verde, vermelho e verde-oliva.
5. **Texto de baixo contraste:** blocos tipográficos em tamanhos variados para avaliação de nitidez e baixa visão.
6. **Rampa RGB e escala de cinza:** gradientes contínuos das cores primárias, secundárias e neutras.

*(Nota: placas de Ishihara são intencionalmente evitadas por serem material protegido e de caráter diagnóstico clínico).*

Para gerar ou atualizar os arquivos:

```bash
pip install pillow
python tools/gen_test_images.py
```

---

## Benchmark e Métricas

* **Medição GPU vs. CPU:** o módulo `src/metrics/benchmark.js` executa laços síncronos com `performance.now()` (sem limitação de taxa de atualização do `requestAnimationFrame`), incluindo aquecimento (*warmup*) e chamada explícita a `finish()` (`gl.finish()` + leitura de pixel) antes de parar o cronômetro.
* **Exportação CSV:** os resultados (média, desvio padrão, percentil 95 e FPS equivalente em HD e Full HD) são exportados com identificação de máquina, navegador e GPU (`WEBGL_debug_renderer_info`) e armazenados em `results/`.
* **Limitação do modo CPU:** por ser executado em *thread* única de JavaScript sem WebAssembly, o modo CPU renderiza em painel único (sem divisores *split-screen*), limitação sinalizada na interface.

---

## Estrutura de Pastas

```text
assistente-visao-gpu/
├── index.html                  # Página principal da aplicação integrada
├── README.md                   # Documentação geral do projeto
├── CONTRIBUTING.md             # Regras de branches, tags e pull requests
├── .gitignore                  # Arquivos ignorados pelo Git
├── src/
│   ├── main.js                 # Costura de integração entre os 4 blocos
│   ├── shared/                 # Contrato congelado (Dia 0)
│   │   ├── constants.js
│   │   └── store.js
│   ├── engine/                 # [Bloco 1] Motor WebGL2, FBOs e pipeline
│   ├── color/                  # [Bloco 2] Shaders GLSL, matrizes e cpuFilters
│   ├── ui/                     # [Bloco 3] Controles, divisores, HUD e inspetor
│   ├── input/                  # [Bloco 4] Webcam, imageLoader e sourceManager
│   └── metrics/                # [Bloco 4] cpuPath, benchmark, CSV e contraste
├── assets/
│   └── test-images/            # Imagens de teste HD/Full HD e manifest.json
├── tools/
│   └── gen_test_images.py      # Gerador procedural das imagens de teste
├── tests/
│   └── qa-checklist.md         # Matriz de QA para validação e laboratórios
├── results/                    # CSVs coletados de benchmark e contraste
├── docs/                       # Notas matemáticas e documentação de arquitetura
├── article/                    # Reservado para o artigo IEEE
└── slides/                     # Reservado para a apresentação
```

---

## Fluxo Git e Convenções

* **Branches por bloco:** `blocol-motor`, `bloco2-cor`, `bloco3-ui` e `bloco4-entrada-medicao`. Cada integrante edita exclusivamente a pasta do seu bloco e abre *Pull Requests* pequenos para a `main`.
* **Contrato compartilhado (`src/shared/`):** alterações exigem alinhamento entre todos os integrantes e atualização da tag (`shared-v1`, `shared-v2`).
* **Convenções de código:** ES Modules nativos, comentários em português, coordenadas de imagem/tela com origem `(0, 0)` no canto superior esquerdo e canais RGB no intervalo `[0, 255]`.