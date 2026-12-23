import React, { useRef, useState } from 'react';

export interface RadarDatum {
  key: string;
  label: string;
  original: number; // 0-100
  target: number; // 0-100
  recommended?: number; // 0-100
}

interface InteractiveRadarProps {
  data: RadarDatum[];
  showOriginal: boolean;
  showTarget: boolean;
  showRecommended: boolean;
  onChangeAxis: (key: string, nextValue: number) => void;
  onDragStateChange?: (isDragging: boolean) => void;
  size?: number;
}

const clamp = (v: number, min = 0, max = 100) => Math.max(min, Math.min(max, v));

export const InteractiveRadar: React.FC<InteractiveRadarProps> = ({
  data,
  showOriginal,
  showTarget,
  showRecommended,
  onChangeAxis,
  onDragStateChange,
  size = 460,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{ idx: number; key: string; pointerId: number; lastVal: number | null } | null>(null);
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const count = data.length;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = count > 12 ? size * 0.3 : size * 0.33;
  const labelR = maxR + (count > 12 ? 26 : 24);

  const angleFor = (idx: number) => (Math.PI * 2 * idx) / count - Math.PI / 2;

  const pointFor = (idx: number, val: number) => {
    const r = (clamp(val) / 100) * maxR;
    const a = angleFor(idx);
    return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
  };

  const polygonPoints = (vals: number[]) =>
    vals
      .map((v, i) => {
        const p = pointFor(i, v);
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      })
      .join(' ');

  const updateFromPointer = (idx: number, key: string, clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const scaleX = size / rect.width;
    const scaleY = size / rect.height;
    const px = (clientX - rect.left) * scaleX - cx;
    const py = (clientY - rect.top) * scaleY - cy;

    // Project cursor onto the axis unit vector so dragging feels locked and precise
    const a = angleFor(idx);
    const proj = px * Math.cos(a) + py * Math.sin(a);
    const nextVal = Math.round(clamp((proj / maxR) * 100));
    if (dragRef.current && dragRef.current.key === key && dragRef.current.lastVal === nextVal) {
      return;
    }
    if (dragRef.current && dragRef.current.key === key) {
      dragRef.current.lastVal = nextVal;
    }
    onChangeAxis(key, nextVal);
  };

  const endDrag = (pointerId?: number) => {
    const active = dragRef.current;
    if (!active) return;
    if (typeof pointerId === 'number' && svgRef.current?.hasPointerCapture(pointerId)) {
      try {
        svgRef.current.releasePointerCapture(pointerId);
      } catch {
        // Ignore if already released
      }
    }
    dragRef.current = null;
    setDraggingKey(null);
    onDragStateChange?.(false);
  };

  const rings = [25, 50, 75, 100];
  const activeKey = draggingKey || hoveredKey;
  const activeDatum = activeKey ? data.find((d) => d.key === activeKey) : null;

  return (
    <div className="ir-wrap">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${size} ${size}`}
        className="ir-svg"
        role="img"
        aria-label="Interactive sound shape radar graph"
        onPointerMove={(e) => {
          const active = dragRef.current;
          if (!active || active.pointerId !== e.pointerId) return;
          updateFromPointer(active.idx, active.key, e.clientX, e.clientY);
        }}
        onPointerUp={(e) => endDrag(e.pointerId)}
        onPointerCancel={(e) => endDrag(e.pointerId)}
      >
        {/* Concentric grid rings */}
        {rings.map((ring) => (
          <polygon
            key={ring}
            points={polygonPoints(data.map(() => ring))}
            fill="none"
            stroke="rgba(255,255,255,0.07)"
            strokeWidth={1}
          />
        ))}

        {/* Axis spokes & labels */}
        {data.map((d, i) => {
          const outer = pointFor(i, 100);
          const a = angleFor(i);
          const lx = cx + Math.cos(a) * labelR;
          const ly = cy + Math.sin(a) * labelR;
          const cos = Math.cos(a);
          const anchor = Math.abs(cos) < 0.2 ? 'middle' : cos > 0 ? 'start' : 'end';
          const delta = Math.round(d.target - d.original);
          const isAdjusted = delta !== 0;
          const isActive = activeKey === d.key;

          return (
            <g key={d.key}>
              <line
                x1={cx}
                y1={cy}
                x2={outer.x}
                y2={outer.y}
                stroke={isActive || isAdjusted ? 'rgba(229,161,61,0.45)' : 'rgba(255,255,255,0.08)'}
                strokeWidth={isActive ? 1.5 : 1}
              />
              <text
                x={lx}
                y={ly}
                textAnchor={anchor}
                dominantBaseline="middle"
                className={`ir-label ${isAdjusted ? 'is-adjusted' : ''} ${isActive ? 'is-active' : ''} ${count > 12 ? 'is-dense' : ''}`}
              >
                {d.label}
                {isAdjusted ? ` ${delta > 0 ? `+${delta}` : delta}` : ''}
              </text>
            </g>
          );
        })}

        {/* Original polygon */}
        {showOriginal && (
          <polygon
            points={polygonPoints(data.map((d) => d.original))}
            fill="rgba(148,163,184,0.09)"
            stroke="#94a3b8"
            strokeWidth={1.5}
            strokeDasharray="4 4"
            style={{ pointerEvents: 'none' }}
          />
        )}

        {/* Recommended overlay polygon */}
        {showRecommended && data.every((d) => typeof d.recommended === 'number') && (
          <polygon
            points={polygonPoints(data.map((d) => d.recommended as number))}
            fill="rgba(229,161,61,0.18)"
            stroke="#e5a13d"
            strokeWidth={2}
            style={{
              pointerEvents: 'none',
              transition: draggingKey ? 'none' : 'opacity 200ms ease',
            }}
          />
        )}

        {/* Target polygon */}
        {showTarget && (
          <polygon
            points={polygonPoints(data.map((d) => d.target))}
            fill="rgba(244,244,242,0.12)"
            stroke="#f4f4f2"
            strokeWidth={2}
            style={{ pointerEvents: 'none' }}
          />
        )}

        {/* Draggable handles directly on every axis */}
        {showTarget &&
          data.map((d, i) => {
            const p = pointFor(i, d.target);
            const delta = Math.round(d.target - d.original);
            const isAdjusted = delta !== 0;
            const isActive = activeKey === d.key;

            return (
              <g
                key={`h-${d.key}`}
                className="ir-handle-group"
                onPointerEnter={() => {
                  if (!dragRef.current) setHoveredKey(d.key);
                }}
                onPointerLeave={() => {
                  if (!dragRef.current) setHoveredKey(null);
                }}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  svgRef.current?.setPointerCapture(e.pointerId);
                  dragRef.current = { idx: i, key: d.key, pointerId: e.pointerId, lastVal: null };
                  setDraggingKey(d.key);
                  setHoveredKey(d.key);
                  onDragStateChange?.(true);
                  updateFromPointer(i, d.key, e.clientX, e.clientY);
                }}
              >
                {/* Invisible wider hit target for effortless dragging */}
                <circle cx={p.x} cy={p.y} r={count > 12 ? 12 : 16} fill="transparent" />
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isActive ? 6.5 : isAdjusted ? 5.5 : count > 12 ? 4 : 5}
                  fill={isAdjusted || isActive ? '#e5a13d' : '#f4f4f2'}
                  stroke="#0c0c0d"
                  strokeWidth={1.75}
                />
              </g>
            );
          })}
      </svg>

      <div className="ir-hint-bar">
        {activeDatum ? (
          <span>
            <strong>{activeDatum.label}</strong>
            {' · '}Original {Math.round(activeDatum.original)}
            {' → '}Target <strong>{Math.round(activeDatum.target)}</strong>
            {typeof activeDatum.recommended === 'number' && (
              <>
                {' · '}Match <em className="amber">{Math.round(activeDatum.recommended)}</em>
              </>
            )}
          </span>
        ) : (
          <span>Drag any node along its spoke to adjust the mix directly on the graph</span>
        )}
      </div>
    </div>
  );
};
