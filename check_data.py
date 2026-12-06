import json

import pandas as pd

a = json.load(open("web/public/data/audit.json", encoding="utf-8"))

print("Data Deficient per strato:")
for k, v in a["data_deficient"]["by_stratum"].items():
    print(f"  {k:<12} {v['n_dd']}/{v['n_assessed']} = {100 * v['n_dd'] / v['n_assessed']:.0f}%")

print("\nData Deficient per attivita':")
for k, v in a["data_deficient"]["by_activity"].items():
    print(f"  {k:<26} {v['n_dd']}/{v['n_assessed']} = {100 * v['n_dd'] / v['n_assessed']:.0f}%")

df = pd.read_csv("data/mammals_clean.csv")
ok = (
    df[["longevity_measured", "gestation_measured", "litter_measured", "habitat_breadth_measured"]].all(axis=1)
    & (df.foraging_stratum != "Unknown")
    & (df.trophic_level != "Unknown")
    & (df.activity_cycle != "Unknown")
)
print(
    f"\nMinacciate: tutte {100 * df.threatened.mean():.1f}%  |  "
    f"8 variabili complete {100 * df[ok].threatened.mean():.1f}% (n={ok.sum()})"
)

raw = pd.read_csv("data/trait_data_reported.csv", na_values=["NA", "NaN", "", "Not recognised"])
iu = pd.read_csv("data/assessments.csv")
raw["binomial"] = (
    raw["iucn2020_binomial"].fillna(raw["genus"].astype(str) + " " + raw["species"].astype(str)).str.strip()
)
raw = raw[raw.adult_mass_g > 0].drop_duplicates("binomial")
miss = raw[~raw.binomial.isin(iu.scientificName.astype(str).str.strip())]
print(f"\nNon trovate in IUCN: {len(miss)}")
print("Per ordine:")
print(miss["order"].value_counts().head(8).to_string())
print("\nEsempi di nomi:")
print(miss.binomial.head(15).tolist())
