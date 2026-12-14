# The mammal survival guide
### Born slow, living fragile? An explorable explanation of extinction risk in mammals

**Data Visualisation · LUISS · Final project 2026**

**Central question:** does a mammal's extinction risk depend more on **how it is built** (body traits) or on **how it lives** (lifestyle traits)?

We follow 4,764 mammal species through 8 short chapters. Each chapter asks one question, lets the reader explore a chart, and then reveals the insight with a **"Click to discover the insight"** button. The story ends with three takeaways and a section on data cleaning and limits.

---

## 1. How to run the project

The finished web app is already built in the folder **`web/dist/`**. You only need Python 3 (no Node.js, no installation).

**Windows:** double-click **`START_APP_Windows.bat`**.
**macOS / Linux:** open a terminal in this folder and run `sh START_APP_Mac_Linux.sh`.

Both scripts start a small local web server and open **http://localhost:8000** in the browser. Keep the black window open while you use the app; close it to stop.

Manual alternative (any computer with Python 3):

```bash
cd web/dist
python -m http.server 8000      # on macOS/Linux you may need: python3 -m http.server 8000
# then open http://localhost:8000
```

> Why a local server? Browsers block a page opened with a double-click (`file://`) from loading the data files. A local server solves this; the app still works fully offline.
> Fonts (Cinzel, Libre Baskerville) come from Google Fonts; offline, the browser uses Georgia and everything else works the same.

### Rebuild everything from the raw data (optional)

```bash
pip install -r requirements.txt
python prepare_data.py               # 1. cleaning: COMBINE + IUCN -> web/public/data/mammals_clean.json
python train_model_and_pca.py        # 2. logistic model + PCA -> web/public/data/model_pca.json
python python/generate_vista_03.py   # 3. Python chart (Chapter 03) -> web/public/vista_03_reproduction.html
cd web
npm install                          # needs Node.js 20 or newer
npm run dev                          # development server, or:
npm run build                        # writes the static site to web/dist/
```

---

## 2. The story and the visualizations

| # | Chapter | Chart | Built with | Main interaction |
|---|---------|-------|-----------|------------------|
| 01 | The problem | Waffle chart, 1 square = 1 species | JavaScript (React + SVG) | Click an IUCN category to filter **all** charts |
| 02 | Body: size | Log-log scatter + risk curve with 95% CI | JavaScript (Canvas + SVG) | Switch lifespan / pregnancy; filter by order |
| 03 | Body: babies | Scatter with marginal density curves | **Python (Plotly)** | Size-class buttons; "slow corner" toggle; synced with the global filters |
| 04 | Lifestyle: where | Mosaic (Marimekko) chart | JavaScript (SVG) | Observed vs same-body-size %; click a box to list its species |
| 05 | Lifestyle: how | Radial "ecological clock" | JavaScript (SVG) | Isolate a slice; observed vs same-body-size % |
| 06 | Big picture | Beeswarm + parallel coordinates | JavaScript (Canvas + SVG) | Body / lifestyle tabs; highlight endangered; multi-category filter |
| 07 | Your turn | Simulator: risk gauge + contribution bars | JavaScript | 8 menus and 3 ready-made profiles |
| 08 | Placement | Waffle chart with your animal + comparison table | JavaScript (SVG) | Click any species to compare it with your animal |
| – | Takeaways | 3 takeaways + model result | – | – |
| – | Data & limits | Sources, cleaning steps, 6 limits | – | – |

**Colour rule (same on every chart):** grey = not endangered (LC, NT, VU) · dark orange `#C85A17` = Endangered (EN) · dark red `#992B25` = Critically Endangered (CR) · yellow `#FFCC00` = your animal, active filters and selections.

---

## 3. Data sources

- **COMBINE** – a COalesced Mammal dataBase of INtrinsic and Extrinsic traits. Soria, C. D., Pacifici, M., Di Marco, M., Stephen, S. M. & Rondinini, C. (2021). *Ecology*, 102(6), e03344. https://doi.org/10.1002/ecy.3344 → file `data/trait_data_reported.csv`
- **IUCN Red List of Threatened Species** – mammal assessments, https://www.iucnredlist.org → files `data/assessments.csv`, `data/common_names.csv`, `data/habitats.csv`, `data/threats.csv`

