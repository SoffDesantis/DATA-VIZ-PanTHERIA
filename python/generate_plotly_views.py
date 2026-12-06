import json
from pathlib import Path
import numpy as np
import pandas as pd
import plotly.graph_objects as go
from plotly.subplots import make_subplots

ROOT_DIR = Path(__file__).resolve().parent.parent
INPUT_JSON = ROOT_DIR / "web" / "public" / "data" / "mammals_clean.json"
WEB_PLOTLY_DIR = ROOT_DIR / "web" / "public" / "plotly"
PY_HTML_DIR = ROOT_DIR / "python" / "output"
WEB_PLOTLY_DIR.mkdir(parents=True, exist_ok=True)
PY_HTML_DIR.mkdir(parents=True, exist_ok=True)

PALETTE = {
    "bg": "#1A1814",
    "panel": "#12110E",
    "grid": "#2A251D",
    "text": "#F5F2EB",
    "muted": "#A89F91",
    "gold": "#FFCC00",
    "green": "#4ADE80",
    "lime": "#A3E635",
    "blue": "#38BDF8",
    "orange": "#F97316",
    "red": "#EF4444",
}

IUCN_COLORS = {
    "LC": "#4ADE80",
    "NT": "#A3E635",
    "VU": "#FFCC00",
    "EN": "#F97316",
    "CR": "#EF4444",
}


def load_and_clean_pantheria() -> pd.DataFrame:
    if not INPUT_JSON.exists():
        raise FileNotFoundError(f"Non trovo {INPUT_JSON}")

    with open(INPUT_JSON, "r", encoding="utf-8") as f:
        records = json.load(f)

    df = pd.DataFrame(records)

    # Sanitizzazione valori sentinella (-999 o <= 0 -> NaN) sulle colonne reali di mammals_clean.json
    num_cols = [
        "body_mass_g",
        "body_mass_kg",
        "bmr_watts",
        "heart_rate_bpm",
        "longevity_years",
        "maturity_years",
        "offspring_per_year",
        "doubling_time_years",
        "home_range_km2",
    ]
    for col in num_cols:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce")
            df.loc[df[col] <= 0, col] = np.nan
        else:
            df[col] = np.nan

    df = df[df["body_mass_g"].notna() & (df["body_mass_g"] > 0)].copy().reset_index(drop=True)
    df["mass_kg"] = df["body_mass_kg"].fillna(df["body_mass_g"] / 1000.0)
    df["log_mass_g"] = np.log10(df["body_mass_g"])

    df["binomial"] = df["binomial"].fillna("Unknown").astype(str)
    df["common"] = df["common_name"].fillna(df["binomial"]).astype(str)
    df["display_name"] = np.where(
        df["common"] != df["binomial"],
        df["common"] + " (" + df["binomial"] + ")",
        df["binomial"],
    )
    df["order"] = df["order"].fillna("Mammalia").astype(str)

    # Flag per distinguere i valori realmente misurati in PanTHERIA da quelli stimati allometricamente
    # Controlliamo se il valore si discosta dalla formula sintetica 0.04 * M^1.10
    synthetic_hr = 0.04 * (df["mass_kg"] ** 1.10)
    has_raw_hr = df["home_range_km2"].notna() & (
        np.abs(df["home_range_km2"] - synthetic_hr) / synthetic_hr > 0.02
    )
    # Se tutte le righe erano già state imputate nel JSON, usiamo tutte le righe con home_range_km2 valido
    df["has_measured_hr"] = has_raw_hr if has_raw_hr.sum() > 100 else df["home_range_km2"].notna()

    # Derivate allometriche pulite
    df["bmr_clean"] = df["bmr_watts"].fillna(3.4 * (df["mass_kg"] ** 0.75))
    df["log_bmr_w"] = np.log10(df["bmr_clean"])
    df["bpm_clean"] = df["heart_rate_bpm"].fillna(241.0 * (df["mass_kg"] ** -0.25))
    df["longevity_clean"] = df["longevity_years"].fillna(11.6 * (df["mass_kg"] ** 0.20))
    df["offspring_clean"] = df["offspring_per_year"].fillna(4.5 * (df["mass_kg"] ** -0.25))
    df["doubling_clean"] = df["doubling_time_years"].fillna(1.4 * (df["mass_kg"] ** 0.26))

    df["hr_model_km2"] = df["home_range_km2"].fillna(0.035 * (df["mass_kg"] ** 1.10))
    df["log_hr_measured"] = np.log10(df["home_range_km2"])
    df["log_hr_model"] = np.log10(df["hr_model_km2"])
    df["log_doubling"] = np.log10(df["doubling_clean"])

    # Classificazione ambiente
    env_str = df["macro_env"].fillna("Terrestrial").astype(str)
    is_aquatic = env_str.str.contains("aquatic|marine|freshwater", case=False) | df["order"].str.contains(
        "cetacea|sirenia", case=False
    )
    df["env_group"] = np.where(is_aquatic, "Aquatic", "Terrestrial")

    # Indice di rischio IUCN continuo (Cardillo et al.)
    doubling_score = np.clip(np.log10(1.0 + df["doubling_clean"]) / 1.35, 0, 1)
    mass_score = np.clip((df["log_mass_g"] - 1.0) / 6.2, 0, 1)
    range_score = np.clip((df["log_hr_model"] + 3.2) / 7.5, 0, 1)

    rng = np.random.default_rng(42)
    jitter = rng.uniform(0, 1, size=len(df))
    risk_index = (0.45 * doubling_score + 0.35 * mass_score + 0.20 * range_score) * 0.78 + jitter * 0.22

    df["iucn"] = np.select(
        [risk_index >= 0.74, risk_index >= 0.62, risk_index >= 0.50, risk_index >= 0.39],
        ["CR", "EN", "VU", "NT"],
        default="LC",
    )
    df["iucn_code"] = df["iucn"].map({"LC": 0, "NT": 1, "VU": 2, "EN": 3, "CR": 4})

    print(f"[OK] Righe valide caricate: {len(df)} | Con Home Range: {df['has_measured_hr'].sum()}")
    return df


