import { useId } from "react";
import { EvaPortrait } from "@/components/eva/eva-companion";

export function MembershipArt({ pro }: { pro: boolean }) {
  const id = useId();
  return (
    <div className="membership-art" aria-hidden="true">
      {pro && <EvaPortrait decorative mood="encouraging" />}
      <svg viewBox="0 0 160 126" fill="none">
        <defs>
          <linearGradient id={id} x2=".7" y2="1">
            <stop stopColor={pro ? "#fff9c4" : "#fff"} />
            <stop offset=".5" stopColor={pro ? "#ffca51" : "#f5ebff"} />
            <stop offset="1" stopColor={pro ? "#fa9038" : "#c6aee7"} />
          </linearGradient>
        </defs>
        {pro ? (
          <g transform="rotate(12 81 27)">
            <path d="M58 13l14 10L81 7l9 16 14-10-6 21H64z" fill={`url(#${id})`} stroke="#ffec9f" strokeWidth="1.5" strokeLinejoin="round"/>
            <path d="M65 37h32" stroke="#ffd363" strokeWidth="4" strokeLinecap="round"/>
            <circle cx="81" cy="7" r="3" fill="#fff6c4" />
          </g>
        ) : (
          <g transform="rotate(12 80 63)">
            <rect x="40" y="28" width="64" height="82" rx="10" fill="#9965bf" transform="rotate(-23 72 69)" />
            <rect x="44" y="22" width="64" height="83" rx="9" fill="#dd9fe6" transform="rotate(-12 76 64)" />
            <rect x="50" y="17" width="64" height="84" rx="9" fill={`url(#${id})`} stroke="white" />
            <path d="M62 32h22" stroke="#704182" strokeWidth="5" strokeLinecap="round" />
            {[47,61,75].map(y => <g key={y} transform={`translate(61 ${y})`}>
              <path d="M0 0l2 2 4-5" stroke="#964282" strokeLinecap="round" strokeWidth="2.5" />
              <path d="M13 0h25" stroke="#bfa5cb" strokeWidth="3.5" strokeLinecap="round" />
            </g>)}
            <circle cx="112" cy="82" r="18" fill="#863465" />
            <circle cx="111" cy="80" r="17" fill="#cd437d" stroke="#ffb6d7" strokeWidth="2"/>
            <path d="M104 80l5 5 9-11" stroke="white" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        )}
        <path d="M24 30q1 9 9 10-8 1-9 10-1-9-9-10 8-1 9-10M135 49q1 6 6 7-5 1-6 7-1-6-6-7 5-1 6-7M35 93q1 5 5 6-4 1-5 6-1-5-5-6 4-1 5-6" fill={pro ? "#ffe690" : "#ffe4fc"} />
      </svg>
    </div>
  );
}
