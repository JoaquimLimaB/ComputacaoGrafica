# Bloco 2 — Notas de Matemática (base para o artigo)

Este documento registra, em ordem, todas as transformações matemáticas
usadas no pipeline de cor do Bloco 2 (simulação de daltonismo,
daltonização, blur e composição), com a fonte de cada constante. A ideia
é que o artigo final (IEEE, até 6 páginas) possa reaproveitar direto a
seção "Fundamentação matemática" a partir daqui, e que qualquer pessoa do
grupo consiga defender essas escolhas na arguição.

Toda a matemática está implementada **duas vezes de propósito**: uma vez
em JavaScript puro (`math/colorMatrices.js`, `math/colorSpace.js`,
`math/cpuFilters.js` — usada pela CPU e pelos testes) e uma vez em GLSL
(`shaders/*.frag` — usada pela GPU). As duas são verificadas como
equivalentes (tolerância ≤ 2/255 por canal) em `tests.html`. Essa
duplicação é exigida pelo contrato do bloco (comparar desempenho
CPU vs. GPU) e serve também como validação cruzada: se as duas
implementações baterem, é forte evidência de que a matemática está certa
dos dois lados.

## 1. Ordem geral do pipeline

Para cada pixel da imagem/vídeo de entrada (em sRGB 8-bit, 0–255):

```
sRGB (0..1)
  → linearizar (remover gamma)                         [colorSpace]
  → RGB linear → LMS                                     (M_RGB_LMS)
  → aplicar matriz de deficiência em LMS                 (M_protan / M_deutan / M_tritan)
  → LMS → RGB linear                                     (M_LMS_RGB)
  → misturar com o original conforme severidade (0..1)   (mix linear)
  → (daltonização, opcional) calcular erro e redistribuir (M_adj)
  → re-aplicar gamma (linear → sRGB)                     [colorSpace]
  → (visão reduzida, opcional) blur gaussiano separável
  → compor (split view / overlay) para exibição
```

Cada etapa é descrita abaixo, com a referência da constante usada e o
arquivo onde ela está implementada.

## 2. sRGB ↔ linear (remover/reaplicar gamma)

A simulação de deficiência de cor precisa ser feita no espaço **linear**
(onde a luz se soma fisicamente), não no sRGB (que já tem uma curva de
gamma aplicada para exibição). Fórmula padrão sRGB (IEC 61966-2-1):

```
linear = c / 12.92                           se c ≤ 0.04045
linear = ((c + 0.055) / 1.055) ^ 2.4         caso contrário

sRGB   = 12.92 · c                           se c ≤ 0.0031308
sRGB   = 1.055 · c^(1/2.4) − 0.055           caso contrário
```

Implementado em `colorSpace.js` (`srgbToLinearScalar`,
`linearToSrgbScalar`) e, de forma idêntica, dentro de cada shader
(`srgbToLinear`/`linearToSrgb` em GLSL). A versão CPU usa uma **LUT de
256 entradas** pré-calculada (`SRGB_TO_LINEAR_LUT`) para não chamar
`Math.pow` por pixel — otimização relevante para a comparação de
desempenho CPU × GPU que o bloco precisa reportar.

## 3. RGB linear ↔ LMS (espaço dos cones da retina)

A deficiência de cor acontece no espaço dos cones **L** (longo/vermelho),
**M** (médio/verde) e **S** (curto/azul). Por isso, antes de simular
qualquer dicromacia, convertemos para esse espaço:

```
RGB_TO_LMS =
| 17.8824    43.5161    4.11935 |
|  3.45565   27.1554    3.86714 |
|  0.0299566  0.184309  1.46709 |

LMS_TO_RGB = RGB_TO_LMS⁻¹ =
|  0.0809444  −0.130504   0.116721  |
| −0.0102485   0.0540193 −0.113615  |
| −0.000365297 −0.00412161 0.693511 |
```

**Fonte:** conjunto de coeficientes amplamente usado em implementações de
simulação de daltonismo de código aberto (linhagem Vischeck / Colorblind
Web Page), derivado dos experimentos de Brettel, Viénot & Mollon (1997) e
Viénot, Brettel & Mollon (1999) sobre confusão de cores em dicromatas.

