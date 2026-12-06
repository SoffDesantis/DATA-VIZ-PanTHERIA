import json
import os
import numpy as np
import pandas as pd

RAW_PATH = "data/trait_data_reported.csv"
IUCN_PATH = "data/assessments.csv"
COMMON_PATH = "data/common_names.csv"
THREATS_PATH = "data/threats.csv"
HABITATS_PATH = "data/habitats.csv"

OUT_CSV_PATH = "data/mammals_clean.csv"
OUT_JSON_PATHS = [
    "web/public/data/mammals_clean.json",
    "public/data/mammals_clean.json",
]
OUT_AUDIT_PATHS = [
    "web/public/data/cleaning_audit.json",
    "public/data/cleaning_audit.json",
]

ICONIC_SPECIES = {
    "Suncus etruscus": ("Etruscan Shrew", "Least Concern"),
    "Mus musculus": ("House Mouse", "Least Concern"),
    "Rattus norvegicus": ("Brown Rat", "Least Concern"),
    "Myotis lucifugus": ("Little Brown Bat", "Endangered"),
    "Desmodus rotundus": ("Common Vampire Bat", "Least Concern"),
    "Pteropus vampyrus": ("Large Flying Fox", "Endangered"),
    "Oryctolagus cuniculus": ("European Rabbit", "Endangered"),
    "Canis lupus": ("Gray Wolf", "Least Concern"),
    "Panthera tigris": ("Tiger", "Endangered"),
    "Panthera leo": ("Lion", "Vulnerable"),
    "Ursus maritimus": ("Polar Bear", "Vulnerable"),
    "Pongo pygmaeus": ("Bornean Orangutan", "Critically Endangered"),
    "Gorilla gorilla": ("Western Gorilla", "Critically Endangered"),
    "Loxodonta africana": ("African Bush Elephant", "Endangered"),
    "Diceros bicornis": ("Black Rhinoceros", "Critically Endangered"),
    "Balaenoptera musculus": ("Blue Whale", "Endangered"),
}

# Solo specie viventi valutate empiricamente (esclude DD, EX ed EW come da scaletta)
IUCN_LIVING_MAP = {
    "LC": "Least Concern",
    "NT": "Near Threatened",
    "VU": "Vulnerable",
    "EN": "Endangered",
    "CR": "Critically Endangered",
    "Least Concern": "Least Concern",
    "Near Threatened": "Near Threatened",
    "Vulnerable": "Vulnerable",
    "Endangered": "Endangered",
    "Critically Endangered": "Critically Endangered",
}

THREATENED_CATEGORIES = {"Vulnerable", "Endangered", "Critically Endangered"}

TROPHIC_MAP = {
    1.0: "Herbivore",
    2.0: "Omnivore",
    3.0: "Carnivore",
}

STRATUM_MAP = {
    "G": "Ground",
    "Ar": "Arboreal",
    "A": "Aerial",
    "S": "Scansorial",
    "M": "Marine",
}

ACTIVITY_MAP = {
    1.0: "Nocturnal",
    2.0: "Crepuscular / Cathemeral",
    3.0: "Diurnal",
}


def assign_size_class(mass_g):
    if mass_g < 100:
        return "micro"
    if mass_g < 1_000:
        return "small"
    if mass_g < 10_000:
        return "medium"
    if mass_g < 100_000:
        return "large"
    return "mega"


