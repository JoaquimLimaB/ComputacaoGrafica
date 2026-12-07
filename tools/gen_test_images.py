#!/usr/bin/env python3
"""
Gerador de imagens de teste e manifest.json para o Bloco 4.
Gera 6 cenários críticos de acessibilidade visual nas resoluções HD (1280x720)
e Full HD (1920x1080), sem utilizar placas de Ishihara.
"""

import json
import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

# Diretório de saída relativo à raiz do repositório
ROOT_DIR = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT_DIR / "assets" / "test-images"

RESOLUTIONS = {
    "hd": (1280, 720),
    "fullhd": (1920, 1080),
}


def get_font(size: int):
    """Tenta carregar uma fonte TrueType padrão ou usa a fonte bitmap de fallback."""
    candidates = [
        "DejaVuSans.ttf",
        "Arial.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "C:/Windows/Fonts/arial.ttf",
    ]
    for path in candidates:
        try:
            return ImageFont.truetype(path, size=size)
        except OSError:
            continue
    return ImageFont.load_default()


def jet_colormap(t: float) -> tuple[int, int, int]:
    """Mapeia t in [0, 1] para escala de cores tipo 'jet'."""
    t = max(0.0, min(1.0, t))
    r = int(255 * max(0.0, min(1.0, 1.5 - abs(4.0 * t - 3.0))))
    g = int(255 * max(0.0, min(1.0, 1.5 - abs(4.0 * t - 2.0))))
    b = int(255 * max(0.0, min(1.0, 1.5 - abs(4.0 * t - 1.0))))
    return (r, g, b)


def draw_line_chart(w: int, h: int) -> Image.Image:
    """(a) Gráfico de linhas vermelha, verde e laranja sobre fundo claro."""
    img = Image.new("RGB", (w, h), (248, 250, 252))
    draw = ImageDraw.Draw(img)
    font_title = get_font(int(h * 0.036))
    font_label = get_font(int(h * 0.022))

    margin_l, margin_r = int(w * 0.10), int(w * 0.06)
    margin_t, margin_b = int(h * 0.14), int(h * 0.14)
    plot_w = w - margin_l - margin_r
    plot_h = h - margin_t - margin_b

    draw.text(
        (margin_l, int(h * 0.04)),
        "Desempenho Mensal por Região (Linhas Vermelha, Verde e Laranja)",
        fill=(15, 23, 42),
        font=font_title,
    )

    # Grade e eixos
    for i in range(6):
        y = margin_t + int(plot_h * i / 5)
        draw.line([(margin_l, y), (margin_l + plot_w, y)], fill=(203, 213, 225), width=2)
    draw.line([(margin_l, margin_t), (margin_l, margin_t + plot_h)], fill=(51, 65, 85), width=3)
    draw.line(
        [(margin_l, margin_t + plot_h), (margin_l + plot_w, margin_t + plot_h)],
        fill=(51, 65, 85),
        width=3,
    )

    series = [
        ("Série A (Vermelho)", (220, 38, 38), [0.22, 0.35, 0.30, 0.52, 0.48, 0.68, 0.62, 0.85, 0.78, 0.92]),
        ("Série B (Verde)", (22, 163, 74), [0.75, 0.65, 0.70, 0.48, 0.55, 0.38, 0.44, 0.28, 0.34, 0.20]),
        ("Série C (Laranja)", (234, 88, 12), [0.40, 0.46, 0.58, 0.55, 0.72, 0.66, 0.80, 0.74, 0.88, 0.84]),
    ]

    line_width = max(4, int(w * 0.004))
    radius = max(6, int(w * 0.006))

    for idx, (label, color, vals) in enumerate(series):
        pts = []
        for i, v in enumerate(vals):
            x = margin_l + int(plot_w * i / (len(vals) - 1))
            y = margin_t + int(plot_h * (1.0 - v))
            pts.append((x, y))
        draw.line(pts, fill=color, width=line_width)
        for px, py in pts:
            draw.ellipse((px - radius, py - radius, px + radius, py + radius), fill=color)

        # Legenda
        lx = margin_l + idx * int(w * 0.25)
        ly = h - int(margin_b * 0.55)
        draw.rectangle((lx, ly, lx + 28, ly + 18), fill=color)
        draw.text((lx + 38, ly - 2), label, fill=(30, 41, 59), font=font_label)

    return img