> **Nota para o artigo:** este conjunto de matrizes é o mais comum na
> prática (e o que o guia do professor cita como válido), mas não é o
> único. A alternativa mais rigorosa fisiologicamente é **Machado,
> Oliveira & Fernandes (2009)**, que modela a severidade de forma não
> linear (uma matriz por grau de severidade, em vez de um "mix" linear
> entre original e simulado). Mantivemos a referência completa em
> `MACHADO_2009_REFERENCE` (`colorMatrices.js`) para o grupo decidir, na
> escrita do artigo, se vale a pena citar como trabalho relacionado ou
> implementar como segundo modelo de comparação — não é um requisito do
> "pronto quando" deste bloco, é um possível extra.

## 4. Matrizes de deficiência (aplicadas em LMS)

Cada tipo de dicromacia "perde" a resposta de um cone. Simulamos isso
projetando a cor sobre o plano de confusão daquele tipo — ou seja,
reconstruindo o canal do cone ausente a partir dos outros dois, por uma
combinação linear fixa:

```
protan (sem cone L) =        deutan (sem cone M) =        tritan (sem cone S) =
| 0        2.02344  −2.52581 |   | 1        0        0       |   | 1         0        0 |
| 0        1         0       |   | 0.494207 0        1.24827 |   | 0         1        0 |
| 0        0         1       |   | 0        0        1       |   | −0.395913 0.801109 0 |
```

Depois de aplicar essa matriz em LMS, convertemos de volta para RGB
linear (`LMS_TO_RGB`) e misturamos com a cor original conforme a
severidade `s ∈ [0,1]` escolhida pelo usuário:

```
corSimulada = (1 − s) · corOriginal + s · corSimuladaTotal
```

Esse mix é o que permite o slider de severidade no `playground.html`
(0% = sem alteração, 100% = dicromacia completa).

## 5. Daltonização (correção assistiva)

A daltonização não tenta "mostrar a cor certa" — isso é impossível sem
mudar a própria cor. Em vez disso, ela calcula **o que se perdeu** e
redistribui essa informação para canais que a pessoa ainda enxerga bem:

```
erro        = corOriginal_linear − corSimulada_linear
correção    = clamp( corOriginal_linear + M_adj · erro , 0, 1 )
```

onde `M_adj` redistribui o erro apenas para os canais ainda
perceptíveis por aquele tipo de dicromacia:

```
M_adj (protan/deutan) =        M_adj (tritan) =
| 0    0  0 |                  | 1  0  0.7 |
| 0.7  1  0 |                  | 0  1  0.7 |
| 0.7  0  1 |                  | 0  0  0   |
```

Protanopia e deuteranopia reaproveitam a mesma matriz de ajuste porque
ambas envolvem o eixo vermelho–verde; a diferença entre as duas já foi
capturada na etapa de simulação (matriz de deficiência), não na de
correção. Essa é uma simplificação deliberada e documentada — não um
erro de digitação.

## 6. Blur gaussiano separável (apoio para baixa visão)

Para simular/mitigar baixa visão (desfoque), usamos um blur gaussiano
aproximado por um **kernel binomial de 5 taps**, separado em duas
passadas (horizontal e depois vertical) em vez de um kernel 2D cheio:

```
pesos (normalizados) = [1, 4, 6, 4, 1] / 16
```

Isso reduz o custo de O(n²) por pixel para O(2n), importante porque este
é o único filtro do bloco aplicado por cima de um resultado que já veio
de outro FBO (textura intermediária). `cpuFilters.js` também expõe
`blur5x5FullImageData` (kernel 2D completo, 25 taps) **apenas como
referência para comparação** de custo/qualidade — não é o caminho usado
no pipeline real.

## 7. Composição (modo split / overlay)

A composição final (`compose.frag`) não envolve conversão de cor — é
puramente geométrica: decide, para cada pixel da tela, qual das três
texturas (original, simulada, corrigida) mostrar, com uma linha divisória
suavizada por `smoothstep` (para não serrilhar o traço ao mover o
slider). Não há matemática de cor nova aqui, só seleção/blend entre
texturas já prontas.

## 8. Métrica de validação: ΔE (CIE76) em Lab

Para avaliar objetivamente se a daltonização está de fato "recuperando
contraste" (e não só mudando a cor por mudar), convertê-se RGB → XYZ →
Lab (D65) e mede-se a distância euclidiana (ΔE76) entre pares de cores
que o pipeline deveria tornar mais distinguíveis:

```
XYZ = M_linRGB_to_XYZ · RGB_linear        (matriz sRGB primaries, D65)
Lab = CIELAB padrão (f(t) = t^(1/3) se t > (6/29)³, senão t/(3·(6/29)²) + 4/29)
ΔE76 = sqrt(ΔL² + Δa² + Δb²)
```

