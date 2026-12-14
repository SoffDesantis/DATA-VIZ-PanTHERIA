# Guide for the professor

**Project:** The mammal survival guide. An explorable explanation of extinction risk in mammals
**Course:** Data Visualisation · LUISS · 2026
**Team:** Sofia De Santis, Federico Fiorelli, Matteo Fiaccavento (contributions in README.md, section 7)

## 1. Open the app in one minute

1. Unzip the folder.
2. **Windows:** double-click `START_APP_Windows.bat`. **macOS / Linux:** run `sh START_APP_Mac_Linux.sh`.
3. The browser opens **http://localhost:8000**. The only requirement is Python 3; no installation and no internet connection are needed.

Manual alternative: open a terminal in `web/dist` and run `python -m http.server 8000`.

## 2. The question and the story

**Central question:** does a mammal's extinction risk depend more on **how it is built** (body size, lifespan, pregnancy length, babies per birth) or on **how it lives** (where it feeds, number of habitats, diet, time of activity)?

The page is one guided story in 8 chapters:

| Chapter | What the reader explores | Insight revealed by the button |
|---|---|---|
| 01 The problem | 4,764 species, 1 square each | ~1 in 6 species is EN or CR, and endangered species come in every size |
| 02 Size | Size vs lifespan/pregnancy + risk by size | Risk rises up to 1–10 kg (28%) and then stops rising |
| 03 Babies (**Python**) | Pregnancy length vs babies per birth | Slow breeders: 28.0% endangered vs 8.8%, also within size classes |
| 04 Where | Mosaic: foraging stratum × number of habitats | Specialists 21.8% vs generalists 7.8% |
| 05 How | Ecological clock: activity time × diet | Day-active herbivores are the riskiest lifestyle (33.7%) |
| 06 Big picture | Beeswarm + parallel coordinates | Endangered species share one profile: slow life + narrow niche |
| 07 Your turn | Simulator built on the logistic model | Risk comes from a mix of traits, not one label |
| 08 Placement | Your animal among real species | Compare it with real species from the same block |

It ends with **3 takeaways**, the model result (AUC: body 0.73, lifestyle 0.67, both 0.77) and a section on **data sources, cleaning and limits**.

Every chapter follows the same pattern: question → how to read it → try it → chart → **"Click to discover the insight"**. The reader explores first and sees the answer afterwards.

## 3. How the project meets the requirements

| Requirement | Where to find it |
|---|---|
| Clear visual story: one question, introduction, guided exploration, conclusion with ≥ 2 takeaways | Cover → Chapters 01–08 → Takeaways section (3 takeaways) |
| ≥ 3 visualizations, ≥ 1 in Python with its code | 8 views; Chapter 03 is made in Python/Plotly: `python/generate_vista_03.py` |
| ≥ 1 interactive chart and ≥ 2 meaningful interactions (not only tooltips) | Global IUCN/order/size filter shared by all charts; lifespan/pregnancy switch; observed vs same-body-size %; slow-corner toggle; multi-category filter; simulator with 8 parameters; species comparison |
| Readable titles, axes, legends, appropriate colours | One colour rule on every chart: grey LC/NT/VU, dark orange EN, dark red CR, yellow for selections |
| Data cleaning reported, sources cited, limits stated | "Data & limits" section at the end of the page and README sections 3–5 (`prepare_data.py`) |
| Working product in a browser | `web/dist` + start scripts (works offline) |

## 4. Data and code

- **Data:** COMBINE (Soria et al., 2021, *Ecology* 102(6): e03344, doi:10.1002/ecy.3344) joined with the IUCN Red List mammal assessments.
- **Python:** `prepare_data.py` (cleaning, 6,263 → 4,764 species), `train_model_and_pca.py` (logistic regression, GroupKFold by family, 200 bootstrap models), `python/generate_vista_03.py` (Plotly chart).
- **JavaScript:** `web/src` (React). One file per chapter in `web/src/components`.
- All details are in `README.md`.