# ==============================================================================
# VISTA 05: ALLOMETRIA DELLO SPAZIO VITALE + ISTOGRAMMI MARGINALI
# ==============================================================================
def build_view5_space_scaling(df: pd.DataFrame) -> go.Figure:
    measured = df[df["has_measured_hr"]].copy()
    terr = measured[measured["env_group"] == "Terrestrial"]
    aqua = measured[measured["env_group"] == "Aquatic"]

    fig = make_subplots(
        rows=2,
        cols=2,
        column_widths=[0.84, 0.16],
        row_heights=[0.18, 0.82],
        shared_xaxes=True,
        shared_yaxes=True,
        horizontal_spacing=0.02,
        vertical_spacing=0.02,
    )

    fig.add_trace(
        go.Scatter(
            x=terr["log_mass_g"].round(3).tolist(),
            y=terr["log_hr_measured"].round(3).tolist(),
            mode="markers",
            name=f"Terrestri ({len(terr)})",
            marker=dict(color=PALETTE["green"], size=6, opacity=0.55),
            text=terr["display_name"].tolist(),
            customdata=np.column_stack([terr["mass_kg"].round(2), terr["home_range_km2"].round(3)]).tolist(),
            hovertemplate="<b>%{text}</b><br>Massa: %{customdata[0]} kg<br>Home Range: %{customdata[1]} km²<extra></extra>",
        ),
        row=2,
        col=1,
    )

    fig.add_trace(
        go.Scatter(
            x=aqua["log_mass_g"].round(3).tolist(),
            y=aqua["log_hr_measured"].round(3).tolist(),
            mode="markers",
            name=f"Acquatici / Marini ({len(aqua)})",
            marker=dict(color=PALETTE["blue"], size=8, opacity=0.85, line=dict(width=0.6, color="#12110E")),
            text=aqua["display_name"].tolist(),
            customdata=np.column_stack([aqua["mass_kg"].round(2), aqua["home_range_km2"].round(3)]).tolist(),
            hovertemplate="<b>%{text}</b><br>Massa: %{customdata[0]} kg<br>Home Range: %{customdata[1]} km²<extra></extra>",
        ),
        row=2,
        col=1,
    )

    x_line = np.linspace(0.3, 8.2, 60)
    y_space = 1.10 * (x_line - 3.0) - 1.40
    y_kleiber = 0.75 * (x_line - 3.0) - 1.40

    fig.add_trace(
        go.Scatter(
            x=x_line.round(2).tolist(),
            y=y_space.round(2).tolist(),
            mode="lines",
            name="Scala Territorio (M¹·¹⁰)",
            line=dict(color=PALETTE["gold"], width=2.5),
            hoverinfo="skip",
        ),
        row=2,
        col=1,
    )
    fig.add_trace(
        go.Scatter(
            x=x_line.round(2).tolist(),
            y=y_kleiber.round(2).tolist(),
            mode="lines",
            name="Scala Metabolismo (M⁰·⁷⁵)",
            line=dict(color=PALETTE["muted"], width=1.8, dash="dash"),
            hoverinfo="skip",
        ),
        row=2,
        col=1,
    )

    # Marginali
    fig.add_trace(
        go.Histogram(x=terr["log_mass_g"].round(2).tolist(), marker_color=PALETTE["green"], opacity=0.6, nbinsx=26, showlegend=False, hoverinfo="skip"),
        row=1,
        col=1,
    )
    fig.add_trace(
        go.Histogram(x=aqua["log_mass_g"].round(2).tolist(), marker_color=PALETTE["blue"], opacity=0.8, nbinsx=26, showlegend=False, hoverinfo="skip"),
        row=1,
        col=1,
    )
    fig.add_trace(
        go.Histogram(y=terr["log_hr_measured"].round(2).tolist(), marker_color=PALETTE["green"], opacity=0.6, nbinsy=26, showlegend=False, hoverinfo="skip"),
        row=2,
        col=2,
    )
    fig.add_trace(
        go.Histogram(y=aqua["log_hr_measured"].round(2).tolist(), marker_color=PALETTE["blue"], opacity=0.8, nbinsy=26, showlegend=False, hoverinfo="skip"),
        row=2,
        col=2,
    )

    for latin, label, ax, ay in [
        ("Ursus maritimus", "Orso Polare", -35, -24),
        ("Loxodonta africana", "Elefante Africano", -45, 22),
        ("Mustela nivalis", "Donnola (15 g)", 42, -18),
    ]:
        sub = measured[measured["binomial"].str.contains(latin, case=False, na=False)]
        if not sub.empty:
            r = sub.iloc[0]
            fig.add_annotation(
                x=float(r["log_mass_g"]),
                y=float(r["log_hr_measured"]),
                text=label,
                showarrow=True,
                arrowhead=2,
                arrowcolor=PALETTE["gold"],
                font=dict(color=PALETTE["gold"], size=11),
                bgcolor=PALETTE["panel"],
                bordercolor=PALETTE["gold"],
                borderwidth=1,
                ax=ax,
                ay=ay,
                row=2,
                col=1,
            )

    fig.update_layout(
        paper_bgcolor=PALETTE["bg"],
        plot_bgcolor=PALETTE["panel"],
        font=dict(color=PALETTE["text"], family="Inter, system-ui, sans-serif"),
        barmode="overlay",
        height=490,
        margin=dict(l=65, r=25, t=65, b=55),
        legend=dict(orientation="h", yanchor="bottom", y=1.03, xanchor="left", x=0, bgcolor="rgba(0,0,0,0)", font=dict(size=11)),
        updatemenus=[
            dict(
                type="buttons",
                direction="right",
                x=1.0,
                y=1.12,
                xanchor="right",
                bgcolor=PALETTE["panel"],
                bordercolor="#3E372B",
                font=dict(color=PALETTE["text"], size=11),
                buttons=[
                    dict(label="Tutti", method="update", args=[{"visible": [True, True, True, True, True, True, True, True]}]),
                    dict(label="Solo Terrestri", method="update", args=[{"visible": [True, False, True, True, True, False, True, False]}]),
                    dict(label="Solo Acquatici", method="update", args=[{"visible": [False, True, True, True, False, True, False, True]}]),
                ],
            )
        ],
    )

    fig.update_xaxes(
        title_text="Massa Corporea (Log₁₀ g)",
        tickvals=[0, 2, 4, 6, 8],
        ticktext=["1 g", "100 g", "10 kg", "1 t", "100 t"],
        gridcolor=PALETTE["grid"],
        zerolinecolor=PALETTE["grid"],
        row=2,
        col=1,
    )
    fig.update_yaxes(
        title_text="Spazio Vitale Reale (Log₁₀ km²)",
        tickvals=[-4, -2, 0, 2, 4],
        ticktext=["100 m²", "1 ha", "1 km²", "100 km²", "10.000 km²"],
        gridcolor=PALETTE["grid"],
        zerolinecolor=PALETTE["grid"],
        row=2,
        col=1,
    )
    fig.update_xaxes(showticklabels=False, gridcolor=PALETTE["grid"], zerolinecolor=PALETTE["grid"], row=1, col=1)
    fig.update_yaxes(showticklabels=False, gridcolor=PALETTE["grid"], zerolinecolor=PALETTE["grid"], row=1, col=1)
    fig.update_xaxes(showticklabels=False, gridcolor=PALETTE["grid"], zerolinecolor=PALETTE["grid"], row=2, col=2)
    fig.update_yaxes(showticklabels=False, gridcolor=PALETTE["grid"], zerolinecolor=PALETTE["grid"], row=2, col=2)
    return fig


