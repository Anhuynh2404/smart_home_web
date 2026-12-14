/**
 * Minimalist flat line-art Smart Home illustration matching the Welcome Hero Card aesthetic.
 */
export function WelcomeLineArt({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 180 112"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      {/* Floor baseline */}
      <line
        x1="12"
        y1="102"
        x2="168"
        y2="102"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.35"
      />
      {/* Smart cabinet / hub panel on left */}
      <rect
        x="22"
        y="34"
        width="34"
        height="68"
        rx="5"
        stroke="currentColor"
        strokeWidth="1.6"
        fill="var(--bg-tile)"
      />
      <line x1="22" y1="62" x2="56" y2="62" stroke="currentColor" strokeWidth="1.3" opacity="0.5" />
      <rect
        x="28"
        y="42"
        width="14"
        height="10"
        rx="2"
        fill="var(--accent)"
        stroke="currentColor"
        strokeWidth="1.1"
      />
      <circle cx="48" cy="47" r="2" fill="var(--primary)" />
      <line
        x1="50"
        y1="68"
        x2="50"
        y2="78"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Top smart AC / air monitor unit */}
      <rect
        x="82"
        y="14"
        width="54"
        height="16"
        rx="4"
        stroke="currentColor"
        strokeWidth="1.5"
        fill="var(--bg-surface)"
      />
      <line
        x1="90"
        y1="24"
        x2="128"
        y2="24"
        stroke="currentColor"
        strokeWidth="1.2"
        opacity="0.5"
      />
      {/* Gentle airflow curves */}
      <path
        d="M96 34 C96 39, 92 41, 92 45 M108 34 C108 39, 104 41, 104 45 M120 34 C120 39, 116 41, 116 45"
        stroke="var(--sage)"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeDasharray="2 2"
      />

      {/* Wall smart dashboard screen */}
      <rect
        x="114"
        y="46"
        width="40"
        height="26"
        rx="4"
        stroke="currentColor"
        strokeWidth="1.5"
        fill="var(--bg-surface)"
      />
      <path
        d="M121 63 L128 57 L134 60 L146 52"
        stroke="var(--primary)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="146" cy="52" r="2" fill="var(--primary)" />

      {/* Person silhouette holding smart controller */}
      <circle cx="88" cy="44" r="6.5" fill="var(--primary)" />
      <path
        d="M78 60 C78 54, 82 52, 88 52 C94 52, 98 54, 98 60 L96 76 L80 76 Z"
        fill="var(--primary)"
      />
      {/* Arm holding smartphone */}
      <path
        d="M96 58 L106 62 L104 66"
        stroke="var(--primary)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect
        x="102"
        y="57"
        width="6"
        height="9"
        rx="1.5"
        fill="var(--bg-surface)"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      {/* Legs */}
      <line
        x1="84"
        y1="76"
        x2="82"
        y2="101"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <line
        x1="92"
        y1="76"
        x2="95"
        y2="101"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* Potted plant on far right */}
      <path
        d="M148 86 L158 86 L156 102 L150 102 Z"
        fill="var(--accent)"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <path
        d="M153 86 C149 78, 145 77, 145 72 C150 73, 152 78, 153 84 C154 77, 158 73, 162 74 C160 80, 156 82, 153 86 Z"
        fill="var(--sage)"
      />

      {/* Minimalist wifi pulse above phone */}
      <path
        d="M101 51 A6 6 0 0 1 110 51"
        stroke="var(--primary)"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path
        d="M103 54 A3 3 0 0 1 108 54"
        stroke="var(--primary)"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export type CameraRoomKind = 'entryway' | 'living' | 'bedroom' | 'garden';

/**
 * Architectural interior demo previews for the 4-column camera monitoring strip.
 * Strictly non-biometric (no faces/people) to uphold SEC-006 privacy rules.
 */
