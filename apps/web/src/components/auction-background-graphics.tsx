export function AuctionBackgroundGraphics() {
  return (
    <div className="auction-room-graphics" aria-hidden="true">
      <svg className="auction-room-art auction-room-art-left" viewBox="0 0 220 220">
        <g className="auction-room-hammer" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          <path d="m88 93 66 66" strokeWidth="12" />
          <path d="M126 166h56l12 12h-80" strokeWidth="5" />
          <path d="m51 45 24-24 60 60-24 24z" fill="rgba(217,130,91,.12)" strokeWidth="5" />
          <path d="m108 70 24-24" strokeWidth="5" />
        </g>
        <circle className="auction-room-impact-ring" cx="168" cy="164" r="8" fill="none" stroke="#d9825b" strokeWidth="3" />
        <circle className="auction-room-impact-ring auction-room-impact-ring-late" cx="168" cy="164" r="8" fill="none" stroke="#3a2f55" strokeWidth="2" />
        <circle cx="48" cy="158" r="18" fill="none" stroke="currentColor" strokeWidth="3" />
        <circle cx="48" cy="158" r="5" fill="#d9825b" />
        <path d="M28 117h25m-13-13v25" fill="none" stroke="#3a2f55" strokeLinecap="round" strokeWidth="3" />
      </svg>
      <svg className="auction-room-art auction-room-art-right" viewBox="0 0 220 220">
        <path className="auction-room-chart-line" d="m24 168 48-38 34 15 43-59 46-31" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="5" />
        <path d="M22 184h180" fill="none" stroke="currentColor" strokeDasharray="4 9" strokeWidth="2" />
        <circle className="auction-room-chart-point" cx="72" cy="130" r="7" fill="#f3f1ec" stroke="currentColor" strokeWidth="4" />
        <circle className="auction-room-chart-point auction-room-chart-point-two" cx="106" cy="145" r="7" fill="#f3f1ec" stroke="currentColor" strokeWidth="4" />
        <circle className="auction-room-chart-point auction-room-chart-point-three" cx="149" cy="86" r="7" fill="#f3f1ec" stroke="currentColor" strokeWidth="4" />
        <g className="auction-room-coin">
          <circle cx="170" cy="164" r="27" fill="rgba(217,130,91,.16)" stroke="#d9825b" strokeWidth="4" />
          <path d="M170 148v32m-10-24c2-7 18-7 20 0s-18 7-20 14 18 7 20 0" fill="none" stroke="#1b2340" strokeLinecap="round" strokeWidth="3" />
        </g>
        <circle className="auction-room-floating-coin" cx="47" cy="67" r="12" fill="rgba(58,47,85,.12)" stroke="#3a2f55" strokeWidth="3" />
        <path className="auction-room-sparkle" d="M174 25v18m-9-9h18" fill="none" stroke="#d9825b" strokeLinecap="round" strokeWidth="3" />
      </svg>
      <svg className="auction-room-art auction-room-art-tag" viewBox="0 0 140 140">
        <path d="M24 28h55l37 37-52 52-40-40z" fill="rgba(58,47,85,.1)" stroke="currentColor" strokeLinejoin="round" strokeWidth="4" />
        <circle cx="49" cy="54" r="8" fill="none" stroke="#d9825b" strokeWidth="4" />
        <path d="m60 83 21-21m-10 33 21-21" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="4" />
      </svg>
      <svg className="auction-room-art auction-room-art-star" viewBox="0 0 140 140">
        <path d="m70 13 14 37 39 2-30 24 10 38-33-22-33 22 10-38-30-24 39-2z" fill="rgba(217,130,91,.18)" stroke="currentColor" strokeLinejoin="round" strokeWidth="4" />
        <circle cx="70" cy="72" r="8" fill="#d9825b" />
      </svg>
      <svg className="auction-room-art auction-room-art-coins" viewBox="0 0 140 140">
        <ellipse cx="70" cy="105" rx="39" ry="13" fill="rgba(27,35,64,.1)" stroke="currentColor" strokeWidth="4" />
        <path d="M31 88v17c0 7 17 13 39 13s39-6 39-13V88" fill="rgba(27,35,64,.08)" stroke="currentColor" strokeWidth="4" />
        <ellipse cx="70" cy="88" rx="39" ry="13" fill="rgba(217,130,91,.17)" stroke="#d9825b" strokeWidth="4" />
        <path d="M43 69v14c0 7 12 13 27 13s27-6 27-13V69" fill="rgba(58,47,85,.1)" stroke="#3a2f55" strokeWidth="4" />
        <ellipse cx="70" cy="69" rx="27" ry="10" fill="#f3f1ec" stroke="#3a2f55" strokeWidth="4" />
      </svg>
      <svg className="auction-room-art auction-room-art-clock" viewBox="0 0 140 140">
        <circle cx="70" cy="76" r="43" fill="rgba(27,35,64,.08)" stroke="currentColor" strokeWidth="4" />
        <path d="M57 20h26m-13 0v12m31 8 8-8" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="5" />
        <path className="auction-room-clock-hand" d="M70 50v27l19 11" fill="none" stroke="#d9825b" strokeLinecap="round" strokeLinejoin="round" strokeWidth="5" />
        <circle cx="70" cy="76" r="4" fill="#d9825b" />
      </svg>
      <svg className="auction-room-art auction-room-art-bid-arrow" viewBox="0 0 140 140">
        <path className="auction-room-arrow-line" d="m18 112 32-26 20 12 42-53" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="6" />
        <path d="m91 45 22 0-1 22" fill="none" stroke="#d9825b" strokeLinecap="round" strokeLinejoin="round" strokeWidth="6" />
        <circle cx="50" cy="86" r="6" fill="#f3f1ec" stroke="currentColor" strokeWidth="4" />
        <circle cx="70" cy="98" r="6" fill="#f3f1ec" stroke="currentColor" strokeWidth="4" />
      </svg>
      <svg className="auction-room-art auction-room-art-medal" viewBox="0 0 140 140">
        <path d="m47 23 23 17 23-17-8 39H55z" fill="rgba(217,130,91,.17)" stroke="#d9825b" strokeLinejoin="round" strokeWidth="4" />
        <circle cx="70" cy="82" r="31" fill="rgba(58,47,85,.1)" stroke="currentColor" strokeWidth="4" />
        <path d="m70 61 7 13 15 2-11 10 3 15-14-7-14 7 3-15-11-10 15-2z" fill="#d9825b" stroke="currentColor" strokeLinejoin="round" strokeWidth="2" />
      </svg>
      <svg className="auction-room-art auction-room-art-paddle" viewBox="0 0 140 140">
        <g className="auction-room-paddle">
          <path d="M70 91v35" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="8" />
          <path d="M38 26h64a10 10 0 0 1 10 10v43a10 10 0 0 1-10 10H38a10 10 0 0 1-10-10V36a10 10 0 0 1 10-10Z" fill="rgba(27,35,64,.1)" stroke="currentColor" strokeWidth="4" />
          <text x="70" y="65" fill="#d9825b" fontFamily="Arial, sans-serif" fontSize="22" fontWeight="800" textAnchor="middle">01</text>
        </g>
      </svg>
      <svg className="auction-room-art auction-room-art-bell" viewBox="0 0 140 140">
        <g className="auction-room-bell">
          <path d="M37 94h66l-10-14V58a23 23 0 0 0-46 0v22z" fill="rgba(217,130,91,.15)" stroke="currentColor" strokeLinejoin="round" strokeWidth="4" />
          <path d="M61 104a9 9 0 0 0 18 0" fill="none" stroke="#d9825b" strokeLinecap="round" strokeWidth="5" />
          <path d="M24 50 14 43m102 7 10-7M70 23V12" fill="none" stroke="#d9825b" strokeLinecap="round" strokeWidth="4" />
        </g>
      </svg>
      <svg className="auction-room-art auction-room-art-bars" viewBox="0 0 140 140">
        <path d="M22 112h100" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="4" />
        <rect className="auction-room-bar auction-room-bar-one" x="34" y="77" width="17" height="35" rx="4" fill="rgba(58,47,85,.3)" />
        <rect className="auction-room-bar auction-room-bar-two" x="62" y="53" width="17" height="59" rx="4" fill="rgba(217,130,91,.7)" />
        <rect className="auction-room-bar auction-room-bar-three" x="90" y="31" width="17" height="81" rx="4" fill="rgba(27,35,64,.65)" />
        <path d="m31 65 34-28 25 6 25-24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" />
      </svg>
    </div>
  );
}