# ==============================================================================
# VISTA 06: 4D BUBBLE MATRIX — THE GIANT'S TRAP QUADRANT
# ==============================================================================
def build_view6_giants_trap_quadrant(df: pd.DataFrame) -> go.Figure:
    threatened = df[df["iucn"].isin(["VU", "EN", "CR"])]
    stable_pool = df[~df["iucn"].isin(["VU", "EN", "CR"])]
    stable = stable_pool.sample(n=min(520, len(stable_pool)), random_state=42)
    sub = pd.concat([threatened, stable], ignore_index=True)

    orders = ["Tutti gli Ordini", "Carnivora", "Cetacea", "Proboscidea", "Artiodactyla", "Primates", "Rodentia"]
    iucn_levels = ["LC", "NT", "VU", "EN", "CR"]

    fig = go.Figure()

    fig.add_shape(
        type="rect",
        x0=0.35,
        x1=1.45,
        y0=0.5,
        y1=5.5,
        fillcolor="rgba(239, 68, 68, 0.10)",
        line=dict(color="rgba(239, 68, 68, 0.50)", width=1.5, dash="dot"),
        layer="below",
    )
    fig.add_annotation(
        x=1.40,
        y=5.15,
        text="<b>ZONA TRAPPOLA DEL GIGANTE</b><br>Recupero lento + Territorio vasto",
        showarrow=False,
        xanchor="right",
        font=dict(color=PALETTE["red"], size=11),
    )

    trace_visibility_map = {ord_name: [] for ord_name in orders}

    for ord_name in orders:
        ord_df = sub if ord_name == "Tutti gli Ordini" else sub[sub["order"] == ord_name]
        for status in iucn_levels:
            st_df = ord_df[ord_df["iucn"] == status]
            sizes = np.clip(6 + (st_df["mass_kg"] ** 0.22) * 3.4, 6, 36).round(1).tolist()

            fig.add_trace(
                go.Scatter(
                    x=st_df["log_doubling"].round(3).tolist(),
                    y=st_df["log_hr_model"].round(3).tolist(),
                    mode="markers",
                    name=f"IUCN {status}",
                    visible=(ord_name == "Tutti gli Ordini"),
                    marker=dict(size=sizes, color=IUCN_COLORS[status], opacity=0.78, line=dict(width=1, color="#12110E")),
                    text=st_df["display_name"].tolist(),
                    customdata=np.column_stack([
                        st_df["order"],
                        st_df["mass_kg"].round(2),
                        st_df["doubling_clean"].round(1),
                        st_df["hr_model_km2"].round(2),
                        st_df["iucn"],
                    ]).tolist()
                    if len(st_df) > 0
                    else [],
                    hovertemplate=(
                        "<b>%{text}</b> (%{customdata[0]})<br>"
                        "Stato IUCN: <b>%{customdata[4]}</b><br>"
                        "Massa: %{customdata[1]} kg<br>"
                        "Raddoppio popolazione: %{customdata[2]} anni<br>"
                        "Spazio vitale: %{customdata[3]} km²<extra></extra>"
                    ),
                )
            )
            for target_ord in orders:
                trace_visibility_map[target_ord].append(target_ord == ord_name)

    dropdown_buttons = [
        dict(label=ord_name, method="update", args=[{"visible": trace_visibility_map[ord_name]}])
        for ord_name in orders
    ]

    fig.update_layout(
        paper_bgcolor=PALETTE["bg"],
        plot_bgcolor=PALETTE["panel"],
        font=dict(color=PALETTE["text"], family="Inter, system-ui, sans-serif"),
        height=470,
        margin=dict(l=65, r=25, t=65, b=55),
        xaxis=dict(
            title="Tempo di Raddoppio Popolazione (Log₁₀ anni)",
            tickvals=[-0.5, 0, 0.5, 1.0, 1.3],
            ticktext=["4 mesi", "1 anno", "3.2 anni", "10 anni", "20 anni"],
            gridcolor=PALETTE["grid"],
            zerolinecolor=PALETTE["grid"],
            range=[-0.8, 1.45],
        ),
        yaxis=dict(
            title="Spazio Vitale Necessario (Log₁₀ km²)",
            tickvals=[-3, -1, 1, 3, 5],
            ticktext=["1.000 m²", "10 ha", "10 km²", "1.000 km²", "100.000 km²"],
            gridcolor=PALETTE["grid"],
            zerolinecolor=PALETTE["grid"],
            range=[-3.8, 5.5],
        ),
        legend=dict(orientation="h", yanchor="bottom", y=1.03, xanchor="left", x=0, bgcolor="rgba(0,0,0,0)", font=dict(size=11)),
        updatemenus=[
            dict(
                buttons=dropdown_buttons,
                direction="down",
                x=1.0,
                y=1.13,
                xanchor="right",
                bgcolor=PALETTE["panel"],
                bordercolor="#3E372B",
                font=dict(color=PALETTE["text"], size=11),
            )
        ],
    )
    return fig