export function CameraRoomPreview({ kind }: { kind: CameraRoomKind }) {
  if (kind === 'entryway') {
    return (
      <svg
        viewBox="0 0 320 200"
        className="h-full w-full object-cover"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="entryWall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d8e0de" />
            <stop offset="100%" stopColor="#aebcb9" />
          </linearGradient>
          <linearGradient id="entryFloor" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#7a6855" />
            <stop offset="100%" stopColor="#524438" />
          </linearGradient>
          <linearGradient id="entryDoor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#264b44" />
            <stop offset="100%" stopColor="#16302b" />
          </linearGradient>
        </defs>
        <rect width="320" height="142" fill="url(#entryWall)" />
        <polygon points="0,142 320,142 320,200 0,200" fill="url(#entryFloor)" />
        {/* Main Entrance Door */}
        <rect x="108" y="24" width="82" height="122" rx="3" fill="url(#entryDoor)" />
        <rect
          x="116"
          y="34"
          width="66"
          height="44"
          rx="2"
          fill="#1e3d37"
          stroke="#3c6b62"
          strokeWidth="1.5"
        />
        <rect
          x="116"
          y="88"
          width="66"
          height="48"
          rx="2"
          fill="#1e3d37"
          stroke="#3c6b62"
          strokeWidth="1.5"
        />
        <circle cx="176" cy="90" r="3.5" fill="#d4af37" />
        {/* Pi 3B Edge Terminal Mounted Next to Door */}
        <rect x="206" y="72" width="22" height="32" rx="4" fill="#111827" />
        <rect x="210" y="77" width="14" height="12" rx="2" fill="#2d8a78" opacity="0.85" />
        <circle cx="217" cy="96" r="2" fill="#4ade80" />
        {/* Warm sconce light */}
        <circle cx="72" cy="52" r="24" fill="#fef3c7" opacity="0.32" />
        <rect x="66" y="46" width="12" height="18" rx="3" fill="#fffbeb" />
        {/* Potted plant */}
        <rect x="248" y="120" width="22" height="24" rx="3" fill="#d1d5db" />
        <ellipse cx="259" cy="112" rx="18" ry="16" fill="#2d6a4f" />
        <ellipse cx="252" cy="106" rx="11" ry="12" fill="#40916c" />
      </svg>
    );
  }

  if (kind === 'living') {
    return (
      <svg
        viewBox="0 0 320 200"
        className="h-full w-full object-cover"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="livWall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#eceae4" />
            <stop offset="100%" stopColor="#d7d3c8" />
          </linearGradient>
          <linearGradient id="livWindow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#bae6fd" />
            <stop offset="100%" stopColor="#e0f2fe" />
          </linearGradient>
        </defs>
        <rect width="320" height="145" fill="url(#livWall)" />
        <rect y="145" width="320" height="55" fill="#b89f82" />
        {/* Large sunlit window */}
        <rect
          x="26"
          y="22"
          width="96"
          height="84"
          rx="2"
          fill="url(#livWindow)"
          stroke="#ffffff"
          strokeWidth="4"
        />
        <line x1="74" y1="22" x2="74" y2="106" stroke="#ffffff" strokeWidth="3" />
        {/* Modern sofa */}
        <rect x="116" y="106" width="150" height="44" rx="10" fill="#466963" />
        <rect x="128" y="92" width="126" height="24" rx="6" fill="#587a75" />
        <rect x="108" y="114" width="16" height="36" rx="5" fill="#375751" />
        <rect x="258" y="114" width="16" height="36" rx="5" fill="#375751" />
        {/* Cushions */}
        <rect x="138" y="104" width="24" height="18" rx="4" fill="#f3f4f6" />
        <rect x="218" y="104" width="24" height="18" rx="4" fill="#e5d5c3" />
        {/* Floor lamp */}
        <line x1="286" y1="54" x2="286" y2="148" stroke="#374151" strokeWidth="2.5" />
        <polygon points="272,56 300,56 294,38 278,38" fill="#fef3c7" />
        <circle cx="286" cy="58" r="22" fill="#fde68a" opacity="0.28" />
        {/* Rug & coffee table */}
        <ellipse cx="190" cy="176" rx="88" ry="16" fill="#e5e7eb" opacity="0.8" />
        <rect x="148" y="156" width="84" height="10" rx="3" fill="#6b4f3a" />
      </svg>
    );
  }

  if (kind === 'bedroom') {
    return (
      <svg
        viewBox="0 0 320 200"
        className="h-full w-full object-cover"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="bedWall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e5ded5" />
            <stop offset="100%" stopColor="#cfc5b8" />
          </linearGradient>
        </defs>
        <rect width="320" height="142" fill="url(#bedWall)" />
        <rect y="142" width="320" height="58" fill="#9c856d" />
        {/* Framed artwork */}
        <rect
          x="122"
          y="24"
          width="76"
          height="48"
          rx="2"
          fill="#f8fafc"
          stroke="#78716c"
          strokeWidth="2.5"
        />
        <circle cx="152" cy="48" r="12" fill="#587a75" opacity="0.7" />
        <path d="M132 64 L158 46 L186 64 Z" fill="#1a4d43" opacity="0.45" />
        {/* Bed headboard & mattress */}
        <rect x="78" y="84" width="164" height="44" rx="6" fill="#6b5b4d" />
        <rect x="92" y="96" width="64" height="22" rx="6" fill="#ffffff" />
        <rect x="164" y="96" width="64" height="22" rx="6" fill="#ffffff" />
        <rect x="64" y="114" width="192" height="56" rx="8" fill="#f1f5f9" />
        <rect x="64" y="132" width="192" height="38" rx="6" fill="#587a75" />
        {/* Bedside lamps */}
        <rect x="30" y="122" width="26" height="34" rx="3" fill="#7c6350" />
        <rect x="37" y="102" width="12" height="16" rx="2" fill="#fef3c7" />
        <circle cx="43" cy="108" r="18" fill="#fde68a" opacity="0.3" />
        <rect x="264" y="122" width="26" height="34" rx="3" fill="#7c6350" />
        <rect x="271" y="102" width="12" height="16" rx="2" fill="#fef3c7" />
        <circle cx="277" cy="108" r="18" fill="#fde68a" opacity="0.3" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 320 200"
      className="h-full w-full object-cover"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#93c5fd" />
          <stop offset="100%" stopColor="#dbeafe" />
        </linearGradient>
        <linearGradient id="lawnGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4d7c59" />
          <stop offset="100%" stopColor="#2f573a" />
        </linearGradient>
      </defs>
      <rect width="320" height="118" fill="url(#skyGrad)" />
      <rect y="118" width="320" height="82" fill="url(#lawnGrad)" />
      {/* Sun glow */}
      <circle cx="268" cy="38" r="20" fill="#fef08a" opacity="0.85" />
      {/* Courtyard fence & modern house edge */}
      <rect x="0" y="88" width="160" height="34" fill="#9ca3af" />
      <rect x="160" y="64" width="160" height="58" fill="#e5e7eb" />
      <rect x="184" y="78" width="46" height="32" fill="#334155" />
      <rect x="246" y="78" width="46" height="32" fill="#334155" />
      {/* Stepping stones */}
      <ellipse cx="110" cy="144" rx="22" ry="6" fill="#d1d5db" />
      <ellipse cx="148" cy="162" rx="26" ry="7" fill="#d1d5db" />
      <ellipse cx="192" cy="182" rx="30" ry="8" fill="#d1d5db" />
      {/* Trees & bushes */}
      <circle cx="48" cy="84" r="32" fill="#1e5631" />
      <circle cx="76" cy="96" r="24" fill="#2d6a4f" />
      <circle cx="282" cy="120" r="28" fill="#1b4332" />
      <circle cx="256" cy="128" r="18" fill="#40916c" />
    </svg>
  );
}
