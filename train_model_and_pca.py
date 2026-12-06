import json
import os
import numpy as np
import pandas as pd
from sklearn.decomposition import PCA
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import GroupKFold
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

IN_CSV_PATH = "data/mammals_clean.csv"
OUT_JSON_PATHS = [
    "web/public/data/model_pca.json",
    "public/data/model_pca.json",
]

BIO_NUM_COLS = ["body_mass_g", "longevity_years", "gestation_days", "litter_size"]
ECO_CAT_COLS = ["foraging_stratum", "habitat_bin", "trophic_level", "activity_cycle"]
ALL_8_COLS = BIO_NUM_COLS + ECO_CAT_COLS


def eval_group_cv_auc(X: pd.DataFrame, y: np.ndarray, groups: pd.Series, seed: int = 42):
    n_groups = groups.nunique()
    n_splits = min(5, max(2, n_groups))
    gkf = GroupKFold(n_splits=n_splits)
    oof_preds = np.full(len(y), np.nan)

    for train_idx, val_idx in gkf.split(X, y, groups=groups):
        if len(np.unique(y[val_idx])) < 2:
            continue
        model = make_pipeline(
            StandardScaler(),
            LogisticRegression(max_iter=1000, random_state=seed),
        )
        model.fit(X.iloc[train_idx], y[train_idx])
        oof_preds[val_idx] = model.predict_proba(X.iloc[val_idx])[:, 1]

    mask = ~np.isnan(oof_preds)
    auc = float(roc_auc_score(y[mask], oof_preds[mask]))

    rng = np.random.default_rng(seed)
    y_m = y[mask]
    p_m = oof_preds[mask]
    boot_aucs = []
    for _ in range(500):
        idx = rng.integers(0, len(y_m), size=len(y_m))
        if len(np.unique(y_m[idx])) < 2:
            continue
        boot_aucs.append(roc_auc_score(y_m[idx], p_m[idx]))

    ci_low = float(np.percentile(boot_aucs, 2.5)) if boot_aucs else auc
    ci_high = float(np.percentile(boot_aucs, 97.5)) if boot_aucs else auc
    return {
        "auc": round(auc, 4),
        "ci95_low": round(ci_low, 4),
        "ci95_high": round(ci_high, 4),
        "n_eval": int(mask.sum()),
    }


def build_feature_matrix(df: pd.DataFrame, mode: str, reference_columns: list[str] | None = None):
    parts = []
    if mode in ("bio", "both"):
        bio_df = pd.DataFrame(index=df.index)
        for col in BIO_NUM_COLS:
            bio_df[f"log_{col}"] = np.log(np.maximum(df[col].astype(float), 1e-6))
        parts.append(bio_df)

    if mode in ("eco", "both"):
        eco_df = pd.get_dummies(
            df[ECO_CAT_COLS].astype(str),
            prefix=ECO_CAT_COLS,
            drop_first=True,
            dtype=float,
        )
        parts.append(eco_df)

    X = pd.concat(parts, axis=1)
    if reference_columns is not None:
        X = X.reindex(columns=reference_columns, fill_value=0.0)
    return X