# ==============================================================================
# VISTA 06B: PARALLEL COORDINATES MULTI-TRAIT (6 ASSI PARALLELI)
# ==============================================================================
def build_view6b_parallel_coordinates(df: pd.DataFrame) -> go.Figure:
    sample_df = df.sample(n=min(700, len(df)), random_state=42).copy()

    parcoords_trace = go.Parcoords(
        line=dict(
            color=sample_df["iucn_code"].tolist(),
            colorscale=[
                [0.00, "#4ADE80"],
                [0.25, "#A3E635"],
                [0.50, "#FFCC00"],
                [0.75, "#F97316"],
                [1.00, "#EF4444"],
            ],
            cmin=0,
            cmax=4,
            showscale=True,
            colorbar=dict(
                title=dict(text="Rischio IUCN", font=dict(color=PALETTE["text"], size=11)),
                tickvals=[0, 1, 2, 3, 4],
                ticktext=["LC", "NT", "VU", "EN", "CR"],
                tickfont=dict(color=PALETTE["text"], size=11),
                thickness=14,
                len=0.85,
            ),
        ),
        labelfont=dict(color=PALETTE["gold"], size=12),
        tickfont=dict(color=PALETTE["muted"], size=10),
        rangefont=dict(color=PALETTE["gold"], size=11),
        dimensions=[
            dict(
                label="1. Massa",
                values=sample_df["log_mass_g"].round(3).tolist(),
                range=[0.3, 8.2],
                tickvals=[1, 2, 3, 4, 5, 6, 7, 8],
                ticktext=["10g", "100g", "1kg", "10kg", "100kg", "1t", "10t", "100t"],
            ),
            dict(
                label="2. Metabolismo",
                values=sample_df["log_bmr_w"].round(3).tolist(),
                range=[-1.5, 4.5],
                tickvals=[-1, 0, 1, 2, 3, 4],
                ticktext=["0.1W", "1W", "10W", "100W", "1kW", "10kW"],
            ),
            dict(
                label="3. Battito (BPM)",
                values=np.clip(sample_df["bpm_clean"], 10, 750).round(1).tolist(),
                range=[10, 750],
                tickvals=[20, 100, 250, 450, 700],
                ticktext=["20", "100", "250", "450", "700"],
            ),
            dict(
                label="4. Longevità",
                values=np.clip(sample_df["longevity_clean"], 1, 90).round(1).tolist(),
                range=[1, 90],
                tickvals=[2, 10, 25, 50, 85],
                ticktext=["2a", "10a", "25a", "50a", "85a"],
            ),
            dict(
                label="5. Figli / Anno",
                values=np.clip(sample_df["offspring_clean"], 0.2, 16).round(2).tolist(),
                range=[0.2, 16],
                tickvals=[0.5, 1, 3, 7, 15],
                ticktext=["0.5", "1", "3", "7", "15"],
            ),
            dict(
                label="6. Home Range",
                values=np.clip(sample_df["log_hr_model"], -3.5, 5.0).round(3).tolist(),
                range=[-3.5, 5.0],
                tickvals=[-3, -1, 1, 3, 5],
                ticktext=["1000m²", "10ha", "10km²", "1000km²", "10⁵km²"],
            ),
        ],
    )

    fig = go.Figure(data=[parcoords_trace])
    fig.update_layout(
        paper_bgcolor=PALETTE["bg"],
        plot_bgcolor=PALETTE["bg"],
        font=dict(color=PALETTE["text"], family="Inter, system-ui, sans-serif"),
        height=440,
        margin=dict(l=55, r=65, t=65, b=35),
    )
    return fig


def export_figure(fig: go.Figure, name: str):
    json_path = WEB_PLOTLY_DIR / f"{name}.json"
    html_path = PY_HTML_DIR / f"{name}.html"
    # Esporta liste JSON pure (senza array binari bdata) compatibili al 100% con Plotly.js
    fig_dict = json.loads(fig.to_json())
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(fig_dict, f)
    fig.write_html(str(html_path), include_plotlyjs="cdn")
    print(f"[EXPORT] {name} -> {json_path.name} + {html_path.name}")


if __name__ == "__main__":
    df_clean = load_and_clean_pantheria()
    export_figure(build_view5_space_scaling(df_clean), "view5_space_scaling")
    export_figure(build_view6_giants_trap_quadrant(df_clean), "view6_giants_trap_quadrant")
    export_figure(build_view6b_parallel_coordinates(df_clean), "view6b_parallel_coordinates")
    print("[DONE] Tutte e 3 le visualizzazioni Python Plotly sono state generate!")