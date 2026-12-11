import { useEffect, useMemo, useRef, useState } from 'react'
import Plotly from 'plotly.js-dist-min'
import type { GraphicalResponse } from '../types/simplex'
import { fmtNum } from '../utils/format'

interface PlotlyGraphProps {
  data: GraphicalResponse
  theme: 'light' | 'dark'
}

const CONSTRAINT_COLORS = [
  '#2563eb',
  '#d97706',
  '#7c3aed',
  '#0891b2',
  '#db2777',
  '#65a30d',
  '#ea580c',
]

function clipLineInBox(
  c1: number,
  c2: number,
  z: number,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
): { x: number[]; y: number[] } | null {
  if (Math.abs(c1) < 1e-12 && Math.abs(c2) < 1e-12) return null
  const pts: [number, number][] = []
  const eps = 1e-9
  if (Math.abs(c2) > 1e-12) {
    for (const x of [xMin, xMax]) {
      const y = (z - c1 * x) / c2
      if (y >= yMin - eps && y <= yMax + eps) {
        pts.push([x, Math.max(yMin, Math.min(yMax, y))])
      }
    }
  }
  if (Math.abs(c1) > 1e-12) {
    for (const y of [yMin, yMax]) {
      const x = (z - c2 * y) / c1
      if (x >= xMin - eps && x <= xMax + eps) {
        pts.push([Math.max(xMin, Math.min(xMax, x)), y])
      }
    }
  }
  const unique: [number, number][] = []
  for (const [px, py] of pts) {
    if (!unique.some(([ux, uy]) => Math.hypot(px - ux, py - uy) < 1e-6)) {
      unique.push([px, py])
    }
  }
  if (unique.length < 2) return null
  return { x: [unique[0][0], unique[1][0]], y: [unique[0][1], unique[1][1]] }
}

