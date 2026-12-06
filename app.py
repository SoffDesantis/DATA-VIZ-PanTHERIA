import numpy as np
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st

st.set_page_config(
    page_title="The Mathematics of Being Alive — Mammalia Allometry & Conservation",
    page_icon="🐋",
    layout="wide",
    initial_sidebar_state="expanded",
)

IUCN_COLORS = {
    "Least Concern": "#2a9d8f",
    "Vulnerable": "#e9c46a",
    "Endangered": "#f4a261",
    "Critically Endangered": "#e63946",
}
IUCN_ORDER = ["Least Concern", "Vulnerable", "Endangered", "Critically Endangered"]

BIOME_RESERVES = {
    "Forest (Tropical / Subtropical)": [
        ("Yasuní National Park (Ecuador)", 10227),
        ("Virunga National Park (DR Congo)", 7800),
        ("Taman Negara (Malaysia)", 4343),
        ("Monteverde Cloud Forest (Costa Rica)", 350),
    ],
    "Forest (Temperate / Boreal)": [
        ("Wood Buffalo National Park (Canada)", 44807),
        ("Yellowstone National Park (USA)", 8983),
        ("Białowieża Forest (Poland/Belarus)", 1418),
        ("Abruzzo National Park (Italy)", 506),
    ],
    "Savanna & Grassland": [
        ("Selous / Nyerere Reserve (Tanzania)", 30893),
        ("Serengeti National Park (Tanzania)", 14763),
        ("Kruger National Park (South Africa)", 19485),
        ("Masai Mara Reserve (Kenya)", 1510),
    ],
    "Desert & Shrubland": [
        ("Namib-Naukluft Park (Namibia)", 49768),
        ("Tassili n'Ajjer (Algeria)", 72000),
        ("Death Valley National Park (USA)", 13650),
        ("Joshua Tree National Park (USA)", 3196),
    ],
    "Rocky Areas / Mountains": [
        ("Sagarmatha / Everest Region (Nepal)", 1148),
        ("Banff National Park (Canada)", 6641),
        ("Gran Paradiso National Park (Italy)", 710),
        ("Stelvio National Park (Italy)", 1307),
    ],
    "Marine (Saltwater / Ocean)": [
        ("Ross Sea Marine Protected Area", 1550000),
        ("Great Barrier Reef Marine Park", 344400),
        ("Pelagos Sanctuary (Mediterranean)", 87500),
        ("Monterey Bay Marine Sanctuary", 15744),
    ],
    "Freshwater (Rivers, Lakes & Wetlands)": [
        ("Pantanal Conservation Area (Brazil)", 1878),
        ("Okavango Delta (Botswana)", 15000),
        ("Everglades National Park (USA)", 6105),
        ("Camargue Regional Park (France)", 863),
    ],
}


@st.cache_data
def load_data():
    df = pd.read_csv("data/mammals_clean.csv")
    df["iucn_status"] = pd.Categorical(df["iucn_status"], categories=IUCN_ORDER, ordered=True)
    return df


df = load_data()

# --- SIDEBAR: FILTRI GLOBALI ---
st.sidebar.title("🔬 Exploration Filters")
st.sidebar.caption("Filter across comparative views (Views 1–4)")

realms = ["All"] + sorted(df["realm"].dropna().unique().tolist())
selected_realm = st.sidebar.selectbox("Habitat Realm (IUCN)", realms, index=0)

orders = ["All"] + sorted(df["order"].dropna().unique().tolist())
selected_order = st.sidebar.selectbox("Taxonomic Order", orders, index=0)

trophic_options = sorted(df["trophic_level"].dropna().unique().tolist())
selected_trophic = st.sidebar.multiselect(
    "Trophic Level", trophic_options, default=trophic_options
)

iucn_selected = st.sidebar.multiselect(
    "IUCN Conservation Status", IUCN_ORDER, default=IUCN_ORDER
)

only_measured_bmr = st.sidebar.checkbox(
    "View 1: Show only empirically measured BMR (~570 species)", value=False
)

filtered_df = df.copy()
if selected_realm != "All":
    filtered_df = filtered_df[filtered_df["realm"] == selected_realm]
if selected_order != "All":
    filtered_df = filtered_df[filtered_df["order"] == selected_order]
if selected_trophic:
    filtered_df = filtered_df[filtered_df["trophic_level"].isin(selected_trophic)]
