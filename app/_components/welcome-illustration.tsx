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
          <clipPath id="front-screen">
            <rect x="423" y="82" width="154" height="337" rx="20" />
          </clipPath>
          <clipPath id="back-screen">
            <rect x="597" y="116" width="126" height="278" rx="17" />
          </clipPath>
        </defs>

        <rect width="760" height="500" fill="url(#welcome-sky)" />

        <g aria-hidden="true">
          <g fill="#dcebe5">
            <path d="M0 386V283h52v103zm61 0V241h59v145zm68 0V267h43v119zm53 0V218h62v168zm72 0V252h48v134zm58 0V288h54v98z" />
          </g>
          <g fill="#fff" fillOpacity=".72">
            <path d="M10 294h7v10h-7zm18 0h7v10h-7zm18 0h7v10h-7zm-36 20h7v10h-7zm18 0h7v10h-7zm18 0h7v10h-7zm-36 20h7v10h-7zm18 0h7v10h-7zm18 0h7v10h-7z" />
            <path d="M72 253h8v11h-8zm19 0h8v11h-8zm19 0h8v11h-8zm-38 21h8v11h-8zm19 0h8v11h-8zm19 0h8v11h-8zm-38 21h8v11h-8zm19 0h8v11h-8zm19 0h8v11h-8z" />
            <path d="M192 232h8v12h-8zm20 0h8v12h-8zm20 0h8v12h-8zm-40 22h8v12h-8zm20 0h8v12h-8zm20 0h8v12h-8zm-40 22h8v12h-8zm20 0h8v12h-8zm20 0h8v12h-8z" />
          </g>
        </g>

        <g aria-hidden="true">
          <path d="M-70 480C36 453 196 489 258 424S269 340 205 293" fill="none" stroke="#bce2d7" strokeWidth="118" strokeLinecap="round" />
          <path d="M-70 480C36 453 196 489 258 424S269 340 205 293" fill="none" stroke="#f8fcfa" strokeWidth="4" strokeDasharray="18 15" strokeLinecap="round" />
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