export function PlotlyGraph({ data, theme }: PlotlyGraphProps) {
  const plotRef = useRef<HTMLDivElement | null>(null)
  const [sliderZ, setSliderZ] = useState<number>(data.z_slider_default)
  const [showForbiddenTicks, setShowForbiddenTicks] = useState(true)
  const [showSampleIsoLines, setShowSampleIsoLines] = useState(true)

  useEffect(() => {
    setSliderZ(data.z_slider_default)
  }, [data.z_slider_default, data.optimal_objective_value])

  const interactiveLine = useMemo(() => {
    return clipLineInBox(
      data.objective_coefficients[0],
      data.objective_coefficients[1],
      sliderZ,
      data.x_range[0],
      data.x_range[1],
      data.y_range[0],
      data.y_range[1],
    )
  }, [data, sliderZ])

  useEffect(() => {
    const el = plotRef.current
    if (!el || !data.available) return

    const isDark = theme === 'dark'
    const textColor = isDark ? '#e2e8f0' : '#0f172a'
    const gridColor = isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(15, 23, 42, 0.08)'
    const axisColor = isDark ? '#64748b' : '#475569'
    const traces: Record<string, unknown>[] = []

    // 1. Région réalisable
    if (data.is_feasible && data.feasible_polygon_vertices.length > 0) {
      if (data.feasible_dimension === 'polygon') {
        const xs = data.feasible_polygon_vertices.map((p) => p.x1)
        const ys = data.feasible_polygon_vertices.map((p) => p.x2)
        xs.push(xs[0])
        ys.push(ys[0])
        traces.push({
          x: xs,
          y: ys,
          type: 'scatter',
          mode: 'lines',
          fill: 'toself',
          fillcolor: isDark ? 'rgba(16, 185, 129, 0.22)' : 'rgba(16, 185, 129, 0.20)',
          line: { color: '#059669', width: 2 },
          name: data.is_bounded ? 'Région réalisable (bornée)' : 'Région réalisable (non bornée)',
          hoverinfo: 'name',
        })
      } else if (data.feasible_dimension === 'segment') {
        traces.push({
          x: data.feasible_polygon_vertices.map((p) => p.x1),
          y: data.feasible_polygon_vertices.map((p) => p.x2),
          type: 'scatter',
          mode: 'lines',
          line: { color: '#059669', width: 5 },
          name: 'Région réalisable (segment)',
        })
      } else if (data.feasible_dimension === 'point') {
        traces.push({
          x: [data.feasible_polygon_vertices[0].x1],
          y: [data.feasible_polygon_vertices[0].x2],
          type: 'scatter',
          mode: 'markers',
          marker: { color: '#059669', size: 11 },
          name: 'Région réalisable (point unique)',
        })
      }
    }

    // 2. Droites des contraintes + hachures côté interdit
    data.constraint_lines.forEach((line, idx) => {
      const color = CONSTRAINT_COLORS[idx % CONSTRAINT_COLORS.length]
      traces.push({
        x: line.x1_coords,
        y: line.x2_coords,
        type: 'scatter',
        mode: 'lines',
        line: { color, width: 2.3 },
        name: `${line.name} : ${line.expression}`,
        hovertemplate: `${line.expression}<extra></extra>`,
      })

      if (showForbiddenTicks && line.forbidden_side_segments.length > 0) {
        const tx: (number | null)[] = []
        const ty: (number | null)[] = []
        for (const seg of line.forbidden_side_segments) {
          tx.push(seg[0], seg[2], null)
          ty.push(seg[1], seg[3], null)
        }
        traces.push({
          x: tx as number[],
          y: ty as number[],
          type: 'scatter',
          mode: 'lines',
          line: { color, width: 1.2 },
          opacity: 0.55,
          showlegend: false,
          hoverinfo: 'skip',
        })
      }
    })

    // 3. Restrictions de non-négativité
    data.non_negativity_lines.forEach((line) => {
      traces.push({
        x: line.x1_coords,
        y: line.x2_coords,
        type: 'scatter',
        mode: 'lines',
        line: { color: axisColor, width: 1.5, dash: 'dot' },
        name: line.expression,
      })
    })

    // 4. Lignes iso-valeur de référence
    if (showSampleIsoLines) {
      data.sample_level_lines.forEach((iso, idx) => {
        traces.push({
          x: iso.x1_coords,
          y: iso.x2_coords,
          type: 'scatter',
          mode: 'lines',
          line: { color: isDark ? '#94a3b8' : '#64748b', width: 1.2, dash: 'dot' },
          opacity: 0.65,
          name: idx === 0 ? 'Iso-valeurs z (repères)' : iso.label,
          showlegend: idx === 0,
          hovertemplate: `${iso.label}<extra></extra>`,
        })
      })
    }

    // 5. Ligne de niveau optimale
    if (data.optimal_level_line) {
      traces.push({
        x: data.optimal_level_line.x1_coords,
        y: data.optimal_level_line.x2_coords,
        type: 'scatter',
        mode: 'lines',
        line: { color: '#dc2626', width: 2.5, dash: 'dash' },
        name: `Droite optimale (${data.optimal_level_line.label})`,
      })
    }

    // 6. Ligne interactive contrôlée par le curseur z
    if (interactiveLine) {
      traces.push({
        x: interactiveLine.x,
        y: interactiveLine.y,
        type: 'scatter',
        mode: 'lines',
        line: { color: '#f59e0b', width: 3 },
        name: `Droite mobile z = ${fmtNum(sliderZ)}`,
      })
    }

    // 7. Sommets extrêmes de la région réalisable
    if (data.extreme_vertices.length > 0) {
      const nonOpt = data.extreme_vertices.filter((v) => !v.is_optimal)
      if (nonOpt.length > 0) {
        traces.push({
          x: nonOpt.map((v) => v.x1),
          y: nonOpt.map((v) => v.x2),
          text: nonOpt.map(
            (v) =>
              `${v.label ?? ''} (${fmtNum(v.x1)}, ${fmtNum(v.x2)})<br>z = ${fmtNum(v.objective_value)}`,
          ),
          type: 'scatter',
          mode: 'markers+text',
          textposition: 'top right',
          marker: { color: '#0f766e', size: 8, line: { color: '#ffffff', width: 1.5 } },
          textfont: { color: textColor, size: 11 },
          name: 'Sommets réalisables',
          hovertemplate: '%{text}<extra></extra>',
        })
      }
    }

    // 8. Segment optimal si optimum multiple + Points optimaux
    if (data.status === 'multiple_optimal' && data.optimal_vertices.length >= 2) {
      traces.push({
        x: data.optimal_vertices.map((v) => v.x1),
        y: data.optimal_vertices.map((v) => v.x2),
        type: 'scatter',
        mode: 'lines',
        line: { color: '#dc2626', width: 5 },
        name: 'Segment des solutions optimales',
      })
    }

    if (data.optimal_vertices.length > 0) {
      traces.push({
        x: data.optimal_vertices.map((v) => v.x1),
        y: data.optimal_vertices.map((v) => v.x2),
        text: data.optimal_vertices.map(
          (v) =>
            `Optimum (${fmtNum(v.x1)}, ${fmtNum(v.x2)}) | z* = ${fmtNum(v.objective_value)}`,
        ),
        type: 'scatter',
        mode: 'markers+text',
        textposition: 'top left',
        marker: {
          color: '#dc2626',
          size: 13,
          symbol: 'diamond',
          line: { color: '#ffffff', width: 2 },
        },
        textfont: { color: '#dc2626', size: 12 },
        name: 'Solution optimale',
        hovertemplate: '%{text}<extra></extra>',
      })
    }

    // Vecteur direction d'amélioration (annotation fléchée)
    const annotations: Record<string, unknown>[] = []
    const gx = data.gradient_vector[0]
    const gy = data.gradient_vector[1]
    const gNorm = Math.hypot(gx, gy)
    if (gNorm > 1e-9) {
      const span = Math.min(
        data.x_range[1] - data.x_range[0],
        data.y_range[1] - data.y_range[0],
      )
      const arrowLen = span * 0.16
      const ax0 = Math.max(data.x_range[0] + span * 0.08, 0)
      const ay0 = Math.max(data.y_range[0] + span * 0.08, 0)
      const ax1 = ax0 + (gx / gNorm) * arrowLen
      const ay1 = ay0 + (gy / gNorm) * arrowLen
      annotations.push({
        x: ax1,
        y: ay1,
        ax: ax0,
        ay: ay0,
        xref: 'x',
        yref: 'y',
        axref: 'x',
        ayref: 'y',
        showarrow: true,
        arrowhead: 3,
        arrowsize: 1.2,
        arrowwidth: 2.2,
        arrowcolor: '#f59e0b',
        text: data.optimization_type === 'max' ? '∇z (+)' : '-∇z (min)',
        font: { color: '#f59e0b', size: 11 },
      })
    }

    const layout: Record<string, unknown> = {
      autosize: true,
      height: 540,
      paper_bgcolor: 'transparent',
      plot_bgcolor: isDark ? '#0f172a' : '#ffffff',
      font: { family: 'Inter, sans-serif', color: textColor },
      margin: { l: 55, r: 24, t: 36, b: 52 },
      xaxis: {
        title: data.variable_names[0] ?? 'x₁',
        range: data.x_range,
        gridcolor: gridColor,
        zeroline: true,
        zerolinecolor: axisColor,
        zerolinewidth: 1.8,
      },
      yaxis: {
        title: data.variable_names[1] ?? 'x₂',
        range: data.y_range,
        gridcolor: gridColor,
        zeroline: true,
        zerolinecolor: axisColor,
        zerolinewidth: 1.8,
        scaleanchor: 'x',
        scaleratio: 1,
      },
      legend: {
        orientation: 'h',
        y: -0.18,
        font: { size: 11.5 },
      },
      annotations,
      dragmode: 'pan',
    }

    Plotly.react(el, traces, layout, {
      responsive: true,
      displaylogo: false,
      scrollZoom: true,
    })

    return () => {
      // Keep instance responsive
    }
  }, [data, interactiveLine, showForbiddenTicks, showSampleIsoLines, sliderZ, theme])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div
        className="card"
        style={{
          padding: '14px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ flex: '1 1 300px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <label htmlFor="z-slider" style={{ fontWeight: 600, fontSize: 13.5 }}>
              Curseur de la droite objectif :{' '}
              <span className="math-mono" style={{ color: 'var(--warning)' }}>
                {fmtNum(data.objective_coefficients[0])}·{data.variable_names[0]} +{' '}
                {fmtNum(data.objective_coefficients[1])}·{data.variable_names[1]} ={' '}
                {fmtNum(sliderZ)}
              </span>
            </label>
            {data.optimal_objective_value !== null && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setSliderZ(data.optimal_objective_value!)}
              >
                Aller à z* = {fmtNum(data.optimal_objective_value)}
              </button>
            )}
          </div>
          <input
            id="z-slider"
            type="range"
            min={data.z_slider_min}
            max={data.z_slider_max}
            step={(data.z_slider_max - data.z_slider_min) / 200}
            value={sliderZ}
            onChange={(e) => setSliderZ(parseFloat(e.target.value))}
            style={{ width: '100%', accentColor: '#f59e0b' }}
          />
        </div>

        <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={showForbiddenTicks}
              onChange={(e) => setShowForbiddenTicks(e.target.checked)}
            />
            Hachures côté interdit
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={showSampleIsoLines}
              onChange={(e) => setShowSampleIsoLines(e.target.checked)}
            />
            Droites iso-valeur repères
          </label>
        </div>
      </div>

      <div className="card" style={{ padding: 12 }}>
        <div ref={plotRef} style={{ width: '100%', minHeight: 540 }} />
      </div>
    </div>
  )
}