def draw_heatmap_jet(w: int, h: int) -> Image.Image:
    """(b) Mapa de calor bidimensional com escala tipo 'jet' e barra de referência."""
    img = Image.new("RGB", (w, h), (15, 23, 42))
    draw = ImageDraw.Draw(img)
    font_title = get_font(int(h * 0.035))
    font_label = get_font(int(h * 0.022))

    margin_l, margin_t = int(w * 0.08), int(h * 0.14)
    map_w, map_h = int(w * 0.72), int(h * 0.76)

    draw.text(
        (margin_l, int(h * 0.04)),
        "Mapa de Calor Térmico — Escala Jet",
        fill=(248, 250, 252),
        font=font_title,
    )

    # Renderiza em grade reduzida e redimensiona suavemente para ser rápido em Python puro
    grid_w, grid_h = 320, 180
    patch = Image.new("RGB", (grid_w, grid_h))
    px = patch.load()

    for gy in range(grid_h):
        ny = gy / (grid_h - 1)
        for gx in range(grid_w):
            nx = gx / (grid_w - 1)
            # Soma de gaussianas + ondas suaves para simular distribuição térmica
            g1 = math.exp(-((nx - 0.30) ** 2 + (ny - 0.35) ** 2) / 0.035)
            g2 = 0.85 * math.exp(-((nx - 0.72) ** 2 + (ny - 0.65) ** 2) / 0.045)
            g3 = 0.60 * math.exp(-((nx - 0.55) ** 2 + (ny - 0.25) ** 2) / 0.025)
            wave = 0.12 * math.sin(nx * 10.0) * math.cos(ny * 8.0)
            val = max(0.0, min(1.0, g1 + g2 + g3 + wave))
            px[gx, gy] = jet_colormap(val)

    patch = patch.resize((map_w, map_h), Image.Resampling.BILINEAR)
    img.paste(patch, (margin_l, margin_t))
    draw.rectangle((margin_l, margin_t, margin_l + map_w, margin_t + map_h), outline=(226, 232, 240), width=2)

    # Barra de escala Jet à direita
    bar_x = margin_l + map_w + int(w * 0.05)
    bar_w = int(w * 0.035)
    for y in range(map_h):
        t = 1.0 - (y / max(1, map_h - 1))
        draw.line([(bar_x, margin_t + y), (bar_x + bar_w, margin_t + y)], fill=jet_colormap(t))
    draw.rectangle((bar_x, margin_t, bar_x + bar_w, margin_t + map_h), outline=(226, 232, 240), width=2)

    for label, frac in [("100 °C (Máx)", 0.0), ("50 °C (Méd)", 0.5), ("0 °C (Mín)", 1.0)]:
        ly = margin_t + int(map_h * frac) - 10
        draw.text((bar_x + bar_w + 14, ly), label, fill=(241, 245, 249), font=font_label)

    return img


def draw_metro_map(w: int, h: int) -> Image.Image:
    """(c) Mapa de metrô fictício com linhas vermelha e verde cruzando-se."""
    img = Image.new("RGB", (w, h), (241, 245, 249))
    draw = ImageDraw.Draw(img)
    font_title = get_font(int(h * 0.036))
    font_station = get_font(int(h * 0.021))

    draw.text(
        (int(w * 0.06), int(h * 0.04)),
        "Rede Metroviária — Integração Linha Vermelha & Linha Verde",
        fill=(15, 23, 42),
        font=font_title,
    )

    # Coordenadas normalizadas das estações
    red_pts = [
        (0.10, 0.78, "Estação Oeste"),
        (0.28, 0.62, "Parque Central"),
        (0.50, 0.50, "Sé / Integração"),
        (0.72, 0.36, "Vila Nova"),
        (0.90, 0.22, "Terminal Leste"),
    ]
    green_pts = [
        (0.14, 0.24, "Jardim Norte"),
        (0.32, 0.38, "Universidade"),
        (0.50, 0.50, "Sé / Integração"),
        (0.68, 0.66, "Mercado Sul"),
        (0.86, 0.80, "Porto"),
    ]

    track_w = max(10, int(w * 0.011))
    st_r = max(9, int(w * 0.009))

    red_xy = [(int(w * x), int(h * y)) for x, y, _ in red_pts]
    green_xy = [(int(w * x), int(h * y)) for x, y, _ in green_pts]

    draw.line(red_xy, fill=(220, 38, 38), width=track_w)
    draw.line(green_xy, fill=(22, 163, 74), width=track_w)

    for (x, y), (_, _, name) in zip(red_xy, red_pts):
        draw.ellipse((x - st_r, y - st_r, x + st_r, y + st_r), fill=(255, 255, 255), outline=(15, 23, 42), width=3)
        draw.text((x + st_r + 8, y - 24), name, fill=(15, 23, 42), font=font_station)

    for (x, y), (_, _, name) in zip(green_xy, green_pts):
        if "Integração" in name:
            continue
        draw.ellipse((x - st_r, y - st_r, x + st_r, y + st_r), fill=(255, 255, 255), outline=(15, 23, 42), width=3)
        draw.text((x + st_r + 8, y + 6), name, fill=(15, 23, 42), font=font_station)

    # Legenda inferior
    ly = int(h * 0.90)
    draw.rectangle((int(w * 0.06), ly, int(w * 0.11), ly + 16), fill=(220, 38, 38))
    draw.text((int(w * 0.12), ly - 4), "Linha 1 — Vermelha", fill=(15, 23, 42), font=font_station)
    draw.rectangle((int(w * 0.34), ly, int(w * 0.39), ly + 16), fill=(22, 163, 74))
    draw.text((int(w * 0.40), ly - 4), "Linha 2 — Verde", fill=(15, 23, 42), font=font_station)

    return img


