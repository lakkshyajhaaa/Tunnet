import React, { useRef, useState } from 'react';
import './HeroHardwareDeck.css';

interface HeroHardwareDeckProps {
  value: number; // 0-100
  onChange: (nextVal: number) => void;
  label?: string;
}

const TICKS = Array.from({ length: 36 }, (_, i) => i * 10);

export const HeroHardwareDeck: React.FC<HeroHardwareDeckProps> = ({
  value,
  onChange,
  label = 'GUITAR',
}) => {
  const dragStartRef = useRef<{ x: number; y: number; startVal: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  // Map 0..100 -> -135deg..+135deg sweep
  const angleDeg = -135 + (value / 100) * 270;
  const arcPct = Math.max(4, Math.min(100, value));

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = { x: e.clientX, y: e.clientY, startVal: value };
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = dragStartRef.current.y - e.clientY;
    const delta = (dx + dy) * 0.45;
    const next = Math.max(0, Math.min(100, Math.round(dragStartRef.current.startVal + delta)));
    onChange(next);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartRef.current) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      dragStartRef.current = null;
      setDragging(false);
    }
  };

  return (
    <div className="hhd-stage" aria-label="Interactive rotary audio dial">
      <div className="hhd-chassis">
        <div className="hhd-chassis-top">
          <div className="hhd-engraving">T·U·N·N·E·T&nbsp;&nbsp;/&nbsp;&nbsp;24D</div>
          <div className="hhd-led-row">
            <span className="hhd-led-dot" />
            <span className="hhd-led-label">{label} {value.toString().padStart(2, '0')}</span>
          </div>
        </div>

        <div className="hhd-controls">
          {/* Left recessed transport glyphs */}
          <div className="hhd-side-left" aria-hidden="true">
            <div className="hhd-recess-btn"><span className="hhd-dot-glyph" /></div>
            <div className="hhd-recess-btn"><span className="hhd-bar-glyph" /></div>
            <div className="hhd-mini-knob" />
          </div>

          {/* Center interactive brushed-aluminum rotary dial */}
          <div
            className={`hhd-dial-assembly ${dragging ? 'is-dragging' : ''}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            role="slider"
            aria-label={`Adjust ${label}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={value}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                e.preventDefault();
                onChange(Math.min(100, value + 4));
              } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                e.preventDefault();
                onChange(Math.max(0, value - 4));
              }
            }}
          >
            {/* Precision tick ring */}
            <div className="hhd-ticks" aria-hidden="true">
              {TICKS.map((deg) => (
                <span
                  key={deg}
                  className={`hhd-tick ${deg % 30 === 0 ? 'major' : ''}`}
                  style={{ transform: `rotate(${deg}deg)` }}
                />
              ))}
            </div>

            {/* Luminous copper-amber conic ring */}
            <div
              className="hhd-glow-ring"
              style={{
                background: `conic-gradient(from -135deg, #d89a4e 0deg, #f3c47d ${arcPct * 2.7}deg, rgba(255,255,255,0.06) ${arcPct * 2.7}deg, rgba(255,255,255,0.04) 270deg, transparent 270deg)`,
              }}
            />

            {/* Knurled outer bezel */}
            <div className="hhd-dial-bezel">
              {/* Machined radial-brushed cap */}
              <div
                className="hhd-dial-cap"
                style={{ transform: `rotate(${angleDeg}deg)` }}
              >
                <span className="hhd-dial-marker" />
              </div>
            </div>
          </div>

          {/* Right secondary brushed knobs + toggle */}
          <div className="hhd-side-right" aria-hidden="true">
            <div className="hhd-mini-knob" />
            <div className="hhd-mini-knob" />
            <div className="hhd-toggle">
              <span className="hhd-toggle-bat" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
