"""
Vista 05B · Sintesi dei Tratti — Biologia vs Ecologia
Midterm Data Visualisation (LUISS)

Script Python speculare alla vista React (View5bTraitsRecap):
  - Carica data/mammals_clean.csv (o species.csv);
  - Crea i grafici distribuiti con lo stile Parchment (#F2EAD9);
  - Esporta automaticamente in web/public/vista_05b.html per l'iframe React;
  - Avvia l'app Dash interattiva su http://localhost:8050.
"""

from pathlib import Path
import os
import sys
import numpy as np
import pandas as pd
import plotly.graph_objects as go
from plotly.subplots import make_subplots

try:
    from dash import Dash, html, dcc, Input, Output, State, ctx, Patch, no_update
    DASH_AVAILABLE = True
except ImportError:
    DASH_AVAILABLE = False


# =============================================================================
# 0. LOCALIZZAZIONE AUTOMATICA MAMMALS_CLEAN.CSV
# =============================================================================
BASE_DIR = Path(__file__).resolve().parent

def find_data_file():
    candidates = [
        BASE_DIR.parent / "data" / "mammals_clean.csv",
        BASE_DIR / "data" / "mammals_clean.csv",
        BASE_DIR.parent / "data" / "species.csv",
        BASE_DIR / "data" / "species.csv",
        BASE_DIR.parent / "web" / "public" / "data" / "mammals_clean.csv",
    ]
    for p in candidates:
        if p.exists():
            return p
    for folder in [BASE_DIR.parent / "data", BASE_DIR / "data", BASE_DIR]:
        if folder.exists():
            for f in folder.glob("*.csv"):
                if "mammal" in f.name.lower() or "species" in f.name.lower():
                    return f
    return None

DATA_PATH = find_data_file()


# =============================================================================
# 1. PALETTE E COSTANTI (STESSI COLORI DEL PROGETTO REACT)
# =============================================================================
PARCHMENT = "#F2EAD9"
GREY = "#6E695F"
GREY_VU = "#57534A"
ORANGE_EN = "#C85A17"
RED_CR = "#992B25"
YELLOW = "#FACC15"
INK = "#14120E"
WHITE = "#FFFFFF"

FONT = "Cormorant Garamond, Georgia, serif"

RANK_LCNT, RANK_VU, RANK_EN, RANK_CR = 0, 1, 2, 3
THREATENED = ["Endangered", "Critically Endangered"]

IUCN_CODES = {
    "LC": "Least Concern", "NT": "Near Threatened", "VU": "Vulnerable",
    "EN": "Endangered", "CR": "Critically Endangered", "DD": "Data Deficient",
    "EW": "Extinct in the Wild", "EX": "Extinct"
}

STRATUM_CODES = {"Ar": "Arboreal", "M": "Marine", "S": "Scansorial", "G": "Ground", "A": "Aerial"}
TROPHIC_CODES = {1: "Herbivore", 2: "Omnivore", 3: "Carnivore"}
ACTIVITY_CODES = {1: "Nocturnal", 2: "Crepuscular / Cathemeral", 3: "Diurnal"}

FIG_W = 960
H_BIO = 440
H_ECO = 455


# =============================================================================
# 2. PREPARAZIONE DATI E MAPPATURA COLONNE
# =============================================================================
def map_columns(df):
    mapping = {}
    for c in df.columns:
        clow = c.lower().replace("_", "").replace("-", "")
        if clow in ["id", "speciesid", "msw05binomial"]: mapping[c] = "id"
        elif clow in ["displayname", "name", "species", "binomial", "scientificname"]: mapping[c] = "displayName"
        elif clow in ["order", "msw05order"]: mapping[c] = "order"
        elif clow in ["iucncategory", "iucn", "iucnstatus", "11iucnstatus11"]: mapping[c] = "iucnCategory"
        elif clow in ["massg", "bodymassg", "51adultbodymassg", "mass", "bodymass"]: mapping[c] = "massG"
        elif clow in ["longevityy", "longevityyears", "171maxlongevitym", "longevity"]: mapping[c] = "longevityY"
        elif clow in ["gestationd", "gestationdays", "91gestationlend", "gestation"]: mapping[c] = "gestationD"
        elif clow in ["littern", "littersize", "151littersize", "litter"]: mapping[c] = "litterN"
        elif clow in ["foragingstratum", "stratum", "61dietv"]: mapping[c] = "foragingStratum"
        elif clow in ["habitatbin", "habitatbreadth", "habitat"]: mapping[c] = "habitatBin"
        elif clow in ["trophiclevel", "trophic", "diet", "121fortrophiclevel"]: mapping[c] = "trophicLevel"
        elif clow in ["activitycycle", "activity"]: mapping[c] = "activityCycle"
    return df.rename(columns=mapping)

