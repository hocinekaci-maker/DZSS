'use client';

import { forwardRef, useMemo, useState } from 'react';
import { GraphicalData2D } from '@/lib/simplex/types';

interface GraphicalPolygonProps {
  data: GraphicalData2D;
  currentStepIndex?: number; // index dans pathPoints pour animer le sommet courant
  varNames?: [string, string];
}

export const GraphicalPolygon = forwardRef<SVGSVGElement, GraphicalPolygonProps>(
  function GraphicalPolygon({ data, currentStepIndex, varNames = ['x₁', 'x₂'] }, ref) {
    const [zSlider, setZSlider] = useState<number>(() => {
      const last = data.pathPoints[data.pathPoints.length - 1];
      return last ? last.z : 0;
    });

    const width = 520;
    const height = 360;
    const pad = 44;
    const maxB = data.maxBound || 10;

    const toSvgX = (x: number) => pad + (x / maxB) * (width - pad * 1.6);
    const toSvgY = (y: number) => height - pad - (y / maxB) * (height - pad * 1.6);

    const polygonPointsStr = useMemo(
      () => data.feasiblePolygon.map((p) => `${toSvgX(p.x)},${toSvgY(p.y)}`).join(' '),
      [data.feasiblePolygon, maxB]
    );

    // Droite objectif c1*x + c2*y = zSlider
    const [c1, c2] = data.objectiveCoeffs;
    const isoLine = useMemo(() => {
      if (Math.abs(c1) < 1e-9 && Math.abs(c2) < 1e-9) return null;
      const pts: { x: number; y: number }[] = [];
      if (Math.abs(c2) > 1e-9) {
        pts.push({ x: 0, y: zSlider / c2 });
        pts.push({ x: maxB, y: (zSlider - c1 * maxB) / c2 });
      } else {
        pts.push({ x: zSlider / c1, y: 0 });
        pts.push({ x: zSlider / c1, y: maxB });
      }
      return pts;
    }, [c1, c2, zSlider, maxB]);

    const activeIdx =
      currentStepIndex !== undefined
        ? Math.min(Math.max(currentStepIndex, 0), Math.max(0, data.pathPoints.length - 1))
        : data.pathPoints.length - 1;
    const activePt = data.pathPoints[activeIdx];

    const zValues = data.pathPoints.map((p) => p.z);
    const zMin = zValues.length ? Math.min(0, ...zValues) : 0;
    const zMax = zValues.length ? Math.max(10, ...zValues) * 1.2 : 100;

    return (
      <div className="space-y-3">
        <svg
          ref={ref}
          viewBox={`0 0 ${width} ${height}`}
          className="w-full rounded-xl border border-[#E2E6F3] dark:border-[#232D48] bg-white dark:bg-[#0B0F1A]"
          role="img"
          aria-label="Représentation graphique 2D du polytope réalisable"
        >
          {/* Grille légère */}
          {[0.25, 0.5, 0.75, 1].map((t) => (
            <g key={t} opacity={0.18}>
              <line
                x1={toSvgX(t * maxB)}
                y1={pad * 0.5}
                x2={toSvgX(t * maxB)}
                y2={height - pad}
                stroke="#64748B"
                strokeDasharray="3 3"
              />
              <line
                x1={pad}
                y1={toSvgY(t * maxB)}
                x2={width - pad * 0.6}
                y2={toSvgY(t * maxB)}
                stroke="#64748B"
                strokeDasharray="3 3"
              />
            </g>
          ))}

          {/* Axes */}
          <line x1={pad} y1={height - pad} x2={width - 16} y2={height - pad} stroke="#64748B" strokeWidth="1.5" />
          <line x1={pad} y1={height - pad} x2={pad} y2={16} stroke="#64748B" strokeWidth="1.5" />
          <text x={width - 28} y={height - pad + 18} fontSize="11" fill="#64748B" fontFamily="monospace">
            {varNames[0]}
          </text>
          <text x={pad - 20} y={24} fontSize="11" fill="#64748B" fontFamily="monospace">
            {varNames[1]}
          </text>

          {/* Polygone réalisable */}
          {data.isFeasible && data.feasiblePolygon.length >= 3 && (
            <polygon
              points={polygonPointsStr}
              fill="rgba(47, 75, 224, 0.16)"
              stroke="#2F4BE0"
              strokeWidth="2"
            />
          )}

          {/* Droites de contraintes */}
          {data.constraintsLines.map((cl, i) => {
            let p1 = { x: 0, y: 0 };
            let p2 = { x: maxB, y: 0 };
            if (Math.abs(cl.b) > 1e-9 && Math.abs(cl.a) > 1e-9) {
              p1 = { x: 0, y: cl.rhs / cl.b };
              p2 = { x: cl.rhs / cl.a, y: 0 };
              if (p1.y < 0 || p2.x < 0) {
                p1 = { x: 0, y: cl.rhs / cl.b };
                p2 = { x: maxB, y: (cl.rhs - cl.a * maxB) / cl.b };
              }
            } else if (Math.abs(cl.b) > 1e-9) {
              p1 = { x: 0, y: cl.rhs / cl.b };
              p2 = { x: maxB, y: cl.rhs / cl.b };
            } else if (Math.abs(cl.a) > 1e-9) {
              p1 = { x: cl.rhs / cl.a, y: 0 };
              p2 = { x: cl.rhs / cl.a, y: maxB };
            }
            return (
              <g key={i}>
                <line
                  x1={toSvgX(p1.x)}
                  y1={toSvgY(p1.y)}
                  x2={toSvgX(p2.x)}
                  y2={toSvgY(p2.y)}
                  stroke="#94A3B8"
                  strokeWidth="1.2"
                  strokeDasharray="5 3"
                />
              </g>
            );
          })}

          {/* Droite objectif mobile P = cste */}
          {isoLine && (
            <line
              x1={toSvgX(isoLine[0].x)}
              y1={toSvgY(isoLine[0].y)}
              x2={toSvgX(isoLine[1].x)}
              y2={toSvgY(isoLine[1].y)}
              stroke="#D97706"
              strokeWidth="2"
              strokeDasharray="6 4"
            />
          )}

          {/* Sommets du polygone */}
          {data.feasiblePolygon.map((v, idx) => (
            <circle
              key={idx}
              cx={toSvgX(v.x)}
              cy={toSvgY(v.y)}
              r="4"
              fill="#2F4BE0"
              opacity={0.7}
            />
          ))}

          {/* Trajectoire du simplexe */}
          {data.pathPoints.length > 1 && (
            <polyline
              fill="none"
              stroke="#059669"
              strokeWidth="2.2"
              points={data.pathPoints
                .slice(0, activeIdx + 1)
                .map((p) => `${toSvgX(p.x)},${toSvgY(p.y)}`)
                .join(' ')}
            />
          )}

          {/* Point courant */}
          {activePt && (
            <g>
              <circle
                cx={toSvgX(activePt.x)}
                cy={toSvgY(activePt.y)}
                r="7"
                fill="#059669"
                stroke="#FFFFFF"
                strokeWidth="2"
              />
              <text
                x={toSvgX(activePt.x) + 10}
                y={toSvgY(activePt.y) - 8}
                fontSize="11"
                fontWeight="bold"
                fill="#059669"
                fontFamily="monospace"
              >
                ({Number(activePt.x.toFixed(2))}, {Number(activePt.y.toFixed(2))})
              </text>
            </g>
          )}
        </svg>

        <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 rounded-xl bg-[#F7F8FC] dark:bg-[#151A2D] border border-[#E2E6F3] dark:border-[#232D48] text-xs">
          <label className="flex items-center gap-3 flex-1 min-w-[200px]">
            <span className="font-semibold text-[#D97706] whitespace-nowrap">
              Droite P = {Number(zSlider.toFixed(1))}
            </span>
            <input
              type="range"
              min={zMin}
              max={zMax}
              step={Math.max(0.5, (zMax - zMin) / 100)}
              value={zSlider}
              onChange={(e) => setZSlider(Number(e.target.value))}
              className="w-full accent-[#D97706]"
            />
          </label>
          <span className="text-[11px] text-[#5B647D] dark:text-[#94A3B8]">
            Déplacez la droite objectif parallèlement à elle-même
          </span>
        </div>
      </div>
    );
  }
);
