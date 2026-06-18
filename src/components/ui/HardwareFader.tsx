import React, { useRef, useState, useEffect } from 'react';
import './HardwareFader.css';

interface HardwareFaderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (val: number) => void;
}

export const HardwareFader: React.FC<HardwareFaderProps> = ({ label, value, min, max, onChange }) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const percentage = ((value - min) / (max - min)) * 100;

  const updateValue = (clientX: number) => {
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    let newPercent = ((clientX - rect.left) / rect.width);
    newPercent = Math.max(0, Math.min(1, newPercent));
    const newValue = Math.round(min + (max - min) * newPercent);
    onChange(newValue);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    setIsDragging(true);
    updateValue(e.clientX);
  };

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (isDragging) updateValue(e.clientX);
    };
    const handlePointerUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerUp);
    }
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [isDragging]);

  return (
    <div className="hardware-fader-group">
      <div className="fader-label-row">
        <span className="fader-label">{label.toUpperCase()}</span>
        <span className="retro-display fader-value">{value.toString().padStart(2, '0')}</span>
      </div>
      <div 
        className="fader-track" 
        ref={trackRef} 
        onPointerDown={handlePointerDown}
      >
        <div className="fader-fill" style={{ width: `${percentage}%` }} />
        <div className="fader-thumb" style={{ left: `${percentage}%` }}>
          <div className="fader-thumb-grip" />
          <div className="fader-thumb-grip" />
          <div className="fader-thumb-grip" />
        </div>
      </div>
    </div>
  );
};