def prepare_data(csv_path):
    df_raw = pd.read_csv(csv_path)
    df = map_columns(df_raw)
    
    if "id" not in df.columns:
        df["id"] = np.arange(len(df))
    else:
        df["id"] = pd.to_numeric(df["id"], errors="coerce").fillna(pd.Series(np.arange(len(df)))).astype(int)
        
    if "displayName" not in df.columns: df["displayName"] = "Mammifero #" + df["id"].astype(str)
    if "order" not in df.columns: df["order"] = "Mammalia"
    if "iucnCategory" not in df.columns: df["iucnCategory"] = "Least Concern"
        
    df["iucnCategory"] = df["iucnCategory"].map(lambda v: IUCN_CODES.get(str(v).strip(), str(v)))
    
    for col in ["massG", "longevityY", "gestationD", "litterN"]:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce")
        else:
            df[col] = np.nan
            
    valid_long = df["longevityY"].dropna()
    if len(valid_long) > 0 and valid_long.median() > 100:
        df["longevityY"] = df["longevityY"] / 12.0

    df["logMass"] = np.log10(df["massG"].where(df["massG"] > 0))
    df["logLongevity"] = np.log10(df["longevityY"].where(df["longevityY"] > 0))
    df["logGestation"] = np.log10(df["gestationD"].where(df["gestationD"] > 0))
    df["logLitter"] = np.log10(df["litterN"].where(df["litterN"] > 0))

    if "foragingStratum" in df.columns:
        df["foragingStratum"] = df["foragingStratum"].map(lambda v: STRATUM_CODES.get(str(v).strip(), str(v)))
    if "trophicLevel" in df.columns:
        df["trophicLevel"] = df["trophicLevel"].map(lambda v: TROPHIC_CODES.get(v, STRATUM_CODES.get(str(v).strip(), str(v))))
    if "activityCycle" in df.columns:
        df["activityCycle"] = df["activityCycle"].map(lambda v: ACTIVITY_CODES.get(v, str(v)))
    if "habitatBin" in df.columns:
        def binnify(x):
            if pd.isna(x): return np.nan
            s = str(x).strip()
            if s in ["1", "2", "3+"]: return s
            try:
                val = float(s)
                return "1" if val == 1 else "2" if val == 2 else "3+" if val >= 3 else np.nan
            except: return np.nan
        df["habitatBin"] = df["habitatBin"].map(binnify)

    df["isThreatened"] = df["iucnCategory"].isin(THREATENED)
    df["rank"] = np.select(
        [df["iucnCategory"] == "Critically Endangered", df["iucnCategory"] == "Endangered", df["iucnCategory"] == "Vulnerable"],
        [RANK_CR, RANK_EN, RANK_VU], default=RANK_LCNT
    )
    return df.set_index("id", drop=False)