if iucn_selected:
    filtered_df = filtered_df[filtered_df["iucn_status"].isin(iucn_selected)]

st.sidebar.markdown("---")
st.sidebar.metric("Filtered Species", f"{len(filtered_df):,}", f"of {len(df):,} total")
st.sidebar.info(
    "**Data Sources:** PanTHERIA v1.0 (Jones et al., 2009) merged with IUCN Red List Assessments, Common Names, Threats & Habitats."
)

# --- HEADER & KPI ---
st.title("🐋 The Mathematics of Being Alive")
st.markdown(
    "#### How Body Mass Governs Energy, Lifespan, Reproduction, and Extinction Risk Across 3,542 Mammal Species"
)

k1, k2, k3, k4 = st.columns(4)
k1.metric("Mass Span", "8 Orders of Magnitude", "1.8 g Shrew → 150 t Blue Whale")
k2.metric("Kleiber's Scaling Exponent", "M ^ 0.75", "Sub-linear metabolic efficiency")
k3.metric("Universal Heartbeat Budget", "~1.0 Billion Beats", "Across mouse, human & whale")
threatened_pct = (
    filtered_df["iucn_status"].isin(["Vulnerable", "Endangered", "Critically Endangered"]).mean()
    * 100
    if len(filtered_df) > 0
    else 0
)
k4.metric("Threatened in Selection", f"{threatened_pct:.1f}%", "VU + EN + CR (IUCN)")

st.markdown("---")

# --- TABS: 7 SCHEDE CON ETICHETTE COMPATTE ---
tab1, tab2, tab3, tab4, tab5, tab6, tab7 = st.tabs(
    [
        "1. Energy (Kleiber)",
        "2. Heartbeats",
        "3. Life Pace (r/K)",
        "4. Extinction Risk",
        "5. Design Your Mammal",
        "6. Survival Stress-Test",
        "7. Data & Methods",
    ]
)

# ==============================================================================
# VISTA 1: KLEIBER'S LAW (ENERGIA VS MASSA)
# ==============================================================================
with tab1:
    st.subheader("1. Bigger Animals Are Energy-Efficient Machines (Kleiber's 3/4 Power Law)")
    st.markdown(
        "If metabolism scaled linearly with body mass ($M^{1.0}$), a Blue Whale would overheat and require 10× more food than oceans produce. Instead, Basal Metabolic Rate scales as **$BMR \\propto M^{0.75}$**."
    )

    df_v1 = filtered_df[filtered_df["bmr_measured"]] if only_measured_bmr else filtered_df

    col_a, col_b = st.columns([2.2, 1])
    with col_a:
        fig1 = px.scatter(
            df_v1,
            x="body_mass_kg",
            y="bmr_watts",
            color="trophic_level",
            log_x=True,
            log_y=True,
            hover_name="common_name",
            hover_data={
                "binomial": True,
                "order": True,
                "body_mass_kg": ":.3f",
                "bmr_watts": ":.2f",
                "daily_kcal": ":.0f",
                "bmr_measured": True,
            },
            labels={
                "body_mass_kg": "Adult Body Mass (kg, log scale)",
                "bmr_watts": "Basal Metabolic Rate (Watts, log scale)",
                "trophic_level": "Diet",
            },
            title="Basal Metabolic Rate vs. Body Mass (Log-Log Scaling)",
            opacity=0.75,
        )

        x_line = np.logspace(-3, 5, 100)
        fig1.add_trace(
            go.Scatter(
                x=x_line,
                y=3.4 * (x_line**0.75),
                mode="lines",
                name="Kleiber's Law (M^0.75)",
                line=dict(color="#1d3557", width=2.5, dash="dash"),
            )
        )
        fig1.add_trace(
            go.Scatter(
                x=x_line,
                y=3.4 * (x_line**1.0),
                mode="lines",
                name="Linear Scaling (M^1.0 - Hypothetical)",
                line=dict(color="#adb5bd", width=1.5, dash="dot"),
            )
        )

        iconic_v1 = df_v1[df_v1["is_iconic"]].drop_duplicates("common_name")
        fig1.add_trace(
            go.Scatter(
                x=iconic_v1["body_mass_kg"],
                y=iconic_v1["bmr_watts"],
                mode="markers+text",
                text=iconic_v1["common_name"],
                textposition="top center",
                textfont=dict(size=10, color="#111"),
                marker=dict(size=9, color="#e63946", line=dict(width=1, color="white")),
                name="Benchmark Species",
                hoverinfo="skip",
            )
        )
        fig1.update_layout(height=540, legend=dict(orientation="h", y=-0.18))
        st.plotly_chart(fig1, width="stretch")

    with col_b:
        fig1_b = px.scatter(
            df_v1,
            x="body_mass_kg",
            y="mass_specific_watts_kg",
            color="trophic_level",
            log_x=True,
            log_y=True,
            hover_name="common_name",
            labels={
                "body_mass_kg": "Body Mass (kg)",
                "mass_specific_watts_kg": "Watts per kg of Tissue (M^-0.25)",
            },
            title="Cellular Burn Rate (Watts / kg)",
            opacity=0.65,
        )
        fig1_b.update_layout(height=540, showlegend=False)
        st.plotly_chart(fig1_b, width="stretch")

