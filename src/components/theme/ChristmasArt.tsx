import type { CSSProperties } from "react";

/**
 * The Christmas scene as inline SVG, not emoji: colour emoji are blank on systems without an emoji font (some
 * Linux/Windows setups, embedded browsers), which made the sleigh, trees and cabin disappear. All decorative
 * (aria-hidden by the parent), sized by height.
 */
interface ArtProps {
  size: number;
  style?: CSSProperties;
  className?: string;
}

function Svg({ size, viewW, viewH, className, style, children }: ArtProps & { viewW: number; viewH: number; children: React.ReactNode }) {
  return (
    <svg className={className} style={style} height={size} width={(size * viewW) / viewH}
         viewBox={`0 0 ${viewW} ${viewH}`} aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

export function SleighArt(props: ArtProps) {
  return (
    <Svg {...props} viewW={260} viewH={70}>
      <defs>
        <radialGradient id="rdBody" cx="40%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#c8853a"/><stop offset="100%" stopColor="#6b3d1a"/>
        </radialGradient>
        <radialGradient id="rdBelly" cx="40%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#f5e4c0"/><stop offset="100%" stopColor="#c8a870"/>
        </radialGradient>
        <linearGradient id="santaCoat" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f05252"/><stop offset="100%" stopColor="#991b1b"/>
        </linearGradient>
        <linearGradient id="sleighBody" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e53e3e"/><stop offset="100%" stopColor="#7f1d1d"/>
        </linearGradient>
        <radialGradient id="santaFace" cx="40%" cy="35%" r="60%">
          <stop offset="0%" stopColor="#fce4c0"/><stop offset="100%" stopColor="#d4845a"/>
        </radialGradient>
      </defs>
      <path d="M40 38H66M84 38H108M126 38H152" stroke="#e6b422" strokeWidth="1.5" />
      {[10, 52, 94].map((x, i) => (
        <g key={x} transform={`translate(${x} ${i % 2 === 0 ? 8 : 12})`}>
         <g className="rd-body" style={{ animationDelay: `${i * -0.15}s` }}>
          {/* antlers */}
          <path className="rd-antlers" d="M9 14l-3-11M9 8l-5-2M11 14l4-11M13 8l4-3" stroke="#ffe08a" strokeWidth="2" strokeLinecap="round" fill="none" style={{ animationDelay: `${i * -0.5}s` }} />
          {[[6, 3], [4, 6], [15, 3], [17, 5]].map(([cx, cy]) => (
            <circle key={`${cx}${cy}`} className="rd-antler-tip" cx={cx} cy={cy} r="1.6" fill="#fff6c8" style={{ animationDelay: `${i * -0.5}s` }} />
          ))}
          <ellipse cx="26" cy="28" rx="16" ry="8" fill="url(#rdBody)" />
          <ellipse cx="20" cy="31" rx="9" ry="4" fill="url(#rdBelly)" />
          <circle cx="9" cy="19" r="6" fill="url(#rdBody)" />
          <path d="M14 22l8 4" stroke="#8b5020" strokeWidth="6" strokeLinecap="round" />
          <circle cx="7" cy="22" r="3" fill="url(#rdBelly)" />
          {/* lead reindeer has the red nose */}
          <circle cx="4" cy="21" r="2.4" fill={i === 0 ? "#e11d2e" : "#3b2a1a"} />
          <circle cx="9" cy="17" r="1.2" fill="#1c1208" />
          <g className="rd-legs-a" style={{ animationDelay: `${i * -0.1}s` }}>
            <path d="M18 34l-2 14M32 35l-2 13" stroke="#5b3a1a" strokeWidth="3.2" strokeLinecap="round" />
          </g>
          <g className="rd-legs-b" style={{ animationDelay: `${i * -0.1}s` }}>
            <path d="M24 35l-1 13M38 33l1 14" stroke="#5b3a1a" strokeWidth="3.2" strokeLinecap="round" />
          </g>
          <path d="M41 24c4-1 7 0 8 3" stroke="#5b3a1a" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          {/* harness */}
          <path d="M16 21l16 12" stroke="#e11d2e" strokeWidth="1.6" />
         </g>
        </g>
      ))}
      <g className="rd-sleigh">
      <path d="M150 36h96c-2 16-14 26-34 26h-56z" fill="url(#sleighBody)" />
      <path d="M150 36h96" stroke="#e6b422" strokeWidth="3" />
      <path d="M142 64c20 4 80 4 108 0" stroke="#e6b422" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M252 36c6-4 8 4 4 8" stroke="#e6b422" strokeWidth="3" fill="none" strokeLinecap="round" />
      <rect x="226" y="30" width="16" height="12" rx="2" fill="#2f855a" />
      <path d="M226 36h16M234 30v12" stroke="#e11d2e" strokeWidth="2" />
      {/* Santa: red coat, black belt, white beard, red hat */}
      <path d="M178 38c0-12 8-18 20-18s20 6 20 18z" fill="url(#santaCoat)" />
      <rect x="178" y="33" width="40" height="4" fill="#1f2937" />
      <rect x="194" y="32" width="8" height="6" fill="#e6b422" />
      <g className="rd-wave">
        <path d="M214 36l12-13" stroke="#dc2626" strokeWidth="6" strokeLinecap="round" />
        <circle cx="227" cy="21" r="3.6" fill="#fff" />
      </g>
      <g className="rd-head">
      <circle cx="198" cy="18" r="8" fill="url(#santaFace)" />
      <path d="M190 20c1 9 15 9 16 0c-3 2-13 2-16 0z" fill="#fff" />
      <circle cx="198" cy="18" r="1.1" fill="#1f2937" />
      <path d="M189 14c1-10 17-12 20-1z" fill="#dc2626" />
      <rect x="188" y="12" width="22" height="4" rx="2" fill="#fff" />
      <circle cx="210" cy="9" r="3.2" fill="#fff" />
      </g>
      </g>
    </Svg>
  );
}

export function TreeArt(props: ArtProps) {
  return (
    <Svg {...props} viewW={60} viewH={80}>
      <rect x="26" y="62" width="8" height="16" fill="#6b4423" />
      <path d="M30 2L10 28h40z" fill="#1f8a4c" />
      <path d="M30 18L6 48h48z" fill="#17703c" />
      <path d="M30 34L2 66h56z" fill="#1f8a4c" />
      <path d="M30 2l-6 9h12zM30 18l-8 11h16zM30 34l-10 12h20z" fill="#fff" opacity="0.9" />
      <circle cx="30" cy="3" r="3" fill="#ffd700" />
      <g className="tree-lights">
        {([
          [30,15,"#e11d2e",0],[22,24,"#ffd700",0.4],[38,22,"#3b82f6",0.8],
          [16,40,"#22c55e",1.2],[28,35,"#f97316",0.6],[42,38,"#e879f9",1.6],[36,44,"#ffd700",1.0],
          [12,56,"#e11d2e",0.3],[24,52,"#3b82f6",1.4],[40,55,"#22c55e",0.9],[48,58,"#f97316",1.8],
        ] as [number,number,string,number][]).map(([cx,cy,c,d],i)=>(
          <circle key={i} cx={cx} cy={cy} r="2.8" fill={c} className="tree-bulb" style={{animationDelay:`${d}s`,color:c}} />
        ))}
      </g>
    </Svg>
  );
}

export function CabinArt(props: ArtProps) {
  return (
    <Svg {...props} viewW={90} viewH={70}>
      <rect x="62" y="6" width="9" height="20" fill="#7a4a2a" />
      <path d="M2 34L45 4l43 30z" fill="#c0392b" />
      <path d="M2 34L45 4l43 30" stroke="#fff" strokeWidth="5" strokeLinejoin="round" fill="none" opacity="0.9" />
      <rect x="10" y="34" width="70" height="32" fill="#a9703f" />
      <rect x="38" y="44" width="16" height="22" rx="1" fill="#6b4423" />
      <rect x="15" y="41" width="18" height="16" rx="2" fill="#ff9900" className="cabin-win-glow" opacity="0.4" />
      <rect x="59" y="41" width="16" height="16" rx="2" fill="#ff9900" className="cabin-win-glow" opacity="0.4" style={{animationDelay:"1.4s"}} />
      <rect x="16" y="42" width="16" height="14" fill="#ffd966" />
      <rect x="60" y="42" width="14" height="14" fill="#ffd966" />
      <path d="M24 42v14M16 49h16M67 42v14M60 49h14" stroke="#6b4423" strokeWidth="1.5" />
      <circle cx="66" cy="5" r="3.5" fill="#c0b8b0" className="cabin-smoke" />
      <circle cx="68" cy="4" r="2.8" fill="#d0c8c0" className="cabin-smoke" style={{animationDelay:"1s"}} />
      <circle cx="64" cy="5" r="2.2" fill="#ddd8d4" className="cabin-smoke" style={{animationDelay:"2s"}} />
    </Svg>
  );
}

export function SnowmanArt(props: ArtProps) {
  return (
    <Svg {...props} viewW={50} viewH={80}>
      <circle cx="25" cy="58" r="20" fill="#fff" stroke="#cfd8e3" />
      <circle cx="25" cy="30" r="14" fill="#fff" stroke="#cfd8e3" />
      <rect x="14" y="8" width="22" height="9" fill="#2d3436" />
      <rect x="9" y="16" width="32" height="3" fill="#2d3436" />
      <circle cx="20" cy="27" r="1.6" fill="#2d3436" />
      <circle cx="30" cy="27" r="1.6" fill="#2d3436" />
      <path d="M25 31l11 3-11 2z" fill="#f39c12" />
      <circle cx="25" cy="50" r="2" fill="#2d3436" />
      <circle cx="25" cy="60" r="2" fill="#2d3436" />
      <path d="M11 23c8 8 20 8 28 0" stroke="#c0392b" strokeWidth="4" fill="none" />
    </Svg>
  );
}

export function GiftArt(props: ArtProps) {
  return (
    <Svg {...props} viewW={40} viewH={40}>
      <rect x="4" y="16" width="32" height="22" fill="#c0392b" />
      <rect x="2" y="10" width="36" height="9" fill="#e74c3c" />
      <rect x="17" y="10" width="6" height="28" fill="#ffd700" />
      <path d="M20 10c-10-12-18-2-8 0zM20 10c10-12 18-2 8 0z" fill="#ffd700" />
    </Svg>
  );
}

export function StockingArt(props: ArtProps) {
  return (
    <Svg {...props} viewW={36} viewH={50}>
      <rect x="6" y="2" width="20" height="9" rx="2" fill="#fff" />
      <path d="M8 11h16v22c0 8 6 6 8 14-6 4-18 2-20-4-2-6-4-6-4-14z" fill="#c0392b" />
      <path d="M8 40c4 2 8 2 12 0" stroke="#fff" strokeWidth="2.5" fill="none" />
    </Svg>
  );
}

/** Small presents Santa drops every few seconds; each one is a different kind. Positioned inside the sleigh sprite. */
const DROPS: { size: number; art: React.ReactNode }[] = [
  { size: 16, art: (<><rect x="2" y="8" width="20" height="14" fill="#c0392b" /><rect x="1" y="5" width="22" height="5" fill="#e74c3c" /><rect x="10" y="5" width="4" height="17" fill="#ffd700" /><path d="M12 5c-5-6-9-1-4 0zM12 5c5-6 9-1 4 0z" fill="#ffd700" /></>) },
  { size: 14, art: (<><rect x="2" y="8" width="20" height="14" fill="#2b6cb0" /><rect x="1" y="5" width="22" height="5" fill="#4299e1" /><rect x="10" y="5" width="4" height="17" fill="#fff" /><circle cx="12" cy="4" r="3" fill="#fff" /></>) },
  { size: 15, art: (<><circle cx="12" cy="14" r="9" fill="#2f855a" /><path d="M3 14h18M12 5v18" stroke="#ffd700" strokeWidth="2.5" /><circle cx="12" cy="4" r="3" fill="#e11d2e" /></>) },
  { size: 18, art: (<><path d="M16 4c0-3-8-3-8 2v16" stroke="#fff" strokeWidth="4.5" fill="none" strokeLinecap="round" /><path d="M8 18v4M8 12v3M10 4c3-1 5 0 6 2" stroke="#e11d2e" strokeWidth="4.5" fill="none" strokeLinecap="round" strokeDasharray="3 4" /></>) },
  { size: 15, art: (<><path d="M12 2l3 7 7 .6-5.4 4.6 1.7 7L12 17.6 5.7 21.2l1.7-7L2 9.6 9 9z" fill="#ffd700" stroke="#e6b422" /></>) },
  { size: 16, art: (<><path d="M5 10c0-6 14-6 14 0l2 12H3z" fill="#a9703f" /><path d="M7 10h10" stroke="#6b4423" strokeWidth="2.5" /><circle cx="12" cy="6" r="2.5" fill="#e11d2e" /></>) },
];

export function SleighGifts() {
  return (
    <>
      {DROPS.map((d, i) => (
        <span key={i} className="season-gift-drop" style={{ animationDelay: `${i * 3}s`, left: `${10 + i * 13}%` }}>
          <svg width={d.size} height={d.size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">{d.art}</svg>
        </span>
      ))}
    </>
  );
}

/** Arctic fox, facing right; the parent flips it when it turns. Diagonal-pair trot, bobbing body, digging head and paws. */
export function FoxArt(props: ArtProps) {
  const line = "#8b7a6e";
  const cream = "#f7f2e8";
  return (
    <Svg {...props} viewW={64} viewH={36}>
      <g className="fox-bob">
        <path className="fox-tail" d="M12 18C2 10-2 22 4 26c4 3 9 1 12-3z" fill={cream} stroke={line} strokeWidth="1.4" />
        <g className="fox-lA"><path d="M18 26l-2 8" stroke={line} strokeWidth="3.4" strokeLinecap="round" /></g>
        <g className="fox-lB"><path d="M24 27l-1 7" stroke={line} strokeWidth="3.4" strokeLinecap="round" /></g>
        <ellipse cx="26" cy="21" rx="15" ry="8" fill={cream} stroke={line} strokeWidth="1.4" />
        <g className="fox-paws">
          <g className="fox-lB"><path d="M34 26l-1 8" stroke={line} strokeWidth="3.4" strokeLinecap="round" /></g>
          <g className="fox-lA"><path d="M40 25l2 9" stroke={line} strokeWidth="3.4" strokeLinecap="round" /></g>
        </g>
        <g className="fox-head">
          <path d="M38 14l2-9 5 6M46 11l4-8 2 9" fill="#fff" stroke={line} strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M40 8l1-3 2 3M47 8l2-4 1 4" fill="#f4b6c2" />
          <ellipse cx="46" cy="16" rx="10" ry="7.5" fill={cream} stroke={line} strokeWidth="1.4" />
          <path d="M52 17l8 3-8 3z" fill={cream} stroke={line} strokeWidth="1.4" strokeLinejoin="round" />
          <circle cx="60" cy="20" r="1.9" fill="#1f2937" />
          <circle cx="49" cy="14" r="1.3" fill="#1f2937" />
        </g>
      </g>
      <g className="fox-snow">
        <circle cx="38" cy="33" r="1.6" fill="#fff" stroke={line} strokeWidth="0.6" />
        <circle cx="42" cy="34" r="1.3" fill="#fff" stroke={line} strokeWidth="0.6" />
        <circle cx="35" cy="34" r="1.1" fill="#fff" stroke={line} strokeWidth="0.6" />
      </g>
    </Svg>
  );
}
