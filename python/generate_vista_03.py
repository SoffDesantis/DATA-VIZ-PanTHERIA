"""Chapter 03 of the web app: pregnancy length vs babies per birth (Plotly, Python).

What this script does:
1. reads the clean dataset (web/public/data/mammals_clean.json, made by prepare_data.py);
2. builds one Plotly figure for all species and one for each size class;
3. writes a single HTML page (web/public/vista_03_reproduction.html) that the React app
   shows inside an iframe. The page talks to the app with postMessage, so the global
   filters (IUCN category, order, size class) stay in sync.

Run it from the project folder:  python python/generate_vista_03.py
"""

import html
import json
import math
from pathlib import Path

import numpy as np
import pandas as pd
import plotly.graph_objects as go

ROOT_DIR = Path(__file__).resolve().parent.parent
INPUT_JSON = ROOT_DIR / "web" / "public" / "data" / "mammals_clean.json"
OUTPUT_HTML = ROOT_DIR / "web" / "public" / "vista_03_reproduction.html"

# =============================================================================
# COLOURS AND FONTS: the same ones used by the React charts (web/src/index.css)
# =============================================================================
PARCHMENT = "#EFE2C6"      # parchment card, same as the other charts
PLOT_BG = "#FAF7F0"        # plot area, same as Chapter 02
INK = "#14120E"            # text and borders
GRID = "#E2DAC8"           # light grid, same as Chapter 02
GREY = "#7A7A7A"           # LC / NT / VU (not endangered), same grey as Chapter 02
ORANGE_EN = "#C85A17"      # Endangered (EN)
RED_CR = "#992B25"         # Critically Endangered (CR)
YELLOW = "#FFCC00"         # active buttons and filters
WHITE = "#FFFFFF"

FONT_FAMILY = "Libre Baskerville, Cormorant Garamond, Georgia, serif"   # body text
TITLE_FONT = "Cinzel, Georgia, serif"                                   # titles and buttons

X_DOMAIN = (0.9, 2.9)
Y_DOMAIN = (-0.25, 1.3)
QUADRANT_X = 2.0
QUADRANT_Y = math.log10(2)

MASS_CLASSES = [
    ("micro", "< 100 g"),
    ("small", "100 g – 1 kg"),
    ("medium", "1 – 10 kg"),
    ("large", "10 – 100 kg"),
    ("mega", "> 100 kg"),
]

PLOT_GROUPS = [
    ("non-threatened", ["Least Concern", "Near Threatened", "Vulnerable"], GREY, 0.45),
    ("endangered", ["Endangered"], ORANGE_EN, 0.85),
    ("critically-endangered", ["Critically Endangered"], RED_CR, 0.90),
]


def load_species():
    if not INPUT_JSON.exists():
        raise FileNotFoundError(f"Dataset not found: {INPUT_JSON}")
    with INPUT_JSON.open(encoding="utf-8") as source:
        rows = json.load(source)
    if not isinstance(rows, list):
        raise ValueError(f"The dataset must be a list of species: {INPUT_JSON}")

    df = pd.DataFrame(rows)
    required = {"body_mass_g", "gestation_days", "litter_size", "iucn_category"}
    missing = sorted(required.difference(df.columns))
    if missing:
        raise ValueError(f"Missing columns in the dataset: {', '.join(missing)}")

    for column in ("body_mass_g", "gestation_days", "litter_size"):
        df[column] = pd.to_numeric(df[column], errors="coerce")

    df = df[
        df["body_mass_g"].gt(0)
        & df["gestation_days"].gt(0)
        & df["litter_size"].gt(0)
    ].copy()
    df["log_gestation"] = np.log10(df["gestation_days"])
    df["log_litter"] = np.log10(df["litter_size"])
    df["iucn_category"] = df["iucn_category"].fillna("Least Concern").astype(str)
    df["order"] = df.get("order", pd.Series("Unknown", index=df.index)).fillna("Unknown").astype(str)
    df["size_class"] = df.get("size_class", pd.Series(index=df.index, dtype=object)).fillna("")
    # Same rule as the rest of the app: "endangered" = EN + CR only (VU stays grey).
    # Note: the is_threatened column in the JSON also counts VU (IUCN definition used by the model),
    # so we do not use it here.
    df["is_threatened"] = df["iucn_category"].isin(["Endangered", "Critically Endangered"])
    df["common_name"] = df.get("common_name", df["binomial"]).fillna(df["binomial"]).astype(str)
    df["binomial"] = df.get("binomial", pd.Series("Unknown", index=df.index)).fillna("Unknown").astype(str)
    df["display_name"] = np.where(
        df["common_name"] == df["binomial"],
        df["binomial"],
        df["common_name"] + " (" + df["binomial"] + ")",
    )
    df["id"] = df.get("id", pd.Series(np.arange(len(df)), index=df.index)).fillna(-1).astype(int)
    return df.reset_index(drop=True)