# ==============================================================================
# VISTA 2: THE 1-BILLION HEARTBEAT BUDGET + LIVE PULSING CIRCLE
# ==============================================================================
with tab2:
    st.subheader("2. Live Fast, Die Young vs. The 1-Billion Heartbeat Budget")
    st.markdown(
        "Heart rate slows down as $M^{-0.25}$ while maximum lifespan increases as $M^{+0.20}$. Multiplied together, nearly all mammals burn through **~1 to 2 billion heartbeats** in a lifetime—with humans standing out as an evolutionary outlier thanks to medicine and social care."
    )

    c1, c2 = st.columns([2, 1.2])
    with c1:
        fig2 = px.scatter(
            filtered_df,
            x="heart_rate_bpm",
            y="longevity_years",
            size="body_mass_kg",
            size_max=38,
            color="order",
            log_x=True,
            log_y=True,
            hover_name="common_name",
            hover_data={
                "binomial": True,
                "body_mass_kg": ":.2f",
                "heart_rate_bpm": ":.0f",
                "longevity_years": ":.1f",
                "lifetime_heartbeats_billions": ":.2f",
            },
            labels={
                "heart_rate_bpm": "Resting Heart Rate (bpm, log scale)",
                "longevity_years": "Max Longevity (Years, log scale)",
            },
            title="Heart Rate vs. Maximum Longevity (Bubble Size = Body Mass)",
            opacity=0.75,
        )
        hr_grid = np.logspace(1, 3, 100)
        mins_per_year = 60 * 24 * 365.25
        fig2.add_trace(
            go.Scatter(
                x=hr_grid,
                y=1e9 / (hr_grid * mins_per_year),
                mode="lines",
                name="1.0 Billion Heartbeats Iso-line",
                line=dict(color="#e63946", dash="dash", width=2),
            )
        )
        fig2.add_trace(
            go.Scatter(
                x=hr_grid,
                y=2.5e9 / (hr_grid * mins_per_year),
                mode="lines",
                name="2.5 Billion Heartbeats Iso-line",
                line=dict(color="#457b9d", dash="dot", width=2),
            )
        )
        iconic_v2 = filtered_df[filtered_df["is_iconic"]].drop_duplicates("common_name")
        fig2.add_trace(
            go.Scatter(
                x=iconic_v2["heart_rate_bpm"],
                y=iconic_v2["longevity_years"],
                mode="text",
                text=iconic_v2["common_name"],
                textposition="top center",
                textfont=dict(size=10, color="#111"),
                name="Labels",
                showlegend=False,
            )
        )
        fig2.update_layout(height=530, showlegend=False)
        st.plotly_chart(fig2, width="stretch")

    with c2:
        fig2_hist = px.box(
            filtered_df[filtered_df["lifetime_heartbeats_billions"] < 6],
            x="trophic_level",
            y="lifetime_heartbeats_billions",
            color="trophic_level",
            labels={
                "trophic_level": "Trophic Guild",
                "lifetime_heartbeats_billions": "Lifetime Heartbeats (Billions)",
            },
            title="Lifetime Heartbeat Budget Distribution",
        )
        fig2_hist.add_hline(
            y=1.0, line_dash="dash", line_color="#e63946", annotation_text="1B Benchmark"
        )
        fig2_hist.update_layout(height=530, showlegend=False)
        st.plotly_chart(fig2_hist, width="stretch")

    st.markdown("---")
    st.subheader("💓 Live Heartbeat Simulator: Feel the Metabolic Pace")
    hb_col1, hb_col2 = st.columns([1, 2])
    with hb_col1:
        hb_choices = sorted(filtered_df["common_name"].dropna().unique().tolist())
        default_idx = hb_choices.index("Human") if "Human" in hb_choices else 0
        selected_hb_animal = st.selectbox(
            "Choose a mammal to visualize its resting pulse:",
            hb_choices,
            index=default_idx,
        )
        hb_row = filtered_df[filtered_df["common_name"] == selected_hb_animal].iloc[0]
        bpm_val = float(hb_row["heart_rate_bpm"])
        beat_duration_sec = 60.0 / max(bpm_val, 1.0)
        st.metric(
            "Resting Heart Rate",
            f"{bpm_val:.0f} bpm",
            f"1 beat every {beat_duration_sec:.2f} sec",
        )

    with hb_col2:
        anim_id = abs(hash(selected_hb_animal)) % 100000
        pulse_html = f"""
        <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; height:175px; background:#f8f9fa; border-radius:12px; border:1px solid #e9ecef;">
            <style>
                @keyframes heartbeat_{anim_id} {{
                    0%   {{ transform: scale(0.70); opacity: 0.75; }}
                    18%  {{ transform: scale(1.20); opacity: 1.0; }}
                    32%  {{ transform: scale(0.86); opacity: 0.85; }}
                    48%  {{ transform: scale(1.10); opacity: 0.95; }}
                    100% {{ transform: scale(0.70); opacity: 0.75; }}
                }}
                .pulse-circle-{anim_id} {{
                    width: 84px;
                    height: 84px;
                    border-radius: 50%;
                    background: radial-gradient(circle, #ff4d6d 0%, #c9184a 100%);
                    box-shadow: 0 0 24px rgba(230, 57, 70, 0.55);
                    animation: heartbeat_{anim_id} {beat_duration_sec:.3f}s infinite ease-in-out;
                }}
            </style>
            <div class="pulse-circle-{anim_id}"></div>
            <div style="margin-top:14px; font-family:sans-serif; font-size:14px; color:#222;">
                <b>{selected_hb_animal}</b> — <b>{bpm_val:.0f} BPM</b> ({hb_row['body_mass_kg']:.2f} kg)
            </div>
        </div>
        """
        st.markdown(pulse_html, unsafe_allow_html=True)