## 4. Data cleaning (Python, `prepare_data.py`)

| Step | Species left |
|------|-------------:|
| Rows in COMBINE (reported traits) | 6,263 |
| Remove duplicate species (keep the most complete row) | 6,234 |
| Keep species with adult body mass > 0 g | 6,004 |
| Match with the IUCN Red List; remove Data Deficient (659), extinct EX/EW (81) and unmatched species (500) | **4,764** |

Other transformations: values ≤ 0 → missing; lifespan from days to years; numeric codes → labels (diet, foraging stratum, activity cycle); habitat breadth grouped into 1 / 2 / 3+; 5 body-size classes (< 100 g, 100 g–1 kg, 1–10 kg, 10–100 kg, > 100 kg). The full log of the steps is saved in `web/public/data/cleaning_audit.json` and `audit.json`.

**Model (`train_model_and_pca.py`):** logistic regression on the 1,665 species with all 8 traits, target = IUCN "threatened" (VU + EN + CR), tested with GroupKFold by family (seed 42). AUC: body only 0.73, lifestyle only 0.67, both 0.77. 200 bootstrap models give the 95% interval shown in the simulator.

## 5. Limitations

1. Missing values: each chart uses only the species with the traits it needs; the model uses 1,665 species, mostly well-studied ones.
2. Data Deficient species (mostly small, nocturnal, little-studied) are excluded, so the risk of small mammals may be underestimated.
3. The charts show associations, not causes: direct threats (hunting, habitat loss) are not modelled.
4. Related species are not independent; confidence intervals are slightly optimistic.
5. Body mass, lifespan and pregnancy length are strongly correlated.
6. Charts highlight EN + CR; the model uses the official IUCN "threatened" definition (VU + EN + CR).

---

## 6. Project structure

```
prepare_data.py              data cleaning (COMBINE + IUCN)
train_model_and_pca.py       logistic model, bootstrap and PCA
python/generate_vista_03.py  Python/Plotly chart of Chapter 03
data/                        raw data (COMBINE, IUCN) and mammals_clean.csv
web/src/App.jsx              page structure, navigation, global filter
web/src/components/          one file per chapter (View1Waffle.jsx ... View7Placement.jsx),
                             ViewFrame.jsx (question / how to read / try it / insight button),
                             Conclusion.jsx, MethodsAndLimits.jsx
web/src/utils/biology.js     colours, labels, Wilson CI, model evaluation
web/public/                  data files and the Python chart used by the app
web/dist/                    ready-to-run build of the website
START_APP_Windows.bat / START_APP_Mac_Linux.sh   one-click start
```

## 7. Team and contributions

| Member | Contribution |
|--------|--------------|
| **Sofia De Santis** | Web app in React: page structure, navigation and global filter shared by all charts; JavaScript charts of Chapters 01, 02, 04, 05 and 06 (waffle, scatter + risk curve, mosaic, ecological clock, beeswarm and parallel coordinates). |
| **Federico Fiorelli** | Data pipeline in Python: COMBINE + IUCN merge and data cleaning (`prepare_data.py`), logistic model with GroupKFold and bootstrap (`train_model_and_pca.py`); simulator and placement view (Chapters 07–08); statistical checks (Wilson CI, size standardisation). |
| **Matteo Fiaccavento** | Python/Plotly chart of Chapter 03 (`python/generate_vista_03.py`); storytelling, English texts and insights; colour and font consistency across all views; "Data & limits" section, README, guide and final testing on different computers. |

All three members took part in choosing the question, in the design decisions and in the final presentation.

## 8. Tools

Python (pandas, NumPy, scikit-learn, Plotly) · JavaScript (React 19, Vite, Tailwind CSS, SVG and Canvas) · AI assistants were used to help with code and text; all results were checked by the team.