def train_and_export():
    if not os.path.exists(IN_CSV_PATH):
        raise FileNotFoundError(f"File non trovato: {IN_CSV_PATH}")

    df = pd.read_csv(IN_CSV_PATH)
    df_model = df.dropna(subset=ALL_8_COLS + ["family", "is_threatened"]).copy()
    df_model["family"] = df_model["family"].astype(str).str.strip()
    df_model = df_model[df_model["family"] != ""].copy()

    y = df_model["is_threatened"].astype(int).to_numpy()
    groups = df_model["family"]

    X_bio = build_feature_matrix(df_model, "bio")
    X_eco = build_feature_matrix(df_model, "eco")
    X_both = build_feature_matrix(df_model, "both")

    metrics = {
        "biology_only": eval_group_cv_auc(X_bio, y, groups, seed=42),
        "ecology_only": eval_group_cv_auc(X_eco, y, groups, seed=42),
        "combined": eval_group_cv_auc(X_both, y, groups, seed=42),
    }

    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X_both)
    clf = LogisticRegression(max_iter=1000, random_state=42)
    clf.fit(X_scaled, y)

    # 200 ricampionamenti bootstrap per intervallo di confidenza reale nel simulatore
    rng = np.random.default_rng(42)
    unique_families = groups.unique()
    family_to_indices = {fam: np.where(groups.to_numpy() == fam)[0] for fam in unique_families}
    bootstrap_models = []
    for _ in range(200):
        sampled_fams = rng.choice(unique_families, size=len(unique_families), replace=True)
        boot_idx = np.concatenate([family_to_indices[f] for f in sampled_fams])
        if len(np.unique(y[boot_idx])) < 2:
            continue
        b_clf = LogisticRegression(max_iter=600, random_state=42)
        b_clf.fit(X_scaled[boot_idx], y[boot_idx])
        bootstrap_models.append({
            "b0": round(float(b_clf.intercept_[0]), 4),
            "w": [round(float(c), 4) for c in b_clf.coef_[0]],
        })

    all_train_probs = clf.predict_proba(X_scaled)[:, 1]
    q33, q66 = np.percentile(all_train_probs, [33.33, 66.67])

    feature_names = list(X_both.columns)
    coefs = dict(zip(feature_names, [float(c) for c in clf.coef_[0]]))
    means = dict(zip(feature_names, [float(m) for m in scaler.mean_]))
    scales = dict(zip(feature_names, [float(s if s > 0 else 1.0) for s in scaler.scale_]))

    pca = PCA(n_components=2, random_state=42)
    coords_2d = pca.fit_transform(X_scaled)

    loadings = {
        "pc1": {feat: float(val) for feat, val in zip(feature_names, pca.components_[0])},
        "pc2": {feat: float(val) for feat, val in zip(feature_names, pca.components_[1])},
    }

    ranges = {}
    for col in BIO_NUM_COLS:
        s = df_model[col].astype(float)
        ranges[col] = {
            "min": float(s.min()),
            "max": float(s.max()),
            "p05": float(np.percentile(s, 5)),
            "p95": float(np.percentile(s, 95)),
            "median": float(np.median(s)),
        }

    categories = {
        col: sorted(df_model[col].astype(str).unique().tolist())
        for col in ECO_CAT_COLS
    }

    projected_species = []
    for i, (_, row) in enumerate(df_model.iterrows()):
        projected_species.append(
            {
                "binomial": row["binomial"],
                "common_name": row["common_name"],
                "order": row["order"],
                "family": row["family"],
                "size_class": row["size_class"],
                "iucn_category": row["iucn_category"],
                "is_threatened": int(row["is_threatened"]),
                "body_mass_g": float(row["body_mass_g"]),
                "longevity_years": float(row["longevity_years"]),
                "gestation_days": float(row["gestation_days"]),
                "litter_size": float(row["litter_size"]),
                "foraging_stratum": str(row["foraging_stratum"]),
                "habitat_bin": str(row["habitat_bin"]),
                "trophic_level": str(row["trophic_level"]),
                "activity_cycle": str(row["activity_cycle"]),
                "pc1": round(float(coords_2d[i, 0]), 4),
                "pc2": round(float(coords_2d[i, 1]), 4),
                "pred_prob": round(float(all_train_probs[i]), 4),
            }
        )

    payload = {
        "meta": {
            "n_complete_species": int(len(df_model)),
            "n_families": int(groups.nunique()),
            "threatened_rate": round(float(y.mean()), 4),
            "cv_scheme": "GroupKFold by family (seed=42)",
        },
        "auc_by_model": metrics,
        "logistic_model": {
            "intercept": float(clf.intercept_[0]),
            "feature_names": feature_names,
            "coefficients": coefs,
            "scaler_mean": means,
            "scaler_scale": scales,
            "bootstrap_models": bootstrap_models,
            "risk_thresholds": {
                "low_max": round(float(q33), 4),
                "high_min": round(float(q66), 4),
            },
        },
        "pca": {
            "explained_variance_ratio": [round(float(v), 4) for v in pca.explained_variance_ratio_],
            "loadings": loadings,
            "species_points": projected_species,
        },
        "input_ranges": ranges,
        "categories": categories,
    }

    for out_path in OUT_JSON_PATHS:
        parent = os.path.dirname(out_path)
        if os.path.exists(parent) or out_path.startswith("web/"):
            os.makedirs(parent, exist_ok=True)
            with open(out_path, "w", encoding="utf-8") as f:
                json.dump(payload, f, ensure_ascii=False)
            print(f"[OK] Aggiornato con {len(bootstrap_models)} bootstrap models: {out_path}")


if __name__ == "__main__":
    train_and_export()