# ==============================================================================
# VISTA 3: FAST VS SLOW LIFE HISTORY (r/K SPECTRUM)
# ==============================================================================
with tab3:
    st.subheader("3. The Pace-of-Life Spectrum: Reproductive Speed vs. Body Size")
    st.markdown(
        "Small mammals invest in rapid reproduction (*r-strategists*: early maturity, large litters). Megafauna invest in survival (*K-strategists*: years to reach puberty, single offspring), creating a demographic bottleneck when facing human pressures."
    )

    col3_a, col3_b = st.columns(2)
    with col3_a:
        fig3a = px.scatter(
            filtered_df,
            x="maturity_years",
            y="offspring_per_year",
            color="iucn_status",
            color_discrete_map=IUCN_COLORS,
            category_orders={"iucn_status": IUCN_ORDER},
            log_x=True,
            log_y=True,
            hover_name="common_name",
            hover_data=["order", "body_mass_kg", "doubling_time_years"],
            labels={
                "maturity_years": "Age at Sexual Maturity (Years, log)",
                "offspring_per_year": "Offspring per Year (log)",
                "iucn_status": "IUCN Status",
            },
            title="Sexual Maturity Age vs. Annual Offspring Output",
            opacity=0.75,
        )
        fig3a.update_layout(height=500)
        st.plotly_chart(fig3a, width="stretch")

    with col3_b:
        top_orders = filtered_df["order"].value_counts().head(10).index
        fig3b = px.box(
            filtered_df[filtered_df["order"].isin(top_orders)],
            x="doubling_time_years",
            y="order",
            color="iucn_status",
            color_discrete_map=IUCN_COLORS,
            category_orders={"iucn_status": IUCN_ORDER},
            log_x=True,
            labels={
                "doubling_time_years": "Minimum Population Doubling Time (Years, log)",
                "order": "Top 10 Mammalian Orders",
                "iucn_status": "IUCN Status",
            },
            title="Population Recovery Time by Order & Extinction Risk",
        )
        fig3b.update_layout(height=500)
        st.plotly_chart(fig3b, width="stretch")

