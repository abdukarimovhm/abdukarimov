---
layout: page
title: Awesome Stats
description: Interactive scrollytelling essays for core statistics paired directly with runnable Python, pandas, NumPy, and SciPy code in the browser.
img: assets/img/awesome-stats/cover.svg
importance: 1
category: open-source
github: https://github.com/abdukarimovhm/awesome_stats
---

<div class="project-cta-bar">
  <a class="featured-build-btn featured-build-btn-primary" href="https://abdukarimovhm.github.io/awesome_stats/" target="_blank" rel="external nofollow noopener">
    Launch Awesome Stats <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
  </a>
  <a class="featured-build-btn featured-build-btn-secondary" href="https://github.com/abdukarimovhm/awesome_stats" target="_blank" rel="external nofollow noopener">
    <i class="fa-brands fa-github" aria-hidden="true"></i> Source &amp; Notebooks on GitHub
  </a>
</div>

<p>
  <img src="{{ '/assets/img/awesome-stats/cover.svg' | relative_url }}" alt="Awesome Stats preview showing interactive descriptive statistics and central limit theorem playgrounds" class="img-fluid rounded z-depth-1" />
</p>

**Awesome Stats** is an active, open-source project I'm building to teach foundational and applied statistics through interactive visual essays paired directly with idiomatic Python (`pandas`, `numpy`, and `scipy.stats`). Directly inspired by [Amazon MLU-Explain](https://mlu-explain.github.io/) and Brown University's [Seeing Theory](https://seeing-theory.brown.edu/), it is free for anyone to explore right in the browser — no local setup required.

---

## How you can use it right now

- **Read & experiment in the browser:** Open any published lesson on [Awesome Stats](https://abdukarimovhm.github.io/awesome_stats/) and drag data points, tweak sample sizes, and watch distributions and code update together.
- **Run live Python with zero install:** Every lesson includes an opt-in **Run in browser** sandbox powered by **Pyodide (WebAssembly)** that executes real `pandas`, `numpy`, and `scipy` code and renders live `stdout` and `DataFrame` tables locally.
- **Take the notebooks with you:** Every interactive essay ships with a standalone Jupyter notebook (`notebooks/*.ipynb`) and clean CSV datasets (`data/*.csv`) ready for JupyterLab, VS Code, or Google Colab.

---

## What I've built so far

### 1. Interactive Curriculum & Progress

| #   | Lesson                                                                                                                           | Track                    | Libraries                              | Status                                                           |
| --- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------ | -------------------------------------- | ---------------------------------------------------------------- |
| 01  | [Descriptive Statistics: Center, Spread & Shape](https://abdukarimovhm.github.io/awesome_stats/articles/descriptive-statistics/) | Descriptive Foundations  | `pandas`, `numpy`                      | <span class="project-badge project-badge-live">Live</span>       |
| 02  | [The Central Limit Theorem](https://abdukarimovhm.github.io/awesome_stats/articles/central-limit-theorem/)                       | Core Inference           | `pandas`, `numpy`, `scipy.stats`       | <span class="project-badge project-badge-live">Live</span>       |
| 03  | A/B Testing, p-Values & Power                                                                                                    | Applied Pandas & Testing | `pandas`, `scipy.stats`, `statsmodels` | <span class="project-badge project-badge-planned">Planned</span> |
| 04  | Confidence Intervals Explained                                                                                                   | Core Inference           | `pandas`, `numpy`, `scipy.stats`       | <span class="project-badge project-badge-planned">Planned</span> |
| 05  | The Bootstrap & Permutation Tests                                                                                                | Resampling & Bayesian    | `pandas`, `numpy`                      | <span class="project-badge project-badge-planned">Planned</span> |
| 06  | OLS Regression & Residual Diagnostics                                                                                            | Applied Pandas & Testing | `pandas`, `statsmodels`                | <span class="project-badge project-badge-planned">Planned</span> |
| 07  | Simpson's Paradox & Confounding                                                                                                  | Causal Thinking          | `pandas`, `numpy`                      | <span class="project-badge project-badge-planned">Planned</span> |

### 2. Highlights of the two live essays

- **Lesson 01 — Descriptive Statistics:** Draggable outlier lab where moving a single point updates the mean, median, fulcrum balance, standard deviation, variance squares, IQR, and Tukey `1.5×IQR` fences in real time — alongside a 1D Anscombe-style "same summary twins" demo and synchronized `pandas` `.describe()` / `.quantile()` code.
- **Lesson 02 — Central Limit Theorem:** Interactive sampling playground across skewed and U-shaped populations showing how sample means converge to a normal distribution as $n$ grows, paired with standard-error intuition and `scipy.stats` Shapiro-Wilk checks.

### 3. Companion Notebooks & Datasets

- **2 canonical Jupyter notebooks:** `notebooks/01-descriptive-statistics.ipynb` and `notebooks/02-central-limit-theorem.ipynb`, auto-generated via `pnpm run notebooks` so notebook cells stay in sync with the interactive web lessons.
- **6 clean CSV datasets:** `startup_salaries.csv`, `espresso_shots.csv`, `support_tickets.csv`, `bootcamp_exams.csv`, `same_summary_twins.csv`, and `ecommerce_orders.csv` — loading locally or falling back seamlessly in Google Colab.

---

## Architecture & Tech Stack

- **Frontend:** SvelteKit 5 + TypeScript + Tailwind CSS v4, compiled to 100% static HTML/CSS/JS via `@sveltejs/adapter-static` and deployed automatically to GitHub Pages via GitHub Actions.
- **Visualizations & Math:** Custom reactive D3.js SVG components, KaTeX math rendering, and rough-notation editorial highlights.
- **Hybrid Python Runtime:** Instant, zero-load code blocks synchronized with scroll steps and sliders, plus lazy-loaded Pyodide (WebAssembly) execution for live `numpy`, `pandas`, and `scipy` in the browser.
