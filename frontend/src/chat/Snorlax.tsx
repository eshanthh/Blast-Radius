/** Small original vector illustration; stays crisp while the companion moves. */
export function Snorlax({ thinking = false }: { thinking?: boolean }) {
  return <svg className={`snorlax-character${thinking ? ' is-thinking' : ''}`} viewBox="0 0 160 150" fill="none" aria-hidden="true">
    <ellipse cx="81" cy="139" rx="57" ry="8" fill="#193d4220" />
    <g stroke="#254750" strokeWidth="3" strokeLinejoin="round">
      <path d="M40 67C19 64 8 84 13 103C17 113 31 111 40 99M120 67C141 62 153 85 147 102C143 113 129 110 120 99" fill="#397781" />
      <path d="M36 57L35 17L55 34C70 27 90 27 106 34L125 17L125 59C139 82 141 112 126 128C108 145 52 145 34 127C20 112 24 82 36 57Z" fill="#397781" />
      <path d="M47 60C42 45 61 40 80 50C99 40 119 45 114 60C110 71 98 77 80 77C61 77 48 71 47 60Z" fill="#f6edcf" stroke="none" />
      <path d="M43 88C45 72 60 68 80 71C102 67 118 76 121 95C126 117 111 131 80 132C49 132 33 117 43 88Z" fill="#f6edcf" stroke="none" />
      <path d="M53 57L65 59M96 59L108 57M69 68Q80 73 91 68" strokeLinecap="round" />
      <path d="M66 67L68 75L72 70M88 70L92 75L94 67" fill="#fffdf5" strokeWidth="1.5" />
      <ellipse cx="38" cy="126" rx="23" ry="15" transform="rotate(-24 38 126)" fill="#f6edcf" />
      <ellipse cx="122" cy="126" rx="23" ry="15" transform="rotate(24 122 126)" fill="#f6edcf" />
      <ellipse cx="39" cy="127" rx="10" ry="7" transform="rotate(-24 39 127)" fill="#b49b73" stroke="none" />
      <ellipse cx="121" cy="127" rx="10" ry="7" transform="rotate(24 121 127)" fill="#b49b73" stroke="none" />
      <path d="M17 120L17 112L24 117M27 113L30 105L35 112M125 112L130 105L133 113M136 117L143 112L143 120" fill="#fffdf5" strokeWidth="1.5" />
    </g>
    <g className="snorlax-spark" fill="#397781"><path d="M134 31h12l-10 12h12v3h-16v-3l10-9h-8z"/><path d="M143 9h9l-7 9h8v2h-12v-2l7-7h-5z"/></g>
  </svg>
}