def clean_combine():
    os.makedirs("data", exist_ok=True)
    if not os.path.exists(RAW_PATH):
        raise FileNotFoundError(f"File COMBINE non trovato in {RAW_PATH}")
    if not os.path.exists(IUCN_PATH):
        raise FileNotFoundError(f"File IUCN non trovato in {IUCN_PATH}")

    df = pd.read_csv(RAW_PATH, na_values=["NA", "NaN", "", "Not recognised"])
    initial_rows = int(len(df))

    fallback_binomial = (
        df["genus"].astype(str).str.strip() + " " + df["species"].astype(str).str.strip()
    )
    df["binomial"] = df["iucn2020_binomial"].fillna(fallback_binomial).astype(str).str.strip()

    core_cols = [
        "adult_mass_g",
        "max_longevity_d",
        "gestation_length_d",
        "litter_size_n",
        "trophic_level",
        "foraging_stratum",
        "activity_cycle",
        "habitat_breadth_n",
    ]

    df["_completeness"] = df[core_cols].notna().sum(axis=1)
    df = (
        df.sort_values("_completeness", ascending=False)
        .drop_duplicates(subset=["binomial"])
        .drop(columns=["_completeness"])
        .copy()
    )
    unique_species_rows = int(len(df))

    df = df.rename(
        columns={
            "adult_mass_g": "body_mass_g",
            "gestation_length_d": "gestation_days",
            "litter_size_n": "litter_size",
            "habitat_breadth_n": "habitat_breadth",
            "trophic_level": "trophic_code",
            "foraging_stratum": "foraging_stratum_code",
            "activity_cycle": "activity_cycle_code",
        }
    )

    # 1. Filtro massa corporea adulta > 0
    df = df[df["body_mass_g"].notna() & (df["body_mass_g"] > 0)].copy()
    after_mass_rows = int(len(df))
    df["body_mass_kg"] = df["body_mass_g"] / 1000.0
    df["size_class"] = df["body_mass_g"].apply(assign_size_class)

    # 2. Merge IUCN Assessments & esclusioni (DD, EX, EW, non abbinate)
    iucn_df = pd.read_csv(IUCN_PATH).rename(
        columns={"scientificName": "binomial", "redlistCategory": "raw_status"}
    )
    iucn_df["binomial"] = iucn_df["binomial"].astype(str).str.strip()
    iucn_df = iucn_df[["binomial", "raw_status"]].drop_duplicates("binomial")
    df = df.merge(iucn_df, on="binomial", how="left")

    for sp, (_, fallback_status) in ICONIC_SPECIES.items():
        mask = (df["binomial"] == sp) & df["raw_status"].isna()
        df.loc[mask, "raw_status"] = fallback_status

    dd_excluded = int(df["raw_status"].isin(["DD", "Data Deficient"]).sum())
    ex_ew_excluded = int(
        df["raw_status"].isin(["EX", "EW", "Extinct", "Extinct in the Wild"]).sum()
    )
    unmatched_excluded = int(df["raw_status"].isna().sum())

    df["iucn_category"] = df["raw_status"].map(IUCN_LIVING_MAP)
    df = df[df["iucn_category"].notna()].copy()
    df["is_threatened"] = df["iucn_category"].isin(THREATENED_CATEGORIES).astype(int)

    # 3. Variabili biologiche e ecologiche
    df["longevity_years"] = np.where(
        df["max_longevity_d"].notna() & (df["max_longevity_d"] > 0),
        df["max_longevity_d"] / 365.25,
        np.nan,
    )
    df["gestation_days"] = np.where(
        df["gestation_days"].notna() & (df["gestation_days"] > 0),
        df["gestation_days"],
        np.nan,
    )
    df["litter_size"] = np.where(
        df["litter_size"].notna() & (df["litter_size"] > 0),
        df["litter_size"],
        np.nan,
    )
    df["habitat_breadth"] = np.where(
        df["habitat_breadth"].notna() & (df["habitat_breadth"] > 0),
        df["habitat_breadth"],
        np.nan,
    )
    df["habitat_bin"] = np.where(
        df["habitat_breadth"].isna(),
        None,
        np.where(
            df["habitat_breadth"] == 1,
            "1",
            np.where(df["habitat_breadth"] == 2, "2", "3+"),
        ),
    )

    # Frequenza cardiaca stimata da massa (dichiarata come derivata/parzialmente circolare in Vista 2)
    df["heart_rate_bpm"] = np.clip(241.0 * (df["body_mass_kg"] ** -0.25), 5.0, 1100.0)
    df["lifetime_heartbeats_billions"] = np.where(
        df["longevity_years"].notna(),
        (df["heart_rate_bpm"] * 525_600.0 * df["longevity_years"]) / 1e9,
        np.nan,
    )

    df["trophic_level"] = df["trophic_code"].map(TROPHIC_MAP)
    df["foraging_stratum"] = (
        df["foraging_stratum_code"].astype(str).str.strip().map(STRATUM_MAP)
    )
    df["activity_cycle"] = df["activity_cycle_code"].map(ACTIVITY_MAP)

    # 4. Regola oggettiva sullo strato Marino (soglia n >= 30 dopo esclusione DD/EX/EW)
    marine_count_before = int((df["foraging_stratum"] == "Marine").sum())
    marine_excluded = False
    if marine_count_before < 30:
        df = df[df["foraging_stratum"] != "Marine"].copy()
        marine_excluded = True

    # 5. Common names
    df["common_name"] = df["binomial"]
    if os.path.exists(COMMON_PATH):
        cn_df = pd.read_csv(COMMON_PATH)
        if "language" in cn_df.columns:
            lang_col = cn_df["language"].astype(str).str.lower()
            cn_df = cn_df[lang_col.isin(["eng", "english"])]
        if "main" in cn_df.columns:
            cn_df = cn_df.sort_values("main", ascending=False)
        cn_df = cn_df.rename(columns={"scientificName": "binomial", "name": "iucn_common"})
        cn_df["binomial"] = cn_df["binomial"].astype(str).str.strip()
        cn_df = cn_df[["binomial", "iucn_common"]].dropna().drop_duplicates("binomial")
        df = df.merge(cn_df, on="binomial", how="left")
        df["common_name"] = df["iucn_common"].fillna(df["binomial"])
        df = df.drop(columns=["iucn_common"])

    for sp, (cname, _) in ICONIC_SPECIES.items():
        df.loc[df["binomial"] == sp, "common_name"] = cname
    df["is_iconic"] = df["binomial"].isin(ICONIC_SPECIES)

    keep_cols = [
        "order",
        "family",
        "binomial",
        "common_name",
        "is_iconic",
        "iucn_category",
        "is_threatened",
        "size_class",
        "body_mass_g",
        "body_mass_kg",
        "longevity_years",
        "gestation_days",
        "litter_size",
        "heart_rate_bpm",
        "lifetime_heartbeats_billions",
        "foraging_stratum",
        "habitat_breadth",
        "habitat_bin",
        "trophic_level",
        "activity_cycle",
    ]
    df = df[keep_cols].copy()

    # Calcolo conteggi per audit e casi completi per vista
    complete_8_mask = df[
        [
            "body_mass_g",
            "longevity_years",
            "gestation_days",
            "litter_size",
            "foraging_stratum",
            "habitat_breadth",
            "trophic_level",
            "activity_cycle",
        ]
    ].notna().all(axis=1)

    audit = {
        "steps": [
            {"label": "Righe iniziali COMBINE (reported)", "count": initial_rows},
            {"label": "Specie uniche (deduplicate su binomial)", "count": unique_species_rows},
            {"label": "Con massa corporea adulta > 0", "count": after_mass_rows},
            {"label": "Escluse: Data Deficient (DD)", "count": -dd_excluded},
            {"label": "Escluse: Estinte (EX / EW)", "count": -ex_ew_excluded},
            {"label": "Escluse: Non abbinate a IUCN Red List", "count": -unmatched_excluded},
            {
                "label": "Regola strato Marino (soglia n >= 30)",
                "count": -marine_count_before if marine_excluded else 0,
                "note": (
                    f"Escluse {marine_count_before} specie marine (< 30)"
                    if marine_excluded
                    else f"Mantenute {marine_count_before} specie marine (>= 30)"
                ),
            },
            {"label": "Totale specie valide nel dataset finale", "count": int(len(df))},
        ],
        "view_completeness": {
            "vista1_waffle": int(len(df)),
            "vista2_longevity": int(df["longevity_years"].notna().sum()),
            "vista2_gestation": int(df["gestation_days"].notna().sum()),
            "vista3_reproduction": int(
                (df["gestation_days"].notna() & df["litter_size"].notna()).sum()
            ),
            "vista4_stratum_habitat": int(
                (df["foraging_stratum"].notna() & df["habitat_bin"].notna()).sum()
            ),
            "vista5_activity_diet": int(
                (df["activity_cycle"].notna() & df["trophic_level"].notna()).sum()
            ),
            "vista6_7_complete_8_vars": int(complete_8_mask.sum()),
        },
        "stratum_counts": df["foraging_stratum"].value_counts(dropna=False).to_dict(),
        "iucn_counts": df["iucn_category"].value_counts().to_dict(),
    }

    df.to_csv(OUT_CSV_PATH, index=False)

    records = [
        {
            k: (None if pd.isna(v) else (v.item() if hasattr(v, "item") else v))
            for k, v in row.items()
        }
        for row in df.astype(object).to_dict(orient="records")
    ]

    for out_json in OUT_JSON_PATHS:
        parent = os.path.dirname(out_json)
        if os.path.exists(parent) or out_json.startswith("web/"):
            os.makedirs(parent, exist_ok=True)
            with open(out_json, "w", encoding="utf-8") as f:
                json.dump(records, f, ensure_ascii=False, allow_nan=False)

    for out_audit in OUT_AUDIT_PATHS:
        parent = os.path.dirname(out_audit)
        if os.path.exists(parent) or out_audit.startswith("web/"):
            os.makedirs(parent, exist_ok=True)
            with open(out_audit, "w", encoding="utf-8") as f:
                json.dump(audit, f, ensure_ascii=False, indent=2)

    print("\n================ AUDIT PULIZIA & COVERAGE ================")
    for s in audit["steps"]:
        extra = f"  [{s['note']}]" if "note" in s else ""
        print(f"{s['label']:<44} {s['count']:>6}{extra}")
    print("----------------------------------------------------------")
    print("Strati ecologici:", audit["stratum_counts"])
    print("Casi completi per vista:", audit["view_completeness"])
    print("==========================================================\n")


if __name__ == "__main__":
    clean_combine()