def compute_kde(values, min_value, max_value, steps=56):
    clean = np.asarray(values, dtype=float)
    clean = clean[np.isfinite(clean)]
    if clean.size < 3:
        return [], []

    mean = float(clean.mean())
    sd = max(0.08, float(np.sqrt(np.mean((clean - mean) ** 2))))
    bandwidth = 1.06 * sd * clean.size ** -0.2
    points = np.linspace(min_value, max_value, steps + 1)
    densities = np.exp(-0.5 * ((points[:, None] - clean[None, :]) / bandwidth) ** 2).sum(axis=1)
    densities /= clean.size * bandwidth
    peak = float(densities.max())
    if peak <= 0:
        return [], []
    return points.tolist(), (densities / peak).tolist()


def wilson_ci(successes, total, z=1.96):
    if total <= 0:
        return {"pct": 0.0, "low": 0.0, "high": 0.0, "n": 0, "k": 0}
    proportion = successes / total
    z_squared = z * z
    denominator = 1 + z_squared / total
    center = (proportion + z_squared / (2 * total)) / denominator
    half_width = z * math.sqrt(
        (proportion * (1 - proportion) + z_squared / (4 * total)) / total
    ) / denominator
    return {
        "pct": proportion * 100,
        "low": max(0.0, (center - half_width) * 100),
        "high": min(100.0, (center + half_width) * 100),
        "n": total,
        "k": successes,
    }


def deterministic_jitter(seed, scale=0.025):
    value = math.sin((int(seed) + 1) * 12.9898) * 43758.5453
    fraction = value - math.floor(value)
    return (fraction - 0.5) * 2 * scale


def calculate_stats(df):
    inside = df[(df["gestation_days"] >= 100) & (df["litter_size"] <= 2)]
    outside = df[~df.index.isin(inside.index)]
    in_threatened = int(inside["is_threatened"].sum())
    out_threatened = int(outside["is_threatened"].sum())
    inside_ci = wilson_ci(in_threatened, len(inside))
    outside_ci = wilson_ci(out_threatened, len(outside))

    difference = None
    if len(inside) and len(outside):
        p_inside = in_threatened / len(inside)
        p_outside = out_threatened / len(outside)
        difference_pct = (p_inside - p_outside) * 100
        standard_error = math.sqrt(
            p_inside * (1 - p_inside) / len(inside)
            + p_outside * (1 - p_outside) / len(outside)
        ) * 100
        difference = {
            "pct": difference_pct,
            "low": difference_pct - 1.96 * standard_error,
            "high": difference_pct + 1.96 * standard_error,
        }
    return inside_ci, outside_ci, difference