# ==============================================================================
# VISTA 4: GIANTS IN A SHRINKING WORLD (CONSERVATION & IUCN)
# ==============================================================================
with tab4:
    st.subheader("4. Why Giants Vanish First: Territory Demand, Slow Recovery & IUCN Risk")
    st.markdown(
        "Large mammals require vast territories ($Home\\ Range \\propto M^{1.05}$) at low population densities while recovering slowly from losses—making them disproportionately vulnerable to habitat fragmentation and hunting."
    )

    c4_1, c4_2 = st.columns([2.1, 1.1])
    with c4_1:
        fig4 = px.scatter(
            filtered_df,
            x="home_range_km2",
            y="doubling_time_years",
            color="iucn_status",
            color_discrete_map=IUCN_COLORS,
            category_orders={"iucn_status": IUCN_ORDER},
            size="body_mass_kg",
            size_max=35,
            log_x=True,
            log_y=True,
            hover_name="common_name",
            hover_data={
                "binomial": True,
                "biome_climate": True,
                "body_mass_kg": ":.1f",
                "home_range_km2": ":.2f",
                "doubling_time_years": ":.2f",
                "main_threats": True,
            },
            labels={
                "home_range_km2": "Home Range Area (km², log scale)",
                "doubling_time_years": "Population Doubling Time (Years, log scale)",
                "iucn_status": "IUCN Red List Status",
            },
            title="The Extinction Trap: Space Required vs. Population Recovery Time",
            opacity=0.78,
        )
        fig4.update_layout(height=540)
        st.plotly_chart(fig4, width="stretch")

    with c4_2:
        size_labels = ["<100 g", "0.1–1 kg", "1–10 kg", "10–100 kg", ">100 kg (Megafauna)"]
        mass_bins = pd.cut(
            filtered_df["body_mass_kg"],
            bins=[0, 0.1, 1, 10, 100, 1e6],
            labels=size_labels,
        )
        risk_by_size = (
            filtered_df.assign(size_class=mass_bins)
            .groupby(["size_class", "iucn_status"], observed=False)
            .size()
            .reset_index(name="count")
        )
        totals = risk_by_size.groupby("size_class", observed=False)["count"].transform("sum")
        risk_by_size["pct"] = np.where(totals > 0, risk_by_size["count"] / totals * 100, 0)

        fig4_bar = px.bar(
            risk_by_size,
            x="size_class",
            y="pct",
            color="iucn_status",
            color_discrete_map=IUCN_COLORS,
            category_orders={"size_class": size_labels, "iucn_status": IUCN_ORDER},
            barmode="stack",
            labels={
                "size_class": "Body Mass Class",
                "pct": "Share of Species (%)",
                "iucn_status": "IUCN Status",
            },
            title="Extinction Risk Escalates with Body Size",
        )
        fig4_bar.update_layout(height=540, yaxis_range=[0, 100], xaxis_tickangle=-25)
        st.plotly_chart(fig4_bar, width="stretch")