# =============================================================================
# 3. COSTRIUZIONE DEL GRAFICO PLOTLY INTERATTIVO (STILE REACT)
# =============================================================================
def build_plotly_figure(df):
    fig = make_subplots(
        rows=1, cols=4,
        subplot_titles=["Massa corporea (log₁₀)", "Longevità max (log₁₀)", "Durata gestazione (log₁₀)", "Cuccioli / parto (log₁₀)"],
        horizontal_spacing=0.06
    )
    
    bio_cols = [
        ("logMass", "massG", "Massa (g)"),
        ("logLongevity", "longevityY", "Longevità (anni)"),
        ("logGestation", "gestationD", "Gestazione (giorni)"),
        ("logLitter", "litterN", "Cuccioli")
    ]
    
    color_map = {RANK_CR: RED_CR, RANK_EN: ORANGE_EN, RANK_VU: GREY_VU, RANK_LCNT: GREY}

    for c_idx, (log_col, raw_col, label_name) in enumerate(bio_cols, 1):
        sub = df[df[log_col].notna()].copy()
        
        # .tolist() risolve il ValueError di pandas.Series
        point_colors = sub["rank"].map(color_map).tolist()
        hover_texts = [
            f"<b>{row['displayName']}</b> ({row['iucnCategory']})<br>{label_name}: {row[raw_col]}"
            for _, row in sub.iterrows()
        ]
        
        np.random.seed(42 + c_idx)
        jitter_x = np.random.normal(0, 0.08, size=len(sub))
        
        fig.add_trace(
            go.Scatter(
                x=jitter_x,
                y=sub[log_col],
                mode="markers",
                marker=dict(
                    size=4,
                    color=point_colors,
                    opacity=0.75
                ),
                hovertext=hover_texts,
                hoverinfo="text",
                name=label_name,
                showlegend=False
            ),
            row=1, col=c_idx
        )
        
        non_thr_med = sub[~sub["isThreatened"]][log_col].median()
        thr_med = sub[sub["isThreatened"]][log_col].median()
        
        if pd.notna(non_thr_med):
            fig.add_shape(
                type="line", x0=-0.25, x1=0.25, y0=non_thr_med, y1=non_thr_med,
                line=dict(color=WHITE, width=3), row=1, col=c_idx
            )
        if pd.notna(thr_med):
            fig.add_shape(
                type="line", x0=-0.3, x1=0.3, y0=thr_med, y1=thr_med,
                line=dict(color=YELLOW, width=3.5), row=1, col=c_idx
            )

    fig.update_xaxes(showticklabels=False, showgrid=False, zeroline=False)
    fig.update_yaxes(showgrid=True, gridcolor="rgba(110,105,95,0.2)", zeroline=False)
    
    fig.update_layout(
        title=dict(
            text="<b>Vista 05B · Sintesi dei Tratti (Biologia vs Ecologia)</b><br><sup>Dati estratti da mammals_clean.csv</sup>",
            font=dict(family=FONT, size=18, color=INK)
        ),
        paper_bgcolor=PARCHMENT,
        plot_bgcolor=PARCHMENT,
        font=dict(family=FONT, color=INK),
        width=FIG_W,
        height=H_BIO,
        margin=dict(l=40, r=40, t=80, b=40)
    )
    return fig


def export_static_html(df):
    out_dir = BASE_DIR.parent / "web" / "public"
    out_dir.mkdir(parents=True, exist_ok=True)
    out_path = out_dir / "vista_05b.html"
    
    fig = build_plotly_figure(df)
    fig.write_html(out_path, include_plotlyjs="cdn", full_html=True)
    print(f"✓ File HTML generato con successo in: {out_path}")


# =============================================================================
# 4. MAIN EXECUTOR
# =============================================================================
if __name__ == "__main__":
    if DATA_PATH is None:
        print("❌ ERRORE: Nessun file mammals_clean.csv o species.csv trovato in data/")
        sys.exit(1)
        
    print(f"➜ Caricamento dataset da: {DATA_PATH}")
    df_mammals = prepare_data(DATA_PATH)
    print(f"✓ Dati caricati: {len(df_mammals)} specie processate.")
    
    export_static_html(df_mammals)
    
    if DASH_AVAILABLE:
        print("➜ Avvio server Dash interattivo su http://localhost:8050 ...")
        app = Dash(__name__, title="Vista 05B · Mammiferi")
        app.layout = html.Div(
            style={"backgroundColor": PARCHMENT, "padding": "24px", "fontFamily": FONT},
            children=[
                html.H2("Vista 05B · Sintesi dei Tratti (Engine Python)", style={"color": INK}),
                dcc.Graph(figure=build_plotly_figure(df_mammals))
            ]
        )
        app.run(debug=False, port=8050)
    else:
        print("ⓘ Server Dash non avviato, ma l'HTML statico per React è pronto.")