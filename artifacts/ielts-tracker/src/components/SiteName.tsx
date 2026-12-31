import React from 'react';

/** Animated site name: "2027" rolls in digit by digit, ".Ajmain" types in letter by letter, then a soft shimmer sweeps across. */
export function SiteName({ light = false, className = '', style }: { light?: boolean; className?: string; style?: React.CSSProperties }) {
  const digits = '2027'.split('');
  const letters = 'Ajmain'.split('');
  return (
    <span className={`site-name ${light ? 'site-name-light' : ''} ${className}`} style={style} aria-label="2027.Ajmain">
      <span aria-hidden="true" className="site-name-year">
        {digits.map((d, i) => (
          <span key={i} className="sn-digit" style={{ animationDelay: `${i * 110}ms` }}>{d}</span>
        ))}
      </span>
      <span aria-hidden="true" className="sn-dot">.</span>
      <span aria-hidden="true" className="site-name-word">
        {letters.map((l, i) => (
          <span key={i} className="sn-letter" style={{ animationDelay: `${520 + i * 70}ms` }}>{l}</span>
        ))}
      </span>
    </span>
  );
}