# ==============================================================================
# VISTA 5: SIMULATOR — DESIGN YOUR MAMMAL (BIOMA SPECIFICO & 6 METRICHE CLEAN)
# ==============================================================================
with tab5:
    st.subheader("5. Interactive Allometric Simulator: Design Your Mammal")
    st.markdown(
        "Name your creature and select its environment, climate/biome, diet, and body mass. The chart filters out unrelated ecosystems so you only compare your species against real mammals sharing its exact habitat."
    )

    sim_col1, sim_col2 = st.columns([1, 1.6])
    with sim_col1:
        custom_name = st.text_input(
            "Name Your Mammal",
            value="Panthera futura",
            max_chars=40,
            help="Your custom name appears directly on the chart and in Tab 6's Survival Stress-Test",
        )
        display_animal_name = custom_name.strip() if custom_name.strip() else "Your Mammal"

        sim_macro = st.radio(
            "1. Macro-Environment",
            ["Terrestrial", "Aquatic"],
            horizontal=True,
        )

        if sim_macro == "Terrestrial":
            terrestrial_biomes = [
                "All Terrestrial",
                "Forest (Tropical / Subtropical)",
                "Forest (Temperate / Boreal)",
                "Savanna & Grassland",
                "Desert & Shrubland",
                "Rocky Areas / Mountains",
            ]
            sim_biome = st.selectbox("2. Terrestrial Biome & Climate", terrestrial_biomes)
        else:
            aquatic_biomes = [
                "Marine (Saltwater / Ocean)",
                "Freshwater (Rivers, Lakes & Wetlands)",
            ]
            sim_biome = st.selectbox("2. Aquatic Environment", aquatic_biomes)

        sim_diet = st.radio(
            "3. Dietary Guild", ["Herbivore", "Omnivore", "Carnivore"], horizontal=True
        )

        log_mass = st.slider(
            "4. Adult Body Mass (log10 kg)",
            min_value=-2.7,
            max_value=5.1,
            value=1.85,
            step=0.05,
            help="-2.7 = 2g Shrew | 0 = 1kg | 1.85 = 70kg Human | 3.6 = 4t Elephant | 5.1 = 125t Blue Whale",
        )
        sim_mass_kg = 10**log_mass

        diet_mult = {"Herbivore": 0.95, "Omnivore": 1.0, "Carnivore": 1.15}[sim_diet]
        hr_diet_mult = {"Herbivore": 0.6, "Omnivore": 1.0, "Carnivore": 3.5}[sim_diet]

        sim_bmr_w = 3.4 * (sim_mass_kg**0.75) * diet_mult
        sim_kcal = sim_bmr_w * 20.64
        sim_hr_bpm = np.clip(241.0 * (sim_mass_kg**-0.25), 5, 1100)
        sim_life_yr = 11.8 * (sim_mass_kg**0.20)
        sim_home_range = 0.04 * (sim_mass_kg**1.05) * hr_diet_mult
        sim_doubling = np.log(2) / np.clip(1.1 * (sim_mass_kg**-0.26), 0.02, 5.0)
        reserve_500_indiv = sim_home_range * 250

        if sim_biome == "All Terrestrial":
            biome_pool = df[df["macro_env"] == "Terrestrial"].copy()
        else:
            biome_pool = df[df["biome_climate"] == sim_biome].copy()

        if biome_pool.empty:
            biome_pool = df.copy()

        biome_pool["dist"] = np.abs(np.log10(biome_pool["body_mass_kg"]) - log_mass)
        twin = biome_pool.sort_values("dist").iloc[0]

        st.success(
            f"**Closest Real Twin in {sim_biome}:** **{twin['common_name']}** (*{twin['binomial']}*) — Mass: {twin['body_mass_kg']:.2f} kg | IUCN: **{twin['iucn_status']}**"
        )

    with sim_col2:
        m1, m2, m3 = st.columns(3)
        m1.metric(
            "Body Mass",
            f"{sim_mass_kg:,.2f} kg" if sim_mass_kg < 1000 else f"{sim_mass_kg/1000:,.2f} tons",
        )
        m2.metric("Basal Metabolic Power", f"{sim_bmr_w:,.1f} Watts")
        m3.metric("Daily Energy Need", f"{sim_kcal:,.0f} kcal/day")

        m4, m5, m6 = st.columns(3)
        m4.metric("Resting Heart Rate", f"{sim_hr_bpm:.0f} bpm")
        m5.metric("Expected Max Lifespan", f"{sim_life_yr:.1f} years")
        m6.metric("Pop. Doubling Time", f"{sim_doubling:.2f} years")

        st.info(
            f"👉 Ready to test if **{display_animal_name}** would survive in the wild? Open **Tab 6: Survival Stress-Test** to simulate real protected reserves and IUCN threats for *{sim_biome}*!"
        )

        fig_sim = px.scatter(
            biome_pool,
            x="body_mass_kg",
            y="bmr_watts",
            color="trophic_level",
            log_x=True,
            log_y=True,
            opacity=0.55,
            hover_name="common_name",
            hover_data={
                "binomial": True,
                "order": True,
                "biome_climate": True,
                "body_mass_kg": ":.2f",
                "bmr_watts": ":.1f",
            },
            labels={
                "body_mass_kg": "Body Mass (kg, log scale)",
                "bmr_watts": "Metabolic Rate (Watts, log scale)",
                "trophic_level": "Diet",
            },
            title=f"{display_animal_name} vs. Real Mammals in {sim_biome} (n = {len(biome_pool)})",
        )
        fig_sim.add_trace(
            go.Scatter(
                x=[sim_mass_kg],
                y=[sim_bmr_w],
                mode="markers+text",
                text=[f"★ {display_animal_name}"],
                textposition="top center",
                textfont=dict(size=12, color="#e63946"),
                marker=dict(
                    size=17, color="#e63946", symbol="star", line=dict(width=1, color="black")
                ),
                name=display_animal_name,
                hovertemplate=(
                    f"<b>★ {display_animal_name}</b><br>"
                    f"Habitat: {sim_biome}<br>"
                    f"Diet: {sim_diet}<br>"
                    "Body Mass: %{x:,.2f} kg<br>"
                    "Metabolic Rate: %{y:,.1f} W<extra></extra>"
                ),
            )
        )
        fig_sim.update_layout(height=390, legend=dict(orientation="h", y=-0.2))
        st.plotly_chart(fig_sim, width="stretch")