def make_figure(df, size_id):
    if size_id != "ALL":
        df = df[df["size_class"] == size_id].copy()

    non_threatened = df[~df["is_threatened"]]
    threatened = df[df["is_threatened"]]
    figure = go.Figure()

    for group_id, categories, color, opacity in PLOT_GROUPS:
        group = df[df["iucn_category"].isin(categories)]
        if group.empty:
            continue
        y_values = [
            row.log_litter + deterministic_jitter(row.id)
            for row in group.itertuples()
        ]
        customdata = np.column_stack(
            [
                group["common_name"],
                group["binomial"],
                group["body_mass_g"],
                group["gestation_days"],
                group["litter_size"],
                group["iucn_category"],
                group["order"],
                group["size_class"],
            ]
        )
        figure.add_trace(
            go.Scattergl(
                x=group["log_gestation"],
                y=y_values,
                mode="markers",
                name={
                    "non-threatened": "LC / NT / VU (not endangered)",
                    "endangered": "Endangered (EN)",
                    "critically-endangered": "Critically Endangered (CR)",
                }[group_id],
                marker={
                    "color": color,
                    "size": 5.5 if group_id == "non-threatened" else 6.5,
                    "opacity": opacity,
                },
                customdata=customdata,
                selected={"marker": {"opacity": 0.95}},
                unselected={"marker": {"opacity": 0.12 if group_id == "non-threatened" else 0.18}},
                meta={"role": "species-points", "group": group_id},
                hovertemplate=(
                    "<b>%{customdata[0]}</b><br>"
                    "<i>%{customdata[1]}</i><br>"
                    "Mass: %{customdata[2]:,.0f} g<br>"
                    "Pregnancy: %{customdata[3]:.0f} days<br>"
                    "Babies per birth: %{customdata[4]:.1f}<br>"
                    "Status: %{customdata[5]}<extra></extra>"
                ),
            )
        )

    for group, color, name, opacity in [
        (non_threatened, GREY, "LC / NT / VU", 0.9),
        (threatened, RED_CR, "EN / CR", 0.95),
    ]:
        xs, ys = compute_kde(group["log_gestation"], *X_DOMAIN)
        if xs:
            figure.add_trace(
                go.Scatter(
                    x=xs,
                    y=ys,
                    xaxis="x2",
                    yaxis="y2",
                    mode="lines",
                    name=f"Pregnancy distribution · {name}",
                    line={"color": color, "width": 2.2},
                    opacity=opacity,
                    hoverinfo="skip",
                    showlegend=False,
                )
            )

        xs, ys = compute_kde(group["log_litter"], *Y_DOMAIN)
        if xs:
            figure.add_trace(
                go.Scatter(
                    x=ys,
                    y=xs,
                    xaxis="x3",
                    yaxis="y3",
                    mode="lines",
                    name=f"Babies distribution · {name}",
                    line={"color": color, "width": 2.2},
                    opacity=opacity,
                    hoverinfo="skip",
                    showlegend=False,
                )
            )

    inside_ci, outside_ci, difference = calculate_stats(df)
    size_label = "all sizes"
    if size_id != "ALL":
        size_label = next((label for key, label in MASS_CLASSES if key == size_id), size_id)
    if inside_ci["n"] < 15:
        slow_note = (
            f"For {size_label} there are only {inside_ci['n']} species in the slow corner: "
            f"read this result with care."
        )
    elif difference:
        slow_note = (
            f"For {size_label}: in the slow corner (pregnancy ≥ 100 days, ≤ 2 babies) "
            f"{inside_ci['pct']:.1f}% of species are endangered (n = {inside_ci['n']}), "
            f"against {outside_ci['pct']:.1f}% outside it (n = {outside_ci['n']}). "
            f"Difference: {difference['pct']:+.1f} points (95% CI "
            f"{difference['low']:.1f} to {difference['high']:.1f})."
        )
    else:
        slow_note = "Not enough species to compare the two groups."

    figure.add_shape(
        type="rect",
        x0=QUADRANT_X,
        x1=X_DOMAIN[1],
        y0=Y_DOMAIN[0],
        y1=QUADRANT_Y,
        xref="x",
        yref="y",
        fillcolor="rgba(153,43,37,0.06)",
        line={"color": RED_CR, "width": 1.4, "dash": "dash"},
        visible=False,
        layer="below",
    )
    figure.add_annotation(
        x=X_DOMAIN[1] - 0.04,
        y=Y_DOMAIN[0] + 0.04,
        xref="x",
        yref="y",
        text="Slow corner: ≥ 100 days · ≤ 2 babies",
        showarrow=False,
        xanchor="right",
        yanchor="bottom",
        font={"color": RED_CR, "size": 12, "family": TITLE_FONT},
        visible=False,
    )

    figure.update_layout(
        autosize=True,
        height=470,
        margin={"l": 74, "r": 82, "t": 62, "b": 54},
        paper_bgcolor=PLOT_BG,
        hoverlabel={"bgcolor": INK, "bordercolor": YELLOW, "font": {"family": FONT_FAMILY, "color": "#FAF7F0", "size": 12}},
        plot_bgcolor=PLOT_BG,
        font={"family": FONT_FAMILY, "color": INK, "size": 13},
        legend={
            "orientation": "h",
            "x": 0.02,
            "y": 1.12,
            "xanchor": "left",
            "font": {"family": FONT_FAMILY, "size": 12, "color": INK},
            "bgcolor": "rgba(0,0,0,0)",
            "title": {"text": ""},
        },
        xaxis={
            "domain": [0.08, 0.78],
            "range": list(X_DOMAIN),
            "tickvals": [1, math.log10(30), 2, math.log10(300), math.log10(700)],
            "ticktext": ["10 d", "30 d", "100 d", "300 d", "700 d"],
            "title": {"text": "Pregnancy length (days, log scale)", "font": {"family": FONT_FAMILY, "size": 13, "color": INK}},
            "tickfont": {"family": FONT_FAMILY, "size": 12, "color": INK},
            "showgrid": True,
            "gridcolor": GRID,
            "zeroline": False,
            "linecolor": "#262626",
            "mirror": True,
            "anchor": "y",
        },
        yaxis={
            "domain": [0.12, 0.82],
            "range": list(Y_DOMAIN),
            "tickvals": [0, math.log10(2), math.log10(5), 1],
            "ticktext": ["1", "2", "5", "10"],
            "title": {"text": "Babies per birth (log scale)", "font": {"family": FONT_FAMILY, "size": 13, "color": INK}},
            "tickfont": {"family": FONT_FAMILY, "size": 12, "color": INK},
            "showgrid": True,
            "gridcolor": GRID,
            "zeroline": False,
            "linecolor": "#262626",
            "mirror": True,
            "anchor": "x",
        },
        xaxis2={
            "domain": [0.08, 0.78],
            "range": list(X_DOMAIN),
            "showticklabels": False,
            "showgrid": False,
            "zeroline": False,
            "anchor": "y2",
        },
        yaxis2={
            "domain": [0.87, 0.99],
            "range": [0, 1.08],
            "showticklabels": False,
            "showgrid": False,
            "zeroline": False,
            "anchor": "x2",
        },
        xaxis3={
            "domain": [0.84, 0.98],
            "range": [0, 1.08],
            "showticklabels": False,
            "showgrid": False,
            "zeroline": False,
            "anchor": "y3",
        },
        yaxis3={
            "domain": [0.12, 0.82],
            "range": list(Y_DOMAIN),
            "showticklabels": False,
            "showgrid": False,
            "zeroline": False,
            "anchor": "x3",
        },
        uirevision=f"vista3-{size_id}",
        meta={"size": size_id, "total": len(df)},
    )
    return figure, {
        "total": len(df),
        "inside": inside_ci,
        "outside": outside_ci,
        "difference": difference,
        "note": slow_note,
    }


