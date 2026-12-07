# Checklist de QA e Validação de Integração

## 1. Preparação no laboratório (antes de 10/12)

* [ ] Servidor local ativo (`python -m http.server 8000` em `http://localhost:8000`)[cite: 5, 14].
* [ ] Permissão de acesso à webcam testada no navegador do laboratório[cite: 14].
* [ ] Fallback automático para imagem de teste verificado quando a webcam falha ou é negada.
* [ ] GPU integrada / dedicada identificada corretamente via `WEBGL_debug_renderer_info` no benchmark e no CSV[cite: 8, 14].

## 2. Matriz de testes funcionais (costura e protótipo)

Testar as combinações críticas entre:
* **Navegadores:** Chrome, Edge, Firefox[cite: 14].
* **Resoluções:** HD (`1280x720`) e Full HD (`1920x1080`)[cite: 5, 14].
* **Fontes:** `webcam` e `image` (imagens de teste do `manifest.json`, upload por arquivo e arrastar e soltar)[cite: 5, 13, 14].
* **Deficiências:** `protan`, `deutan`, `tritan`[cite: 5, 14].
* **Modos de visualização:** `split3`, `original`, `sim`, `corr` (além de `lowVision.enabled` e backend `gpu` vs. `cpu`)[cite: 5, 14].

### Verificações obrigatórias

* [ ] Troca de fonte (`webcam` <-> imagem de teste <-> upload/drag-and-drop) sem recarregar a página[cite: 14].
* [ ] Divisores interativos (`split3`) sem saltos, sem cruzamento (`a < b - 0.05`) e funcionais em mouse/toque[cite: 11, 12].
* [ ] Inspetor de pixel exibe `[r, g, b]` de original, simulada e corrigida sob o cursor e oculta ao sair do canvas[cite: 6, 11, 12].
* [ ] Caminho CPU renderiza em painel único com aviso claro da limitação na interface[cite: 14].
* [ ] Equivalência numérica GPU vs. CPU dentro da tolerância (`<= 2/255` por canal)[cite: 10, 15].
* [ ] Benchmark executa em laço síncrono com `finish()` (sem ficar preso a 60 FPS pelo `rAF`) e exporta CSV válido[cite: 14, 16].
* [ ] Métrica de recuperação de contraste (`computeContrastRecovery`) gera $\Delta E$ antes/depois e recuperação percentual em CIELAB[cite: 14].

## 3. Registro de falhas

* Toda falha encontrada deve ser aberta como **Issue** no repositório com rótulo identificando o bloco responsável (`bloco-1`, `bloco-2`, `bloco-3`, `bloco-4` ou `integracao`) e corrigida pelo dono do bloco correspondente[cite: 14, 15].