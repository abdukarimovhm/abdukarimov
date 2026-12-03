/*
 * Interactive charts for the "ICLR 2027 Peer Review in Numbers" post.
 * Data: assets/data/iclr2027.json (exported by scripts/export_web.py in abdukarimovhm/iclr_results_poster).
 * Needs ECharts 5 (window.echarts). Charts mount lazily as they scroll into view.
 */
(function () {
  "use strict";

  const root = document.querySelector("[data-iclr-data]");
  if (!root) return;

  // ---------- look ---------------------------------------------------------------------
  const C = {
    ink: "#1a1f1d",
    soft: "#5d6b64",
    faint: "#8a9690",
    grid: "#e7ece9",
    axis: "#cdd6d2",
    surface: "#ffffff",
    ghost: "#dbe3df",
    neutral: "#9aa8a1",
    s1: "#059669", // emerald  (validated set: emerald, blue, red; all-pairs CVD-safe on white)
    s2: "#257de0", // blue
    s3: "#ec4647", // red
  };
  const SEQ = ["#f0faf5", "#bfead7", "#6fcfa8", "#1fa57a", "#047857", "#064e3b"];
  const FONT = 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

  // ---------- helpers ------------------------------------------------------------------
  const nfmt = new Intl.NumberFormat("en-US");
  const nf = (v) => nfmt.format(v);
  const nfc = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
  const pct = (x, d = 1) => (x * 100).toFixed(d) + "%";
  const signed = (x, d = 3) => (x >= 0 ? "+" : "−") + Math.abs(x).toFixed(d);
  const sum = (a) => a.reduce((s, v) => s + v, 0);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const narrow = () => window.innerWidth <= 760;
  const labelWidth = () => (narrow() ? 150 : 220);
  // On phones, cap a row label at ~2 lines: shorten at a word boundary, the tooltip has the full name.
  const clip = (v, n = 34) => (v.length > n ? v.slice(0, n - 1).replace(/[\s,&]+\S*$/, "") + "\u2026" : v);
  // Row labels: truncate on desktop (full name in the tooltip), wrap to two lines on phones.
  const catLabel = () => ({
    width: labelWidth(),
    overflow: narrow() ? "break" : "truncate",
    formatter: narrow() ? (v) => clip(v) : undefined,
    lineHeight: 13,
    fontSize: narrow() ? 11 : 12,
    color: C.ink,
  });
  const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);

  function merge(a, b) {
    const out = { ...a };
    for (const [k, v] of Object.entries(b || {})) out[k] = isObj(v) && isObj(a[k]) ? merge(a[k], v) : v;
    return out;
  }

  function tip(title, rows, note) {
    let h = `<div style="font-weight:600;margin-bottom:6px;max-width:270px;white-space:normal;line-height:1.35">${esc(title)}</div>`;
    for (const [color, label, value] of rows) {
      const sw = color ? `<i style="width:9px;height:9px;border-radius:3px;background:${color};display:inline-block"></i>` : "";
      h +=
        `<div style="display:flex;align-items:center;justify-content:space-between;gap:14px;min-width:190px;line-height:1.6">` +
        `<span style="display:inline-flex;align-items:center;gap:6px;color:${C.soft}">${sw}${esc(label)}</span>` +
        `<b style="font-weight:600;color:${C.ink}">${esc(value)}</b></div>`;
    }
    if (note) h += `<div style="margin-top:6px;color:${C.soft};font-size:12px;max-width:270px;white-space:normal;line-height:1.4">${esc(note)}</div>`;
    return h;
  }

  const TT = {
    confine: true,
    backgroundColor: C.surface,
    borderColor: "#e3e8e5",
    borderWidth: 1,
    padding: [10, 12],
    textStyle: { color: C.ink, fontFamily: FONT, fontSize: 13 },
    extraCssText: "border-radius:10px;box-shadow:0 6px 20px rgba(0,0,0,.08);",
  };
  const AX = {
    axisLine: { lineStyle: { color: C.axis } },
    axisTick: { show: false },
    axisLabel: { color: C.soft, fontSize: 12, fontFamily: FONT },
    splitLine: { lineStyle: { color: C.grid } },
    nameTextStyle: { color: C.soft, fontSize: 12, fontFamily: FONT },
  };
  const LEGEND = {
    top: 0,
    left: 0,
    icon: "roundRect",
    itemWidth: 12,
    itemHeight: 12,
    itemGap: 16,
    textStyle: { color: C.soft, fontSize: 12.5, fontFamily: FONT },
  };
  const valAxis = (x) => merge(merge(AX, { type: "value" }), x);
  const catAxis = (data, x) => merge(merge(AX, { type: "category", data, splitLine: { show: false } }), x);
  const base = (x) =>
    merge(
      {
        animationDuration: 450,
        textStyle: { fontFamily: FONT, color: C.soft },
        grid: { left: 8, right: 20, top: 24, bottom: 8, containLabel: true },
        tooltip: TT,
      },
      x
    );

  // Horizontal dot plot, optionally with a 95% CI whisker per row and a dashed reference line.
  function dotPlot({ items, color = C.s1, ref, refLabel, xName, axisFmt = (v) => v.toFixed(2), tipFn }) {
    const xs = items.flatMap((d) => (d.lo != null ? [d.lo, d.hi] : [d.value]));
    if (ref != null) xs.push(ref);
    const lo = Math.min(...xs);
    const hi = Math.max(...xs);
    const span = hi - lo || 0.1;
    const step = (span > 0.6 ? 0.2 : span > 0.25 ? 0.1 : span > 0.1 ? 0.05 : 0.02) * (narrow() ? 2 : 1);
    const xmin = Math.floor((lo - span * 0.05) / step) * step;
    const xmax = Math.ceil((hi + span * 0.05) / step) * step;
    const series = [];
    if (items.some((d) => d.lo != null)) {
      series.push({
        type: "custom",
        silent: true,
        z: 2,
        data: items.map((d, i) => [d.lo, d.hi, i]),
        encode: { x: [0, 1], y: 2 },
        renderItem: (p, api) => {
          const a = api.coord([api.value(0), api.value(2)]);
          const b = api.coord([api.value(1), api.value(2)]);
          return {
            type: "line",
            shape: { x1: a[0], y1: a[1], x2: b[0], y2: b[1] },
            style: { stroke: color, lineWidth: 2, opacity: 0.35, lineCap: "round" },
          };
        },
      });
    }
    series.push({
      type: "scatter",
      z: 3,
      symbolSize: 11,
      data: items.map((d, i) => [d.value, i]),
      itemStyle: { color, borderColor: C.surface, borderWidth: 2, opacity: 1 },
      emphasis: { scale: 1.35 },
      markLine:
        ref == null
          ? undefined
          : {
              silent: true,
              symbol: "none",
              lineStyle: { color: C.faint, type: "dashed", width: 1 },
              label: { formatter: refLabel, color: C.soft, fontSize: 11.5, position: "start", distance: 4 }, // y-axis is inverted, so "start" is the top
              data: [{ xAxis: ref }],
            },
    });
    return base({
      grid: { top: ref != null ? 26 : 10, bottom: xName ? 34 : 8 },
      tooltip: { trigger: "item", formatter: (p) => tipFn(items[p.data[1]]) },
      xAxis: valAxis({
        min: +xmin.toFixed(3),
        max: +xmax.toFixed(3),
        interval: step,
        name: xName,
        nameLocation: "middle",
        nameGap: 28,
        axisLabel: { formatter: axisFmt },
      }),
      yAxis: catAxis(
        items.map((d) => d.label),
        { inverse: true, axisLine: { show: false }, axisLabel: catLabel() }
      ),
      series,
    });
  }

  // Horizontal bars from a zero baseline with the value at the tip.
  function hBars({ items, color = C.s1, axisFmt, labelFmt, xName, tipFn }) {
    return base({
      grid: { right: 52, bottom: xName ? 34 : 8 },
      tooltip: { trigger: "item", formatter: (p) => tipFn(items[p.dataIndex]) },
      xAxis: valAxis({ splitNumber: narrow() ? 3 : 4, name: xName, nameLocation: "middle", nameGap: 28, axisLabel: { formatter: axisFmt } }),
      yAxis: catAxis(
        items.map((d) => d.label),
        { inverse: true, axisLabel: catLabel() }
      ),
      series: [
        {
          type: "bar",
          data: items.map((d) => d.value),
          barMaxWidth: 16,
          itemStyle: { color, borderRadius: [0, 4, 4, 0] },
          label: { show: true, position: "right", formatter: (p) => labelFmt(p.value), color: C.soft, fontSize: 11.5 },
        },
      ],
    });
  }

  // ---------- data shaping -------------------------------------------------------------
  const TOL = 0.005; // stored averages are rounded (2.3333), so "2.33" must include them
  const bandOf = (v) => Math.min(9, Math.max(0, Math.floor((v - 1) * 3 + 0.001)));
  const BAND_LO = Array.from({ length: 10 }, (_, k) => 1 + k / 3);
  const BAND_LABELS = BAND_LO.map((v) => v.toFixed(2));
  const bandRange = (k) => `${BAND_LO[k].toFixed(2)} to under ${(BAND_LO[k] + 1 / 3).toFixed(2)}`;
  function toBands(pairs) {
    const b = new Array(10).fill(0);
    for (const [v, n] of pairs) b[bandOf(v)] += n;
    return b;
  }
  const shareAll = (D, t) => sum(D.exact.filter((e) => e[0] >= t - TOL).map((e) => e[1])) / D.totalExact;
  function shareBands(b, t) {
    let s = 0;
    b.forEach((c, k) => {
      const lo = BAND_LO[k];
      const hi = lo + 1 / 3;
      if (lo >= t - TOL) s += c;
      else if (hi > t + TOL) s += c * (hi - t) * 3;
    });
    return s / sum(b);
  }
  const atThird = (t) => Math.abs(t * 3 - Math.round(t * 3)) < 0.02;
  const fmtDay = (d) => new Date(d + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

  function prep(D) {
    const obj = (r) => Object.fromEntries(D.cols.map((c, i) => [c, r[i]]));
    D.inst = D.institutions.map(obj);
    D.ctry = D.countries.map(obj);
    D.totalExact = sum(D.exact.map((e) => e[1]));
    D.funnelPts = D.inst.filter((r) => r.open >= D.funnel.min_open && r.change_se > 0);
    D.funnelByName = new Map(D.funnelPts.map((r) => [r.name, r]));
    return D;
  }

  const areaTip = (a) =>
    tip(a.name, [
      [null, "Submissions", nf(a.n)],
      [null, "Average score", a.mean.toFixed(2)],
      [null, "Median (middle half)", `${a.median.toFixed(2)} (${a.q1.toFixed(2)}–${a.q3.toFixed(2)})`],
      [null, "Share ≥ 2.67", pct(a.above["2.67"])],
    ]);
  const countryTip = (c) =>
    tip(c.name, [
      [null, "Papers with an author here", nf(c.papers)],
      [null, "Share of matched papers", pct(c.share)],
      [null, "Initial score", c.initial.toFixed(2)],
      [null, "Rebuttal change", `${signed(c.change)} ± ${(1.96 * c.change_se).toFixed(3)}`],
      [null, "Withdrawn", pct(c.withdrawn, 0)],
      [null, "Author response", pct(c.rebuttal, 0)],
    ]);

  // ---------- chart builders (name -> (data, state) -> ECharts option) -----------------------
  const B = {
    ratings(D, st) {
      const tot = sum(D.ratings);
      const share = st.v === "share";
      const fmt = (v) => (share ? pct(v, 1) : nf(v));
      return base({
        grid: { top: 28 },
        tooltip: {
          trigger: "item",
          formatter: (p) =>
            tip(`Rated ${p.dataIndex + 1}`, [
              [null, "Reviews", nf(D.ratings[p.dataIndex])],
              [null, "Share of all reviews", pct(D.ratings[p.dataIndex] / tot)],
            ]),
        },
        xAxis: catAxis(["Rated 1", "Rated 2", "Rated 3", "Rated 4"], { axisLabel: { color: C.ink } }),
        yAxis: valAxis({ splitNumber: 4, axisLabel: { formatter: (v) => (share ? pct(v, 0) : nfc.format(v)) } }),
        series: [
          {
            type: "bar",
            data: D.ratings.map((c) => (share ? c / tot : c)),
            barMaxWidth: 24,
            itemStyle: { color: C.s1, borderRadius: [4, 4, 0, 0] },
            label: { show: true, position: "top", formatter: (p) => fmt(p.value), color: C.soft, fontSize: 12 },
          },
        ],
      });
    },

    rank(D, st) {
      const area = st.area === "all" ? null : D.areas[+st.area];
      const bands = area ? area.bands : D.overall.bands;
      const n = sum(bands);
      return base({
        grid: { top: 16, bottom: 34 },
        tooltip: {
          trigger: "item",
          formatter: (p) =>
            tip(`Average ${bandRange(p.dataIndex)}`, [
              [null, "Papers", nf(bands[p.dataIndex])],
              [null, "Share", pct(bands[p.dataIndex] / n)],
            ]),
        },
        xAxis: catAxis(BAND_LABELS, { name: "Average initial rating (bin start)", nameLocation: "middle", nameGap: 28 }),
        yAxis: valAxis({ splitNumber: 3, axisLabel: { formatter: (v) => pct(v, 0) } }),
        series: [
          {
            type: "bar",
            barMaxWidth: 24,
            data: bands.map((c, k) => ({ value: c / n, itemStyle: { color: BAND_LO[k] >= st.t - TOL ? C.s1 : C.ghost } })),
            itemStyle: { borderRadius: [4, 4, 0, 0] },
          },
        ],
      });
    },

    areas(D, st) {
      const A = D.areas.map((a) => ({ ...a, label: a.short }));
      if (st.v === "n") {
        return hBars({
          items: A.sort((a, b) => b.n - a.n).map((a) => ({ ...a, value: a.n })),
          axisFmt: (v) => nfc.format(v),
          labelFmt: (v) => nf(v),
          xName: "Submissions",
          tipFn: areaTip,
        });
      }
      if (st.v === "top") {
        return hBars({
          items: A.sort((a, b) => b.above["2.67"] - a.above["2.67"]).map((a) => ({ ...a, value: a.above["2.67"] })),
          axisFmt: (v) => pct(v, 0),
          labelFmt: (v) => pct(v, 1),
          xName: "Share of papers averaging 2.67 or more",
          tipFn: areaTip,
        });
      }
      return dotPlot({
        items: A.sort((a, b) => b.mean - a.mean).map((a) => ({ ...a, value: a.mean })),
        ref: D.overall.mean,
        refLabel: `all papers ${D.overall.mean.toFixed(2)}`,
        xName: "Average initial score (1–4)",
        tipFn: areaTip,
      });
    },

    countries(D, st) {
      const top = D.ctry
        .slice()
        .sort((a, b) => b.share - a.share)
        .slice(0, 15)
        .map((c) => ({ ...c, label: c.name }));
      const by = (k) => top.slice().sort((a, b) => b[k] - a[k]);
      if (st.v === "initial") {
        return dotPlot({
          items: by("initial").map((c) => ({ ...c, value: c.initial })),
          ref: D.meta.matched_mean,
          refLabel: `matched papers ${D.meta.matched_mean.toFixed(2)}`,
          xName: "Average initial score",
          tipFn: countryTip,
        });
      }
      if (st.v === "withdrawn") {
        return hBars({
          items: by("withdrawn").map((c) => ({ ...c, value: c.withdrawn })),
          axisFmt: (v) => pct(v, 0),
          labelFmt: (v) => pct(v, 1),
          xName: "Papers withdrawn",
          tipFn: countryTip,
        });
      }
      if (st.v === "change") {
        return dotPlot({
          items: by("change").map((c) => ({ ...c, value: c.change, lo: c.change - 1.96 * c.change_se, hi: c.change + 1.96 * c.change_se })),
          ref: D.funnel.pooled,
          refLabel: `pooled ${signed(D.funnel.pooled)}`,
          xName: narrow() ? "Score change (95% CI)" : "Score change after the rebuttal (95% CI)",
          axisFmt: (v) => signed(v, 2),
          tipFn: countryTip,
        });
      }
      return hBars({
        items: top.map((c) => ({ ...c, value: c.share })),
        axisFmt: (v) => pct(v, 0),
        labelFmt: (v) => pct(v, 1),
        xName: narrow() ? "Share of matched papers" : `Share of the ${nf(D.meta.matched)} matched papers`,
        tipFn: countryTip,
      });
    },

    dist(D, st) {
      const parts = [
        { key: "before", name: "Before (all papers)", color: C.s2, b: toBands(D.dist.before) },
        { key: "after", name: "After (papers still open)", color: C.s1, b: toBands(D.dist.after) },
      ].filter((s) => st.v === "both" || st.v === s.key);
      parts.forEach((s) => (s.n = sum(s.b)));
      return base({
        legend: parts.length > 1 ? LEGEND : undefined,
        grid: { top: parts.length > 1 ? 36 : 16, bottom: 34 },
        tooltip: {
          trigger: "axis",
          axisPointer: { type: "shadow", shadowStyle: { color: "rgba(26,31,29,.04)" } },
          formatter: (ps) =>
            tip(
              `Average ${bandRange(ps[0].dataIndex)}`,
              ps.map((p) => {
                const s = parts[p.seriesIndex];
                return [s.color, s.name, `${pct(p.value)} · ${nf(s.b[p.dataIndex])}`];
              })
            ),
        },
        xAxis: catAxis(BAND_LABELS, { name: "Average rating (bin start)", nameLocation: "middle", nameGap: 28 }),
        yAxis: valAxis({ splitNumber: 4, axisLabel: { formatter: (v) => pct(v, 0) } }),
        series: parts.map((s) => ({
          name: s.name,
          type: "bar",
          barMaxWidth: 20,
          barGap: "12%",
          data: s.b.map((c) => c / s.n),
          itemStyle: { color: s.color, borderRadius: [4, 4, 0, 0] },
        })),
      });
    },

    transitions(D) {
      const rowTot = [0, 0, 0, 0];
      D.transitions.forEach(([b, , n]) => (rowTot[b - 1] += n));
      const data = D.transitions.map(([b, a, n]) => {
        const s = n / rowTot[b - 1];
        return [a - 1, b - 1, Math.sqrt(s), s, n];
      });
      return base({
        grid: { top: 30, bottom: 8, left: 34, right: 8 },
        tooltip: {
          trigger: "item",
          formatter: (p) => {
            const [a, b, , s, n] = p.data;
            return tip(`Rated ${b + 1} → ${a + 1}`, [
              [null, "Reviews", nf(n)],
              [null, `Share of reviews that started at ${b + 1}`, pct(s)],
            ]);
          },
        },
        xAxis: catAxis(["1", "2", "3", "4"], {
          position: "top",
          name: "Rating after the rebuttal →",
          nameLocation: "middle",
          nameGap: 22,
          axisLine: { show: false },
          axisLabel: { color: C.ink },
        }),
        yAxis: catAxis(["1", "2", "3", "4"], {
          inverse: true,
          name: "\u2190 Rating before",
          nameLocation: "middle",
          nameRotate: 90,
          nameGap: 26,
          axisLine: { show: false },
          axisLabel: { color: C.ink },
        }),
        visualMap: { show: false, min: 0, max: 1, dimension: 2, inRange: { color: SEQ } },
        series: [
          {
            type: "heatmap",
            data,
            itemStyle: { borderColor: C.surface, borderWidth: 3, borderRadius: 6 },
            label: {
              show: true,
              formatter: (p) => (p.data[2] >= 0.62 ? `{w|${pct(p.data[3])}}` : `{d|${pct(p.data[3])}}`),
              rich: { w: { color: "#ffffff", fontWeight: 600, fontSize: 13 }, d: { color: C.ink, fontSize: 13 } },
            },
            emphasis: { itemStyle: { borderColor: C.ink, borderWidth: 1 } },
          },
        ],
      });
    },

    waterfall(D) {
      const d = D.decomp;
      const cats = ["Initial mean (all papers)", "Withdrawals leave", "Ratings change", "Final mean (open papers)"];
      const val = [d.initial, d.selection, d.genuine, d.final];
      const off = [0, d.initial, d.kept, 0];
      const colors = [C.neutral, C.s2, C.s1, C.neutral];
      const notes = [
        "Mean of per-paper average ratings for all 40,544 papers when reviews came out.",
        `Withdrawn papers averaged ${d.withdrawn.toFixed(2)}. Dropping them alone lifts the mean to ${d.kept.toFixed(3)}.`,
        "Reviewers actually changing their ratings on the papers that stayed.",
        "Mean of per-paper average ratings for papers still open after the discussion.",
      ];
      const labels = [d.initial.toFixed(3), signed(d.selection), signed(d.genuine), d.final.toFixed(3)];
      return base({
        grid: { right: 60, bottom: 34 },
        tooltip: {
          trigger: "item",
          formatter: (p) => tip(cats[p.dataIndex], [[colors[p.dataIndex], "Value", labels[p.dataIndex]]], notes[p.dataIndex]),
        },
        xAxis: valAxis({
          min: 1.95,
          max: 2.35,
          interval: narrow() ? 0.1 : 0.05,
          name: "Mean review rating (1–4)",
          nameLocation: "middle",
          nameGap: 28,
          axisLabel: { formatter: (v) => v.toFixed(2) },
        }),
        yAxis: catAxis(cats, { inverse: true, axisLabel: catLabel() }),
        series: [
          { type: "bar", stack: "w", silent: true, tooltip: { show: false }, data: off, itemStyle: { color: "transparent" }, barMaxWidth: 24 },
          {
            type: "bar",
            stack: "w",
            barMaxWidth: 24,
            data: val.map((v, i) => ({ value: v, itemStyle: { color: colors[i], borderRadius: [0, 4, 4, 0] } })),
            label: { show: true, position: "right", formatter: (p) => labels[p.dataIndex], color: C.ink, fontSize: 12, fontWeight: 500 },
          },
        ],
      });
    },

    raised(D, st) {
      if (st.v === "joined") {
        return base({
          grid: { top: 28 },
          tooltip: {
            trigger: "item",
            formatter: (p) => tip(`Reviewers whose first rating was ${p.dataIndex + 1}`, [[null, "Joined the discussion", pct(p.value)]]),
          },
          xAxis: catAxis(["Rated 1", "Rated 2", "Rated 3", "Rated 4"], { axisLabel: { color: C.ink } }),
          yAxis: valAxis({ splitNumber: 4, axisLabel: { formatter: (v) => pct(v, 0) } }),
          series: [
            {
              type: "bar",
              data: D.replied,
              barMaxWidth: 24,
              itemStyle: { color: C.s1, borderRadius: [4, 4, 0, 0] },
              label: { show: true, position: "top", formatter: (p) => pct(p.value, 0), color: C.soft, fontSize: 12 },
            },
          ],
        });
      }
      // A review rated 4 cannot be raised, so this view shows ratings 1-3 and the overall rate.
      const pick = (a) => [a[0], a[1], a[2], a[4]];
      const cats = ["Rated 1", "Rated 2", "Rated 3", "All"];
      const S = [
        { name: "Joined the discussion", color: C.s1, data: pick(D.raised.engaged) },
        { name: "Stayed silent", color: C.s2, data: pick(D.raised.silent) },
      ];
      return base({
        legend: LEGEND,
        grid: { top: 40 },
        tooltip: {
          trigger: "axis",
          axisPointer: { type: "shadow", shadowStyle: { color: "rgba(26,31,29,.04)" } },
          formatter: (ps) =>
            tip(
              `Reviews raised · ${cats[ps[0].dataIndex].toLowerCase()}`,
              ps.map((p) => [S[p.seriesIndex].color, S[p.seriesIndex].name, pct(p.value)])
            ),
        },
        xAxis: catAxis(cats, { axisLabel: { color: C.ink } }),
        yAxis: valAxis({ splitNumber: 4, axisLabel: { formatter: (v) => pct(v, 0) } }),
        series: S.map((s) => ({
          name: s.name,
          type: "bar",
          barMaxWidth: 24,
          barGap: "12%",
          data: s.data,
          itemStyle: { color: s.color, borderRadius: [4, 4, 0, 0] },
          label: { show: true, position: "top", color: C.soft, fontSize: 11.5, formatter: (p) => (p.dataIndex === 3 ? pct(p.value, 0) : "") },
        })),
      });
    },

    areaChange(D, st) {
      const items = D.areas.map((a) => ({
        ...a,
        label: a.short,
        value: a.change,
        lo: a.change - 1.96 * a.change_se,
        hi: a.change + 1.96 * a.change_se,
      }));
      items.sort(st.v === "name" ? (a, b) => a.short.localeCompare(b.short) : (a, b) => b.change - a.change);
      return dotPlot({
        items,
        ref: D.decomp.genuine,
        refLabel: `all papers ${signed(D.decomp.genuine)}`,
        xName: narrow() ? "Score change (95% CI)" : "Mean score change after the rebuttal (open papers, 95% CI)",
        axisFmt: (v) => signed(v, 2),
        tipFn: (a) =>
          tip(a.name, [
            [null, "Score change", `${signed(a.change)} ± ${(1.96 * a.change_se).toFixed(3)}`],
            [null, "Author response", pct(a.rebuttal, 0)],
            [null, "Reviews raised", pct(a.raised, 1)],
            [null, "Open papers", nf(Math.round(a.open))],
          ]),
      });
    },

    withdrawal(D) {
      const A = D.areas;
      const xs = A.map((a) => a.initial);
      const midX = (Math.min(...xs) + Math.max(...xs)) / 2;
      const top3 = new Set(
        A.slice()
          .sort((a, b) => b.withdrawn - a.withdrawn)
          .slice(0, 3)
          .map((a) => a.name)
      );
      return base({
        grid: { top: 16, right: 24, bottom: 34, left: 16 },
        tooltip: {
          trigger: "item",
          formatter: (p) => {
            const a = A[p.dataIndex];
            return tip(a.name, [
              [null, "Initial score", a.initial.toFixed(2)],
              [null, "Withdrawn", pct(a.withdrawn)],
              [null, "Submissions", nf(a.n)],
            ]);
          },
        },
        xAxis: valAxis({
          scale: true,
          splitNumber: 4,
          interval: narrow() ? 0.1 : undefined,
          name: "Average initial score",
          nameLocation: "middle",
          nameGap: 28,
          axisLabel: { formatter: (v) => v.toFixed(2) },
        }),
        yAxis: valAxis({ min: 0, splitNumber: 5, axisLabel: { formatter: (v) => pct(v, 0) } }),
        series: [
          {
            type: "scatter",
            data: A.map((a) => ({
              value: [a.initial, a.withdrawn],
              symbolSize: Math.max(9, Math.sqrt(a.n) * 0.45),
              label: {
                show: top3.has(a.name) && !narrow(),
                formatter: a.short,
                // dots in the right half label to their left so the text stays inside the chart
                position: a.initial > midX ? "left" : "right",
                color: C.ink,
                fontSize: 11.5,
              },
            })),
            itemStyle: { color: C.s1, opacity: 0.8, borderColor: C.surface, borderWidth: 2 },
            emphasis: { scale: 1.15, itemStyle: { opacity: 1 } },
          },
        ],
      });
    },

    countryChange(D, st) {
      const c = D.ctry.filter((r) => r.open >= 50).map((r) => ({ ...r, label: r.name }));
      if (st.v === "withdrawn") {
        return hBars({
          items: c.sort((a, b) => b.withdrawn - a.withdrawn).map((r) => ({ ...r, value: r.withdrawn })),
          axisFmt: (v) => pct(v, 0),
          labelFmt: (v) => pct(v, 1),
          xName: "Papers withdrawn",
          tipFn: countryTip,
        });
      }
      return dotPlot({
        items: c
          .sort((a, b) => b.change - a.change)
          .map((r) => ({ ...r, value: r.change, lo: r.change - 1.96 * r.change_se, hi: r.change + 1.96 * r.change_se })),
        ref: D.funnel.pooled,
        refLabel: `pooled ${signed(D.funnel.pooled)}`,
        xName: narrow() ? "Score change (95% CI)" : "Score change after the rebuttal (95% CI)",
        axisFmt: (v) => signed(v, 2),
        tipFn: countryTip,
      });
    },

    funnel(D, st) {
      const F = D.funnel;
      const pts = D.funnelPts;
      const ns = pts.map((r) => r.open);
      const nmin = Math.min(...ns);
      const nmax = Math.max(...ns);
      const xs = Array.from({ length: 60 }, (_, i) => nmin * Math.pow(nmax / nmin, i / 59));
      const curve = (k) => xs.map((n) => [n, F.pooled + (k * F.spread) / Math.sqrt(n)]);
      const line = (name, k, type, color) => ({
        name,
        type: "line",
        data: curve(k),
        symbol: "none",
        silent: true,
        tooltip: { show: false },
        lineStyle: { color, width: 1.2, type },
        itemStyle: { color },
        z: 1,
      });
      const sel = st.sel ? D.funnelByName.get(st.sel) : null;
      const series = [
        {
          name: "Institutions",
          type: "scatter",
          data: pts.map((r) => [r.open, r.change, r.name]),
          symbolSize: 8,
          itemStyle: { color: C.s1, opacity: 0.6, borderColor: C.surface, borderWidth: 1 },
          emphasis: { scale: 1.5, itemStyle: { opacity: 1 } },
          z: 3,
        },
        line("95% band", 1.96, "solid", C.soft),
        line("95% band", -1.96, "solid", C.soft),
        line("Bonferroni band", F.cut, "dotted", C.faint),
        line("Bonferroni band", -F.cut, "dotted", C.faint),
        {
          name: "All institutions",
          type: "line",
          data: [
            [nmin, F.pooled],
            [nmax, F.pooled],
          ],
          symbol: "none",
          silent: true,
          tooltip: { show: false },
          lineStyle: { color: C.ink, width: 1 },
          z: 1,
        },
      ];
      if (sel) {
        series.push({
          name: "Selected",
          type: "scatter",
          data: [[sel.open, sel.change, sel.name]],
          symbolSize: 15,
          z: 5,
          itemStyle: { color: C.s3, borderColor: C.surface, borderWidth: 2 },
          label: {
            show: true,
            formatter: sel.name,
            position: "top",
            distance: 8,
            color: C.ink,
            fontWeight: 600,
            fontSize: 12.5,
            backgroundColor: "rgba(255,255,255,.85)",
            padding: [2, 4],
            borderRadius: 4,
          },
        });
      }
      return base({
        legend: merge(LEGEND, { data: ["Institutions", "95% band", "Bonferroni band"] }),
        grid: { top: narrow() ? 58 : 62, bottom: 34, right: 24 },
        tooltip: {
          trigger: "item",
          formatter: (p) => {
            const r = D.funnelByName.get(p.data[2]);
            if (!r) return "";
            const z = (r.change - F.pooled) / r.change_se;
            return tip(r.name, [
              [null, "Country", r.country],
              [null, "Open papers (fractional)", r.open.toFixed(1)],
              [null, "Score change", signed(r.change)],
              [null, "Distance from average", `${z >= 0 ? "+" : "−"}${Math.abs(z).toFixed(1)} SE`],
            ]);
          },
        },
        xAxis: valAxis({
          type: "log",
          logBase: 10,
          min: 10,
          max: Math.ceil(nmax / 100) * 100,
          name: "Open papers (fractional, log scale)",
          nameLocation: "middle",
          nameGap: 28,
          axisLabel: { formatter: (v) => nf(v) },
        }),
        yAxis: valAxis({
          scale: true,
          splitNumber: 5,
          // On phones the legend wraps onto two lines, so the axis title is dropped there.
          name: narrow() ? undefined : "Score change",
          nameTextStyle: { align: "left" },
          axisLabel: { formatter: (v) => signed(v, 2) },
        }),
        series,
      });
    },

    daily(D) {
      const days = D.daily.map((d) => fmtDay(d[0]));
      const S = [
        { name: "Authors", color: C.s1, i: 1 },
        { name: "Reviewers", color: C.s2, i: 2 },
        { name: "Area chairs", color: C.s3, i: 3 },
      ];
      return base({
        legend: LEGEND,
        grid: { top: 40 },
        tooltip: {
          trigger: "axis",
          axisPointer: { type: "shadow", shadowStyle: { color: "rgba(26,31,29,.04)" } },
          formatter: (ps) => {
            const row = D.daily[ps[0].dataIndex];
            const rows = ps.map((p) => [S[p.seriesIndex].color, S[p.seriesIndex].name, nf(p.value)]);
            const note = row[2] ? `${(row[1] / row[2]).toFixed(1)} author comments per reviewer comment` : "";
            return tip(fmtDay(row[0]) + ", 2026", rows, note);
          },
        },
        xAxis: catAxis(days, { axisLabel: { color: C.soft, hideOverlap: true } }),
        yAxis: valAxis({ splitNumber: 4, axisLabel: { formatter: (v) => nfc.format(v) } }),
        series: S.map((s, k) => ({
          name: s.name,
          type: "bar",
          stack: "c",
          barMaxWidth: 24,
          data: D.daily.map((d) => d[s.i]),
          itemStyle: { color: s.color, borderColor: C.surface, borderWidth: 1, borderRadius: k === S.length - 1 ? [4, 4, 0, 0] : 0 },
        })),
      });
    },
  };

  // ---------- state, mounting, toggles -----------------------------------------------------
  const state = {
    ratings: { v: "count" },
    rank: { t: 2.33, area: "all" },
    areas: { v: "mean" },
    countries: { v: "share" },
    dist: { v: "both" },
    raised: { v: "raise" },
    areaChange: { v: "change" },
    countryChange: { v: "change" },
    funnel: { sel: null },
  };
  const live = {};
  let D = null;

  const render = (name) => live[name] && live[name].setOption(B[name](D, state[name] || {}), true);

  function mount(el) {
    const name = el.dataset.chart;
    if (!B[name] || live[name]) return;
    const chart = window.echarts.init(el, null, { renderer: "svg" });
    live[name] = chart;
    el.classList.add("ready");
    chart.setOption(B[name](D, state[name] || {}));
  }

  function wireToggles() {
    document.querySelectorAll(".toggles[data-for]").forEach((g) => {
      g.addEventListener("click", (e) => {
        const btn = e.target.closest("button[data-value]");
        if (!btn) return;
        g.querySelectorAll("button[data-value]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
        state[g.dataset.for].v = btn.dataset.value;
        render(g.dataset.for);
      });
    });
  }

  // ---------- find-your-rank tool ----------------------------------------------------------
  function initRank() {
    const box = document.getElementById("rank");
    if (!box) return;
    const range = box.querySelector("#rank-range");
    const num = box.querySelector("#rank-num");
    const sel = box.querySelector("#rank-area");
    const big = box.querySelector(".rank-big");
    const text = box.querySelector(".rank-text");
    const note = box.querySelector(".rank-note");

    D.areas
      .map((a, i) => [a.short, i])
      .sort((a, b) => a[0].localeCompare(b[0]))
      .forEach(([name, i]) => sel.add(new Option(name, String(i))));

    function update(from) {
      let t = parseFloat(from === "range" ? range.value : num.value);
      if (!isFinite(t)) return;
      t = Math.min(4, Math.max(1, t));
      if (from === "range") num.value = t.toFixed(2);
      else range.value = String(t);
      state.rank.t = t;
      state.rank.area = sel.value;
      const tt = t.toFixed(2);
      const all = shareAll(D, t);
      box.querySelectorAll(".chips button").forEach((b) => b.setAttribute("aria-pressed", String(Math.abs(+b.dataset.t - t) < 0.001)));
      if (sel.value === "all") {
        big.textContent = pct(all);
        text.innerHTML = `of all ${nf(D.totalExact)} papers averaged <strong>${tt}</strong> or higher before the rebuttal. A paper at ${tt} was in the top ${pct(all)}.`;
        note.textContent = "";
      } else {
        const a = D.areas[+sel.value];
        const s = shareBands(a.bands, t);
        big.textContent = pct(s);
        text.innerHTML = `of the ${nf(a.n)} papers in <strong>${esc(a.short)}</strong> averaged <strong>${tt}</strong> or higher. Across all papers it was ${pct(all)}.`;
        note.textContent = atThird(t)
          ? ""
          : "Estimate: within one area only ⅓-point bins are known, so scores between 2.33, 2.67, 3.00 and so on are interpolated.";
      }
      render("rank");
    }

    range.addEventListener("input", () => update("range"));
    num.addEventListener("input", () => update("num"));
    sel.addEventListener("change", () => update("num"));
    box.querySelectorAll(".chips button").forEach((b) =>
      b.addEventListener("click", () => {
        num.value = b.dataset.t;
        update("num");
      })
    );
    update("num");
  }

  // ---------- funnel highlight -------------------------------------------------------------
  function selectInstitution(name, scroll) {
    state.funnel.sel = name;
    const input = document.getElementById("funnel-find");
    if (input && input.value !== name) input.value = name || "";
    const msg = document.getElementById("funnel-msg");
    if (msg) msg.textContent = name ? describeInFunnel(name) : "";
    render("funnel");
    if (scroll) document.getElementById("funnel-card").scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function describeInFunnel(name) {
    const r = D.funnelByName.get(name);
    if (!r) return "";
    const z = (r.change - D.funnel.pooled) / r.change_se;
    const inside = Math.abs(z) <= D.funnel.cut;
    return `${name}: ${signed(r.change)} on ${r.open.toFixed(1)} open papers, ${Math.abs(z).toFixed(1)} standard errors from the average. ${inside ? "Inside the noise band." : "Outside the noise band."}`;
  }
  function initFunnelFind() {
    const input = document.getElementById("funnel-find");
    const list = document.getElementById("funnel-names");
    if (!input || !list) return;
    D.funnelPts
      .map((r) => r.name)
      .sort((a, b) => a.localeCompare(b))
      .forEach((n) => list.appendChild(new Option(n)));
    input.addEventListener("input", () => {
      if (D.funnelByName.has(input.value)) selectInstitution(input.value, false);
      else if (!input.value) selectInstitution(null, false);
    });
    const clear = document.getElementById("funnel-clear");
    if (clear) clear.addEventListener("click", () => selectInstitution(null, false));
  }

  // ---------- searchable table -------------------------------------------------------------
  function initExplorer() {
    const box = document.getElementById("explorer");
    if (!box) return;
    const q = box.querySelector("input[type=search]");
    const minSel = box.querySelector("select");
    const thead = box.querySelector("thead");
    const tbody = box.querySelector("tbody");
    const more = box.querySelector(".more");
    const count = box.querySelector(".count");
    const status = box.querySelector(".status");
    const tabs = box.querySelectorAll("[role=tab]");
    const COLS = [
      { k: "name", label: "Name", str: true },
      { k: "papers", label: "Papers", fmt: nf },
      { k: "initial", label: "Initial score", fmt: (v) => v.toFixed(2) },
      { k: "change", label: "Rebuttal change", fmt: (v) => signed(v, 2) },
      { k: "withdrawn", label: "Withdrawn", fmt: (v) => pct(v, 0), opt: true },
      { k: "rebuttal", label: "Author response", fmt: (v) => pct(v, 0), opt: true },
    ];
    const S = { tab: "institutions", sort: "papers", dir: -1, limit: 25, min: { institutions: 10, countries: 1 } };
    const norm = (s) =>
      String(s || "")
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase();

    function filtered() {
      const src = S.tab === "institutions" ? D.inst : D.ctry;
      const term = norm(q.value.trim());
      const min = S.min[S.tab];
      const k = S.sort;
      return src
        .filter((r) => r.papers >= min && (!term || norm(r.name).includes(term) || norm(r.country).includes(term)))
        .sort((a, b) => {
          if (k === "name") return a.name.localeCompare(b.name) * S.dir;
          if (a[k] == null) return 1;
          if (b[k] == null) return -1;
          return (a[k] - b[k]) * S.dir;
        });
    }

    function head() {
      thead.innerHTML =
        "<tr>" +
        COLS.map((c) => {
          const sort = S.sort === c.k ? (S.dir === 1 ? "ascending" : "descending") : "none";
          const arrow = S.sort === c.k ? (S.dir === 1 ? " ↑" : " ↓") : "";
          return `<th scope="col" aria-sort="${sort}" class="${c.opt ? "opt" : ""}${c.str ? "" : " num"}"><button type="button" data-k="${c.k}">${c.label}${arrow}</button></th>`;
        }).join("") +
        "</tr>";
    }

    function body() {
      const rows = filtered();
      const shown = rows.slice(0, S.limit);
      tbody.innerHTML = shown
        .map((r) => {
          const nameCell =
            S.tab === "institutions"
              ? `<button type="button" class="rowbtn" data-name="${esc(r.name)}" title="Show in the funnel plot">${esc(r.name)}</button><span class="sub">${esc(r.country)} · ${esc(r.type)}</span>`
              : `${esc(r.name)}`;
          return (
            "<tr>" +
            COLS.map((c) => {
              if (c.k === "name") return `<td>${nameCell}</td>`;
              const v = r[c.k];
              return `<td class="num${c.opt ? " opt" : ""}">${v == null ? "–" : c.fmt(v)}</td>`;
            }).join("") +
            "</tr>"
          );
        })
        .join("");
      if (!shown.length)
        tbody.innerHTML = `<tr><td colspan="${COLS.length}" class="empty">No ${S.tab} match. Try a shorter search or a lower minimum.</td></tr>`;
      count.textContent = `Showing ${nf(shown.length)} of ${nf(rows.length)} ${S.tab}`;
      more.hidden = shown.length >= rows.length;
    }

    const draw = () => {
      head();
      body();
    };

    thead.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-k]");
      if (!b) return;
      const k = b.dataset.k;
      if (S.sort === k) S.dir *= -1;
      else {
        S.sort = k;
        S.dir = k === "name" ? 1 : -1;
      }
      draw();
    });
    tbody.addEventListener("click", (e) => {
      const b = e.target.closest(".rowbtn");
      if (!b) return;
      const name = b.dataset.name;
      if (D.funnelByName.has(name)) {
        status.textContent = `Showing ${name} in the funnel plot.`;
        selectInstitution(name, true);
      } else {
        status.textContent = `${name} has fewer than ${D.funnel.min_open} open papers, so it isn't in the funnel plot.`;
      }
    });
    tabs.forEach((t) =>
      t.addEventListener("click", () => {
        S.tab = t.dataset.tab;
        S.limit = 25;
        tabs.forEach((x) => x.setAttribute("aria-selected", String(x === t)));
        minSel.value = String(S.min[S.tab]);
        status.textContent = "";
        draw();
      })
    );
    q.addEventListener("input", () => {
      S.limit = 25;
      body();
    });
    minSel.addEventListener("change", () => {
      S.min[S.tab] = +minSel.value;
      S.limit = 25;
      body();
    });
    more.addEventListener("click", () => {
      S.limit += 25;
      body();
    });
    draw();
  }

  // ---------- boot -------------------------------------------------------------------------
  function fail(err) {
    root.classList.add("no-charts");
    root.dataset.chartError = String((err && err.message) || err || "unknown");
    document.querySelectorAll(".chart[data-chart]").forEach((el) => {
      el.classList.add("failed");
      const src = el.dataset.fallback;
      el.innerHTML = src
        ? `<img src="${esc(src)}" alt="${esc(el.getAttribute("aria-label") || "")}" loading="lazy">`
        : `<p class="chart-msg">This interactive chart could not load. The poster above shows the same data.</p>`;
    });
  }

  function boot(data) {
    D = prep(data);
    wireToggles();
    initRank();
    initExplorer();
    initFunnelFind();
    const els = document.querySelectorAll(".chart[data-chart]");
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(
        (entries) =>
          entries.forEach((en) => {
            if (!en.isIntersecting) return;
            io.unobserve(en.target);
            mount(en.target);
          }),
        { rootMargin: "300px 0px" }
      );
      els.forEach((el) => io.observe(el));
    } else {
      els.forEach(mount);
    }
    let wasNarrow = narrow();
    let timer;
    window.addEventListener("resize", () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const n = narrow();
        Object.keys(live).forEach((k) => {
          if (n !== wasNarrow) render(k);
          live[k].resize();
        });
        wasNarrow = n;
      }, 150);
    });
  }

  if (!window.echarts) {
    fail("ECharts did not load");
    return;
  }
  fetch(root.dataset.iclrData)
    .then((r) => {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    })
    .then(boot)
    .catch(fail);
})();