def make_html(plots, selected_size):
    figure_fragments = []
    plot_configs = {}
    include_plotly = True
    for size_id, size_label, figure, _stats in plots:
        plot_id = f"vista3-{size_id.lower()}"
        figure_fragments.append(
            f'<section class="plot-panel{" active" if size_id == selected_size else ""}" '
            f'id="panel-{size_id}" data-size="{html.escape(size_id)}">'
            + figure.to_html(
                full_html=False,
                include_plotlyjs=include_plotly,
                div_id=plot_id,
                config={"responsive": True, "displaylogo": False, "scrollZoom": True},
            )
            + "</section>"
        )
        include_plotly = False
        plot_configs[size_id] = plot_id

    size_buttons = [
        f'<button type="button" class="size-button{" active" if key == selected_size else ""}" '
        f'data-size="{key}" aria-pressed="{str(key == selected_size).lower()}">{html.escape(label)}</button>'
        for key, label in [("ALL", "All sizes"), *MASS_CLASSES]
    ]
    stats_markup = []
    for size_id, size_label, _figure, stats in plots:
        inside = stats["inside"]
        outside = stats["outside"]
        stats_markup.append(
            f'<section class="stats-panel{" active" if size_id == selected_size else ""}" '
            f'id="stats-{size_id}" data-size="{html.escape(size_id)}">'
            '<div class="stats-grid">'
            f'<article><span>Inside the slow corner</span><strong>{inside["pct"]:.1f}%</strong>'
            f'<small>{inside["k"]} endangered of {inside["n"]} · 95% CI {inside["low"]:.1f}–{inside["high"]:.1f}%</small></article>'
            f'<article><span>Outside the slow corner</span><strong>{outside["pct"]:.1f}%</strong>'
            f'<small>{outside["k"]} endangered of {outside["n"]} · 95% CI {outside["low"]:.1f}–{outside["high"]:.1f}%</small></article>'
            f'<article><span>Species measured · {html.escape(size_label)}</span><strong class="ink">n = {stats["total"]:,}</strong>'
            f'<small>Endangered = EN + CR</small></article>'
            "</div>"
            f'<p class="slow-note">{html.escape(stats["note"])}</p>'
            "</section>"
        )

    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Chapter 03 · The cost of having few, late babies</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;800;900&family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&family=Cormorant+Garamond:ital,wght@0,600;0,700;1,600&display=swap" rel="stylesheet">
  <style>
    /* Same look as the React charts: parchment card, ink borders, yellow active buttons */
    * {{ box-sizing: border-box; }}
    body {{
      margin: 0;
      padding: 18px;
      background: linear-gradient(145deg, #f8f1e1 0%, #efe2c6 55%, #e5d2ad 100%);
      color: {INK};
      font-family: {FONT_FAMILY};
      font-size: 13px;
      line-height: 1.45;
    }}
    .toolbar {{
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 14px;
    }}
    .size-buttons, .legend {{
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }}
    .toolbar-label {{
      font-family: {TITLE_FONT};
      font-weight: 800;
      font-size: 11px;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      margin-right: 4px;
    }}
    button {{
      border: 1.5px solid #2b241a;
      border-radius: 4px;
      padding: 6px 12px;
      background: #f7eed9;
      color: {INK};
      font-family: {TITLE_FONT};
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.03em;
      cursor: pointer;
      transition: background 0.15s ease;
    }}
    button:hover {{ background: #ebd9b5; }}
    button.active {{
      background: {YELLOW};
      border: 2px solid {INK};
      box-shadow: 2px 2px 0 {INK};
      font-weight: 800;
    }}
    .legend-item {{
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
    }}
    .dot {{
      width: 11px;
      height: 11px;
      border-radius: 50%;
      border: 1px solid rgba(0, 0, 0, 0.3);
      display: inline-block;
    }}
    .plot-panel, .stats-panel {{ display: none; }}
    .plot-panel.active, .stats-panel.active {{ display: block; }}
    .chart-shell {{
      padding: 6px;
      border: 1px solid rgba(38, 38, 38, 0.3);
      border-radius: 4px;
      background: {PLOT_BG};
    }}
    .stats-grid {{
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10px;
      margin-top: 14px;
    }}
    .stats-grid article {{
      display: flex;
      flex-direction: column;
      gap: 3px;
      padding: 11px 12px;
      border: 1.5px solid #2b241a;
      border-radius: 4px;
      background: linear-gradient(160deg, #fcf6e8 0%, #f1e3c6 100%);
    }}
    .stats-grid span {{
      font-family: {TITLE_FONT};
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.05em;
      text-transform: uppercase;
    }}
    .stats-grid strong {{
      color: {RED_CR};
      font-size: 22px;
      font-weight: 700;
    }}
    .stats-grid strong.ink {{ color: {INK}; }}
    .stats-grid small {{ color: #3d3428; font-size: 11.5px; }}
    .slow-note {{
      margin: 12px 0 0;
      padding: 10px 14px;
      border: 1.5px solid #2b241a;
      border-left: 5px solid {ORANGE_EN};
      border-radius: 4px;
      background: #fbf4e4;
      font-size: 13px;
    }}
    .footnote {{
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 8px;
      margin-top: 12px;
      padding-top: 8px;
      border-top: 1px solid #c2b08e;
      color: #3d3428;
      font-size: 11.5px;
    }}
    @media (max-width: 760px) {{
      .stats-grid {{ grid-template-columns: 1fr; }}
    }}
  </style>
</head>
<body>
  <div class="toolbar">
    <div class="size-buttons" role="group" aria-label="Filter by size class">
      <span class="toolbar-label">Size class</span>
      {''.join(size_buttons)}
    </div>
    <div class="legend">
      <button type="button" id="quadrant-toggle" class="quadrant" aria-pressed="false">Show the slow corner</button>
    </div>
  </div>
  <div class="chart-shell">{''.join(figure_fragments)}</div>
  {''.join(stats_markup)}
  <div class="footnote">
    <span>Side curves: density of each group, scaled to the same height (they show shape, not size). Dots are moved up or down a little so they do not overlap.</span>
    <span>Endangered = EN + CR · 95% CI with the Wilson method.</span>
  </div>
  <script>
    const plotIds = {json.dumps(plot_configs, ensure_ascii=False)};
    const sizeKeys = ["micro", "small", "medium", "large", "mega"];
    let activeFilters = {{iucnCategory:null, order:null}};
    let activeSize = {json.dumps(selected_size)};
    let showQuadrant = false;

    function selectSize(size, notifyParent) {{
      activeSize = size;
      document.querySelectorAll(".plot-panel, .stats-panel").forEach((panel) => {{
        panel.classList.toggle("active", panel.dataset.size === activeSize);
      }});
      document.querySelectorAll(".size-button").forEach((button) => {{
        const selected = button.dataset.size === activeSize;
        button.classList.toggle("active", selected);
        button.setAttribute("aria-pressed", String(selected));
      }});
      const currentPlot = document.getElementById(plotIds[activeSize]);
      if (currentPlot) requestAnimationFrame(() => Plotly.Plots.resize(currentPlot));
      if (notifyParent) {{
        const value = activeSize === "ALL" ? null : activeSize;
        window.parent.postMessage({{type:"view3-size-class", sizeClass:value}}, window.location.origin);
      }}
    }}

    document.querySelectorAll(".size-button").forEach((button) => {{
      button.addEventListener("click", () => selectSize(button.dataset.size, true));
    }});

    document.getElementById("quadrant-toggle").addEventListener("click", (event) => {{
      showQuadrant = !showQuadrant;
      event.currentTarget.classList.toggle("active", showQuadrant);
      event.currentTarget.setAttribute("aria-pressed", String(showQuadrant));
      event.currentTarget.textContent = showQuadrant
        ? "Hide the slow corner"
        : "Show the slow corner";
      Object.values(plotIds).forEach((plotId) => {{
        const plot = document.getElementById(plotId);
        if (plot && plot.data) {{
          Plotly.relayout(plot, {{"shapes[0].visible":showQuadrant, "annotations[0].visible":showQuadrant}});
        }}
      }});
    }});

    function applyBrush() {{
      Object.values(plotIds).forEach((plotId) => {{
        const plot = document.getElementById(plotId);
        if (!plot || !plot.data) return;
        plot.data.forEach((trace, traceIndex) => {{
          if (trace.meta?.role !== "species-points" || !Array.isArray(trace.customdata)) return;
          const selected = [];
          trace.customdata.forEach((row, pointIndex) => {{
            const matches = (!activeFilters.iucnCategory || row[5] === activeFilters.iucnCategory) &&
              (!activeFilters.order || row[6] === activeFilters.order);
            if (matches) selected.push(pointIndex);
          }});
          const selection = activeFilters.iucnCategory || activeFilters.order ? selected : null;
          Plotly.restyle(plot, {{"selectedpoints":[selection]}}, [traceIndex]);
        }});
      }});
    }}

    window.addEventListener("message", (event) => {{
      if (event.origin !== window.location.origin || event.source !== window.parent ||
          event.data?.type !== "view3-filters") return;
      const filters = event.data.filters || {{}};
      activeFilters = {{
        iucnCategory: filters.iucnCategory || null,
        order: filters.order || null
      }};
      const size = sizeKeys.includes(filters.sizeClass) ? filters.sizeClass : "ALL";
      if (size !== activeSize) selectSize(size, false);
      applyBrush();
    }});

    selectSize(activeSize, false);
    setTimeout(applyBrush, 100);
  </script>
</body>
</html>"""


def main():
    species = load_species()
    plots = []
    for size_id, size_label in [("ALL", "all sizes"), *MASS_CLASSES]:
        figure, stats = make_figure(species, size_id)
        plots.append((size_id, size_label, figure, stats))

    selected = next((key for key, _label in MASS_CLASSES if key == "ALL"), "ALL")
    OUTPUT_HTML.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_HTML.write_text(make_html(plots, selected), encoding="utf-8")
    print(f"Chapter 03 page written: {OUTPUT_HTML}")
    print(f"Species with pregnancy length and babies per birth: {len(species):,}")
    for size_id, size_label in MASS_CLASSES:
        count = int((species["size_class"] == size_id).sum())
        print(f"{size_label}: {count:,} species")


if __name__ == "__main__":
    main()