export function WelcomeIllustration() {
  return (
    <div className="relative aspect-[1.52] w-full overflow-hidden rounded-[1.75rem] bg-[#edf6f2]">
      <svg
        viewBox="0 0 760 500"
        preserveAspectRatio="xMidYMid meet"
        className="absolute inset-0 size-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="welcome-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#e9f4ef" />
          </linearGradient>
          <filter id="phone-shadow" x="-30%" y="-20%" width="160%" height="150%">
            <feDropShadow dx="0" dy="12" stdDeviation="10" floodColor="#183a35" floodOpacity=".23" />
          </filter>
          <pattern id="welcome-map-grid" width="88" height="72" patternUnits="userSpaceOnUse" patternTransform="rotate(-8)">
            <rect width="88" height="72" fill="#eef1ed" />
            <rect x="7" y="7" width="58" height="43" rx="3" fill="#ffffff" fillOpacity=".72" />
            <path d="M0 58h88M67 0v72" fill="none" stroke="#dfe6e1" strokeWidth="8" />
          </pattern>
          <clipPath id="front-screen">
            <rect x="423" y="82" width="154" height="337" rx="20" />
          </clipPath>
          <clipPath id="back-screen">
            <rect x="597" y="116" width="126" height="278" rx="17" />
          </clipPath>
        </defs>

        <rect width="760" height="500" fill="url(#welcome-sky)" />
        <rect width="760" height="500" fill="url(#welcome-map-grid)" opacity=".9" />

        {/* Google-style map background */}
        <g aria-hidden="true">
          <path d="M-30 425C112 390 202 404 324 350S574 220 790 188" fill="none" stroke="#c9d4d0" strokeWidth="44" />
          <path d="M-30 425C112 390 202 404 324 350S574 220 790 188" fill="none" stroke="#ffffff" strokeWidth="34" />
          <path d="M-30 425C112 390 202 404 324 350S574 220 790 188" fill="none" stroke="#dfe7e3" strokeWidth="2" />
          <path d="M92-20C126 95 160 170 250 238S430 340 476 520" fill="none" stroke="#d0d8d4" strokeWidth="28" />
          <path d="M92-20C126 95 160 170 250 238S430 340 476 520" fill="none" stroke="#ffffff" strokeWidth="20" />
          <path d="M92-20C126 95 160 170 250 238S430 340 476 520" fill="none" stroke="#e2e8e5" strokeWidth="2" />

          <path d="M-20 116H180q18 0 18 18v46q0 18 18 18h116" fill="none" stroke="#f7faf8" strokeWidth="13" />
          <path d="M-20 116H180q18 0 18 18v46q0 18 18 18h116" fill="none" stroke="#dce4e0" strokeWidth="2" />
          <path d="M355-20v78q0 18 18 18h90q18 0 18 18v84" fill="none" stroke="#f7faf8" strokeWidth="13" />
          <path d="M355-20v78q0 18 18 18h90q18 0 18 18v84" fill="none" stroke="#dce4e0" strokeWidth="2" />

          <g fill="#cfe5cf" fillOpacity=".95">
            <rect x="18" y="36" width="92" height="50" rx="16" />
            <rect x="208" y="52" width="70" height="54" rx="14" />
            <rect x="610" y="42" width="112" height="82" rx="20" />
            <rect x="665" y="310" width="74" height="112" rx="18" />
            <rect x="40" y="322" width="120" height="62" rx="18" />
          </g>

          <path d="M118 396C172 376 232 338 278 304S370 238 414 186" fill="none" stroke="#ffffff" strokeWidth="10" strokeLinecap="round" />
          <path d="M118 396C172 376 232 338 278 304S370 238 414 186" fill="none" stroke="#0878d1" strokeWidth="5" strokeLinecap="round" />
          <circle cx="118" cy="396" r="9" fill="#08785e" stroke="#fff" strokeWidth="4" />
          <circle cx="414" cy="186" r="11" fill="#08785e" stroke="#fff" strokeWidth="4" />

          <g fill="#68766f" fontFamily="Arial, sans-serif" fontSize="10" fontWeight="600">
            <text x="210" y="82">Sandton</text>
            <text x="545" y="115">Rosebank</text>
            <text x="294" y="270">Braamfontein</text>
            <text x="620" y="375">Johannesburg</text>
          </g>
        </g>

        {/* Empty freeway in the foreground, with no vehicles */}
        <g aria-hidden="true">
          <path d="M-90 520C82 486 176 452 312 390S586 278 850 164" fill="none" stroke="#9aa19d" strokeWidth="112" strokeLinecap="round" />
          <path d="M-90 520C82 486 176 452 312 390S586 278 850 164" fill="none" stroke="#3f4743" strokeWidth="104" strokeLinecap="round" />
          <path d="M-90 520C82 486 176 452 312 390S586 278 850 164" fill="none" stroke="#edf1ed" strokeWidth="5" strokeLinecap="round" />
          <path d="M-90 520C82 486 176 452 312 390S586 278 850 164" fill="none" stroke="#cfd6d1" strokeWidth="3" strokeDasharray="34 28" strokeLinecap="round" />
          <path d="M-90 520C82 486 176 452 312 390S586 278 850 164" fill="none" stroke="#aeb5b1" strokeWidth="2" strokeDasharray="3 22" strokeLinecap="round" />

          <path d="M-90 470C82 438 176 404 312 342S586 230 850 116" fill="none" stroke="#e8ece8" strokeWidth="3" />
          <path d="M-90 570C82 536 176 502 312 440S586 328 850 214" fill="none" stroke="#e8ece8" strokeWidth="3" />
          <g stroke="#eef2ef" strokeWidth="5" strokeLinecap="round">
            <path d="M8 506l18-8M78 488l18-7M148 470l18-8M218 449l18-9M288 424l18-10M358 398l18-11M428 370l18-12M498 342l18-12M568 314l18-12M638 286l18-12M708 258l18-12" />
          </g>
        </g>

        <g aria-hidden="true" transform="translate(180 315)">
          <circle cx="0" cy="78" r="32" fill="#08785e" fillOpacity=".12" />
          <path d="M0 70C-32 70-56 46-56 18a56 56 0 1 1 112 0C56 46 32 70 0 70Z" fill="#08785e" />
          <circle cx="0" cy="18" r="18" fill="#ffffff" />
        </g>

        <g transform="translate(0 0)">
        <g filter="url(#phone-shadow)" transform="rotate(5 660 255)">
          <rect x="586" y="102" width="148" height="307" rx="27" fill="#18252b" />
          <rect x="591" y="108" width="138" height="295" rx="23" fill="#fff" />
          <rect x="638" y="113" width="51" height="12" rx="6" fill="#111a20" />
          <g clipPath="url(#back-screen)">
            <rect x="597" y="116" width="126" height="278" fill="#f5f8f8" />
            <path d="M597 169h126M597 227h126M597 285h126M633 116v278M681 116v278" stroke="#d4dddd" strokeWidth="2" />
            <path d="m612 149 13 54 41 16 21 41 20 9" fill="none" stroke="#21a281" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="666" cy="219" r="6" fill="#08785e" stroke="#fff" strokeWidth="3" />
            <circle cx="707" cy="269" r="7" fill="#08785e" stroke="#fff" strokeWidth="3" />
            <rect x="603" y="300" width="114" height="75" rx="12" fill="#fff" />
            <text x="612" y="319" fill="#15242a" fontSize="9" fontWeight="700">Your lift is on the way</text>
            <circle cx="621" cy="344" r="11" fill="#dcefe9" />
            <path d="M616 346h10l-2-5h-6z" fill="#08785e" />
            <text x="639" y="343" fill="#223339" fontSize="8" fontWeight="700">Your driver</text>
            <text x="639" y="354" fill="#6c7d80" fontSize="7">Car details are ready</text>
            <rect x="612" y="366" width="96" height="20" rx="7" fill="#08785e" />
            <text x="660" y="379" textAnchor="middle" fill="#fff" fontSize="7" fontWeight="700">Contact driver</text>
          </g>
        </g>

        <g filter="url(#phone-shadow)" transform="rotate(-4 500 253)">
          <rect x="414" y="65" width="173" height="375" rx="31" fill="#172329" />
          <rect x="420" y="72" width="161" height="361" rx="26" fill="#fff" />
          <rect x="471" y="78" width="58" height="13" rx="7" fill="#111a20" />
          <g clipPath="url(#front-screen)">
            <rect x="423" y="82" width="154" height="337" fill="#fff" />
            <text x="434" y="104" fill="#172329" fontSize="8" fontWeight="700">9:41</text>
            <path d="M434 120h9m-9 4h9m-9 4h6" stroke="#24343a" strokeWidth="2" strokeLinecap="round" />
            <text x="434" y="154" fill="#172329" fontSize="16" fontWeight="800">Where would</text>
            <text x="434" y="172" fill="#172329" fontSize="16" fontWeight="800">you like to go?</text>
            <rect x="432" y="183" width="137" height="32" rx="9" fill="#f1f5f5" />
            <circle cx="446" cy="199" r="4" fill="none" stroke="#68797b" strokeWidth="1.5" />
            <text x="456" y="202" fill="#748184" fontSize="8">Enter destination</text>

            <g fill="#f2f6f5">
              <rect x="432" y="224" width="31" height="43" rx="8" />
              <rect x="467" y="224" width="31" height="43" rx="8" />
              <rect x="502" y="224" width="31" height="43" rx="8" />
              <rect x="537" y="224" width="31" height="43" rx="8" />
            </g>
            <g fill="#08785e">
              <circle cx="447" cy="239" r="5" />
              <circle cx="482" cy="239" r="5" />
              <circle cx="517" cy="239" r="5" />
              <circle cx="552" cy="239" r="5" />
            </g>
            <g fill="#36464a" fontSize="7" fontWeight="600" textAnchor="middle">
              <text x="447" y="257">Home</text>
              <text x="482" y="257">Work</text>
              <text x="517" y="257">School</text>
              <text x="552" y="257">Saved</text>
            </g>

            <rect x="432" y="275" width="137" height="67" rx="11" fill="#08785e" />
            <text x="443" y="295" fill="#fff" fontSize="10" fontWeight="700">Share the ride.</text>
            <text x="443" y="308" fill="#fff" fontSize="10" fontWeight="700">Save together.</text>
            <circle cx="545" cy="307" r="19" fill="#d5efe7" />
            <circle cx="539" cy="302" r="5" fill="#08785e" />
            <circle cx="551" cy="302" r="5" fill="#08785e" />
            <path d="M531 316c1-7 14-7 15 0m-1 0c1-7 14-7 15 0" fill="#08785e" />

            <text x="433" y="361" fill="#172329" fontSize="9" fontWeight="800">Lift options</text>
            <text x="550" y="361" fill="#08785e" fontSize="7" fontWeight="700">See all</text>
            <g>
              <rect x="432" y="368" width="42" height="42" rx="8" fill="#f2f6f5" />
              <rect x="480" y="368" width="42" height="42" rx="8" fill="#f2f6f5" />
              <rect x="528" y="368" width="42" height="42" rx="8" fill="#f2f6f5" />
              <circle cx="453" cy="382" r="7" fill="#08785e" />
              <circle cx="501" cy="382" r="7" fill="#1b8c71" />
              <circle cx="549" cy="382" r="7" fill="#e1a939" />
              <text x="453" y="402" textAnchor="middle" fill="#26383a" fontSize="7" fontWeight="700">Work</text>
              <text x="501" y="402" textAnchor="middle" fill="#26383a" fontSize="7" fontWeight="700">School</text>
              <text x="549" y="402" textAnchor="middle" fill="#26383a" fontSize="7" fontWeight="700">Trips</text>
            </g>
            <path d="M432 414h137" stroke="#e5ebea" />
            <circle cx="447" cy="426" r="4" fill="#08785e" />
            <circle cx="480" cy="426" r="4" fill="#bdc9c8" />
            <circle cx="515" cy="426" r="4" fill="#bdc9c8" />
            <circle cx="550" cy="426" r="4" fill="#bdc9c8" />
          </g>
        </g>
        </g>
      </svg>
    </div>
  );
}