def draw_bar_chart(w: int, h: int) -> Image.Image:
    """(d) Gráfico de barras agrupadas com cores de alto risco de confusão."""
    img = Image.new("RGB", (w, h), (255, 255, 255))
    draw = ImageDraw.Draw(img)
    font_title = get_font(int(h * 0.036))
    font_label = get_font(int(h * 0.022))

    margin_l, margin_r = int(w * 0.10), int(w * 0.08)
    margin_t, margin_b = int(h * 0.15), int(h * 0.16)
    plot_w = w - margin_l - margin_r
    plot_h = h - margin_t - margin_b

    draw.text(
        (margin_l, int(h * 0.04)),
        "Comparativo Trimestral — Receita vs. Custo Operacional",
        fill=(15, 23, 42),
        font=font_title,
    )

    for i in range(6):
        y = margin_t + int(plot_h * i / 5)
        draw.line([(margin_l, y), (margin_l + plot_w, y)], fill=(226, 232, 240), width=2)

    categories = ["Q1", "Q2", "Q3", "Q4"]
    vals_green = [0.62, 0.78, 0.70, 0.90]
    vals_red = [0.55, 0.64, 0.68, 0.72]
    vals_olive = [0.45, 0.52, 0.60, 0.65]

    group_w = plot_w // len(categories)
    bar_w = int(group_w * 0.22)

    for idx, cat in enumerate(categories):
        gx = margin_l + idx * group_w + int(group_w * 0.14)
        bars = [
            (vals_green[idx], (34, 197, 94)),
            (vals_red[idx], (239, 68, 68)),
            (vals_olive[idx], (132, 148, 52)),
        ]
        for b_i, (val, color) in enumerate(bars):
            bx0 = gx + b_i * (bar_w + 6)
            bx1 = bx0 + bar_w
            by1 = margin_t + plot_h
            by0 = by1 - int(plot_h * val)
            draw.rectangle((bx0, by0, bx1, by1), fill=color)

        draw.text((gx + bar_w, margin_t + plot_h + 14), cat, fill=(30, 41, 59), font=font_label)

    # Legenda
    legend_items = [
        ("Meta Atingida (Verde)", (34, 197, 94)),
        ("Alerta Crítico (Vermelho)", (239, 68, 68)),
        ("Em Revisão (Verde-Oliva)", (132, 148, 52)),
    ]
    for i, (text, color) in enumerate(legend_items):
        lx = margin_l + i * int(w * 0.27)
        ly = h - int(margin_b * 0.45)
        draw.rectangle((lx, ly, lx + 26, ly + 18), fill=color)
        draw.text((lx + 34, ly - 2), text, fill=(30, 41, 59), font=font_label)

    return img