A matriz `M_LINEAR_RGB_TO_XYZ` e o branco de referência `WHITE_D65` são
os valores padrão de colorimetria para primárias sRGB (IEC 61966-2-1),
já usados em praticamente toda a literatura de conversão de cor. ΔE76 é
a métrica mais simples da família CIE (não é a mais precisa
perceptualmente — isso seria CIEDE2000 — mas o guia do bloco permite
explicitamente usar essa distância simples para comparar cores
confundíveis, e é suficiente para o que este bloco precisa provar).

> **Importante para o artigo:** o Bloco 4 (métricas) implementa sua
> **própria** versão de RGB→Lab, isolada, porque o contrato dos blocos
> proíbe dependência direta entre eles fora do `shared/`. A versão aqui é
> usada só internamente, pela nossa própria suíte de testes
> (`tests.html`), para confirmar que a correção realmente aumenta a
> distância perceptual entre cores antes confundidas.

## 9. A pegadinha do column-major (GLSL)

Todas as matrizes acima estão escritas neste documento e em
`colorMatrices.js` em notação matemática normal — **row-major**
(`matriz[linha][coluna]`), do jeito que qualquer livro de álgebra linear
escreve e do jeito que é natural multiplicar em JavaScript.

O GLSL, porém, constrói `mat3(a, b, c, d, e, f, g, h, i)` preenchendo
**colunas**, não linhas. Se os 9 números forem colados na mesma ordem em
que aparecem na matriz matemática (linha por linha), o resultado é a
**transposta** da matriz pretendida — e como nenhuma dessas matrizes é
simétrica, isso dá uma cor visivelmente errada, não um erro óbvio de
compilação. Essa é a primeira "armadilha comum" citada no guia do
professor para quem mexe com shaders de cor.

Para evitar erro manual de transcrição, os literais `const mat3(...)`
dentro de cada `.frag` **não foram escritos à mão**: foram gerados por
`gen_matrices.js`, que lê as matrizes row-major deste arquivo e as
mesmas que estão em `colorMatrices.js`/`colorSpace.js` e usa
`toGlslColumnMajor()` para produzir a ordem column-major correta, pronta
para colar. A equivalência numérica GPU×CPU validada em `tests.html`
(48/48 — ver seção 10) é, na prática, a prova de que essa conversão foi
feita certa em todos os 4 shaders que usam matrizes (`simulate.frag`,
`daltonize.frag`).

## 10. Validação numérica (o que `tests.html` prova)

`tests.html` compara, para 6 cores conhecidas (vermelho, verde, azul,
cinza médio, branco, preto) × 3 deficiências × 2 filtros (simulação e
daltonização): o resultado do shader real rodando no GPU (lido de volta
de uma textura 4×4 via `gl.readPixels`) contra o espelho em JavaScript
puro (`cpuFilters.js`), com tolerância de **≤ 2/255 por canal** —
diferença de arredondamento esperada entre `float` da GPU e `double` do
JS, não um erro de lógica.

Também confere, separadamente, que cores **cinza/neutras** (4 níveis de
cinza × 3 deficiências) são preservadas pela simulação dentro de ≤ 3/255
— propriedade esperada fisiologicamamente (um cinza neutro não deveria
"vazar" cor s ao passar por uma matriz de deficiência bem formada,
já que cinza ativa os 3 cones igualmente).

Resultado da última execução: **48/48 verificações passaram, 0 erros de
console** — ver `tests.png`.

## 11. Referências

- Brettel, H., Viénot, F., Mollon, J.D. (1997). *Computerized simulation
  of color appearance for dichromats.* JOSA A.
- Viénot, F., Brettel, H., Mollon, J.D. (1999). *Digital video colourmaps
  for checking the legibility of displays by dichromats.* Color Research
  & Application. (origem das matrizes de deficiência/ajuste usadas aqui,
  via a linhagem de implementações de código aberto Vischeck/Colorblind
  Web Page.)
- Machado, G.M., Oliveira, M.M., Fernandes, L.A.F. (2009). *A
  Physiologically-based Model for Simulation of Color Vision
  Deficiency.* IEEE TVCG. (alternativa mais rigorosa, citada como
  trabalho relacionado/possível extra — ver seção 3.)
- IEC 61966-2-1:1999 — especificação sRGB (curva de transferência
  gamma usada na seção 2).
- CIE 15:2004 — especificação CIELAB (seção 8).