# ==============================================================================
# VISTA 6: SURVIVAL & RESERVE STRESS-TEST (COLLEGATA ALL'ANIMALE CREATO)
# ==============================================================================
with tab6:
    st.subheader(f"6. Conservation Stress-Test: Would '{display_animal_name}' Survive in the Wild?")
    st.markdown(
        f"Using the territory demand (**{sim_home_range:,.2f} km² / individual**) and recovery speed (**{sim_doubling:.2f} yrs** doubling time) of **{display_animal_name}** in **{sim_biome}**, we test how many individuals real protected reserves can support and which IUCN threats endanger similar species."
    )

    if reserve_500_indiv > 25000 or (sim_mass_kg > 150 and sim_doubling > 4.0):
        pred_status = "Critically Endangered"
    elif reserve_500_indiv > 5000 or (sim_mass_kg > 40 and sim_doubling > 2.5):
        pred_status = "Endangered"
    elif reserve_500_indiv > 800 or sim_mass_kg > 8:
        pred_status = "Vulnerable"
    else:
        pred_status = "Least Concern"

    s1, s2, s3, s4 = st.columns(4)
    s1.metric("Individual Territory", f"{sim_home_range:,.2f} km²")
    s2.metric("Min. Viable Reserve (500 ind.)", f"{reserve_500_indiv:,.0f} km²")
    s3.metric("Predicted IUCN Status", pred_status)
    s4.metric("Closest Ecological Twin", twin["common_name"], f"Real IUCN: {twin['iucn_status']}")

    st.markdown("---")

    col6_left, col6_right = st.columns([1.3, 1])

    with col6_left:
        target_biome_key = (
            "Savanna & Grassland" if sim_biome == "All Terrestrial" else sim_biome
        )
        reserves_list = BIOME_RESERVES.get(
            target_biome_key, BIOME_RESERVES["Forest (Tropical / Subtropical)"]
        )

        res_rows = []
        for park_name, area_km2 in reserves_list:
            max_pop = int(area_km2 / max(sim_home_range, 0.0001))
            viability = (
                "Viable Population (≥500)"
                if max_pop >= 500
                else ("Fragile (50–499)" if max_pop >= 50 else "Local Extinction Risk (<50)")
            )
            res_rows.append(
                {
                    "Protected Reserve": park_name,
                    "Area (km²)": area_km2,
                    "Supported Individuals": max_pop,
                    "Viability": viability,
                }
            )
        res_df = pd.DataFrame(res_rows)

        viability_colors = {
            "Viable Population (≥500)": "#2a9d8f",
            "Fragile (50–499)": "#e9c46a",
            "Local Extinction Risk (<50)": "#e63946",
        }

        fig_res = px.bar(
            res_df,
            x="Supported Individuals",
            y="Protected Reserve",
            color="Viability",
            color_discrete_map=viability_colors,
            orientation="h",
            text="Supported Individuals",
            log_x=True,
            hover_data={"Area (km²)": ":,.0f"},
            title=f"How Many '{display_animal_name}' Can Real Reserves Support?",
        )
        fig_res.add_vline(
            x=500,
            line_dash="dash",
            line_color="#1d3557",
            annotation_text="MVP Threshold (500 individuals)",
            annotation_position="top right",
        )
        fig_res.update_traces(texttemplate="%{text:,}", textposition="outside")
        fig_res.update_layout(height=430, xaxis_title="Max Supported Population (log scale)")
        st.plotly_chart(fig_res, width="stretch")

    with col6_right:
        lower_m = sim_mass_kg / 5.0
        upper_m = sim_mass_kg * 5.0
        cohort = biome_pool[
            (biome_pool["body_mass_kg"] >= lower_m) & (biome_pool["body_mass_kg"] <= upper_m)
        ]
        if len(cohort) < 5:
            cohort = biome_pool

        threats_series = cohort["main_threats"].dropna().str.split("; ").explode()
        threats_series = threats_series[threats_series != "No major threat recorded"]

        if not threats_series.empty:
            top_th = threats_series.value_counts().head(6).reset_index()
            top_th.columns = ["IUCN Threat", "Species Affected"]
            fig_th = px.bar(
                top_th,
                x="Species Affected",
                y="IUCN Threat",
                orientation="h",
                color="Species Affected",
                color_continuous_scale="OrRd",
                title=f"Top Real IUCN Threats in {sim_biome} (Similar Body Size)",
            )
            fig_th.update_layout(
                height=430,
                yaxis=dict(autorange="reversed"),
                showlegend=False,
                coloraxis_showscale=False,
            )
            st.plotly_chart(fig_th, width="stretch")
        else:
            st.info("No major recorded IUCN threats for this specific size cohort.")