def draw_low_contrast_text(w: int, h: int) -> Image.Image:
    """(e) Texto pequeno e médio sobre fundos de baixo contraste para teste de baixa visão."""
    img = Image.new("RGB", (w, h), (226, 230, 235))
    draw = ImageDraw.Draw(img)

    font_header = get_font(int(h * 0.034))
    font_med = get_font(int(h * 0.024))
    font_small = get_font(int(h * 0.017))
    font_tiny = get_font(int(h * 0.013))

    draw.text(
        (int(w * 0.06), int(h * 0.05)),
        "Teste de Legibilidade Tipográfica e Baixo Contraste",
        fill=(71, 85, 105),
        font=font_header,
    )

    blocks = [
        ((214, 219, 224), (148, 156, 165), "Bloco 1 — Contraste Reduzido (Cinza sobre Cinza Claro)"),
        ((232, 224, 212), (178, 164, 144), "Bloco 2 — Tom Sépia / Simulação de Catarata"),
        ((210, 226, 216), (134, 168, 146), "Bloco 3 — Verde Suave sobre Fundo Pastel"),
    ]

    sample_paragraph = (
        "A perda de nitidez óptica e a redução de contraste dificultam a leitura de rótulos pequenos, "
        "bulas, legendas de gráficos e interfaces sem ajuste adequado de luminância e crominância."
    )

    box_w = int(w * 0.88)
    box_h = int(h * 0.23)
    start_x = int(w * 0.06)

    for idx, (bg, fg, heading) in enumerate(blocks):
        y0 = int(h * 0.14) + idx * (box_h + int(h * 0.04))
        draw.rounded_rectangle((start_x, y0, start_x + box_w, y0 + box_h), radius=12, fill=bg)
        draw.text((start_x + 24, y0 + 16), heading, fill=fg, font=font_med)
        draw.text((start_x + 24, y0 + 56), f"[Texto Médio] {sample_paragraph}", fill=fg, font=font_small)
        draw.text((start_x + 24, y0 + 96), f"[Texto Pequeno] {sample_paragraph}", fill=fg, font=font_tiny)

    return img


def draw_rgb_ramp(w: int, h: int) -> Image.Image:
    """(f) Rampa RGB contínua e faixas de cores primárias, secundárias e escala de cinza."""
    img = Image.new("RGB", (w, h), (0, 0, 0))
    px = img.load()

    bands = 6
    band_h = h // bands

    for y in range(h):
        band = min(bands - 1, y // band_h)
        for x in range(w):
            t = x / max(1, w - 1)
            v = int(round(t * 255))
            if band == 0:
                px[x, y] = (v, 0, 0)          # Rampa Vermelha
            elif band == 1:
                px[x, y] = (0, v, 0)          # Rampa Verde
            elif band == 2:
                px[x, y] = (0, 0, v)          # Rampa Azul
            elif band == 3:
                px[x, y] = (v, v, 0)          # Rampa Amarela (R+G)
            elif band == 4:
                px[x, y] = (v, 0, v)          # Rampa Magenta (R+B)
            else:
                px[x, y] = (v, v, v)          # Escala de Cinza (sanidade)

    return img


SCENES = [
    ("grafico_linhas", "Gráfico de linhas vermelha, verde e laranja", draw_line_chart),
    ("mapa_calor_jet", "Mapa de calor com escala tipo jet", draw_heatmap_jet),
    ("mapa_metro", "Mapa de metrô fictício com linhas vermelha e verde", draw_metro_map),
    ("grafico_barras", "Gráfico de barras", draw_bar_chart),
    ("texto_baixo_contraste", "Texto pequeno sobre fundo de baixo contraste", draw_low_contrast_text),
    ("rampa_rgb", "Rampa RGB e escala de cinza", draw_rgb_ramp),
]


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    manifest = {
        "version": 1,
        "resolutions": {k: list(v) for k, v in RESOLUTIONS.items()},
        "images": [],
    }

    for res_key, (w, h) in RESOLUTIONS.items():
        for slug, description, generator in SCENES:
            filename = f"{slug}_{w}x{h}.png"
            filepath = OUT_DIR / filename
            img = generator(w, h)
            img.save(filepath, format="PNG", optimize=True)
            manifest["images"].append(
                {
                    "name": filename,
                    "scene": slug,
                    "description": description,
                    "resolution": res_key,
                    "width": w,
                    "height": h,
                }
            )
            print(f"[OK] {filepath}")

    manifest_path = OUT_DIR / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"[OK] Manifesto salvo em: {manifest_path}")


if __name__ == "__main__":
    main()