# ==============================================================================
# VISTA 7: METHODOLOGY & DATA QUALITY
# ==============================================================================
with tab7:
    st.subheader("7. Methodology, Data Integration & Limitations")
    st.markdown(
        """
        ### Dataset Architecture & Integration
        1. **PanTHERIA v1.0 (`PanTHERIA_1-0_WR05_Aug2008.txt`):** 5,416 mammal species records across 26 orders (*Wilson & Reeder 2005* taxonomy). Sentinel missing values (`-999`) were converted to `NaN`, deduplicated on scientific binomial (`0` duplicates), retaining **3,542 unique species** with empirically validated adult body mass.
        2. **IUCN Red List Global Assessments (`assessments.csv`, `common_names.csv`, `threats.csv`, `habitats.csv`):** Merged via scientific binomial name (`MSW05_Binomial` = `scientificName`) to attach conservation status (`LC`, `VU`, `EN`, `CR`), English common names, primary extinction threats, and specific habitat/climate classifications (`Terrestrial` vs `Aquatic` biomes).

        ### Handling Missing Physiological Measurements
        In PanTHERIA, body mass has 100% coverage among retained species, whereas direct respirometry (`18-1_BasalMetRate_mLO2hr`) is available for ~573 species and home range for ~707 species. To preserve visual completeness across all 3,542 species without distorting empirical patterns:
        - **Measured values** are converted directly to standard SI units ($1\\ \\text{mL O}_2/\\text{hr} = 0.005583\\ \\text{W}$) and flagged (`bmr_measured = True`).
        - **Unmeasured physiological traits** are imputed via established mammalian allometric equations ($BMR = 3.4 M^{0.75}$, $f_H = 241 M^{-0.25}$, $T_{\\max} = 11.8 M^{0.20}$) and can be filtered out anytime using the sidebar toggle.
        """ 
    )

    raw_coverage = pd.DataFrame(
        {
            "Trait": [
                "Adult Body Mass (g)",
                "IUCN Red List Status & Habitat",
                "Litter Size",
                "Max Longevity",
                "Sexual Maturity Age",
                "Home Range (km²)",
                "Basal Metabolic Rate",
            ],
            "Empirical Coverage (%)": [100.0, 100.0, 70.6, 28.6, 29.7, 20.0, 16.2],
        }
    )
    fig_cov = px.bar(
        raw_coverage,
        x="Empirical Coverage (%)",
        y="Trait",
        orientation="h",
        text="Empirical Coverage (%)",
        title="Data Completeness Across Retained Species (n = 3,542)",
        color="Empirical Coverage (%)",
        color_continuous_scale="Teal",
    )
    fig_cov.update_traces(texttemplate="%{text:.1f}%", textposition="outside")
    fig_cov.update_layout(height=360, xaxis_range=[0, 115], showlegend=False)
    st.plotly_chart(fig_cov, width="stretch")