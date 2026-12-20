export function WelcomeIllustration() {
  return (
    <div className="relative aspect-[1.8] w-full overflow-hidden rounded-[1.75rem] bg-brand-50">
      <svg
        viewBox="0 0 900 500"
        preserveAspectRatio="xMidYMid meet"
        className="absolute inset-0 size-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="welcome-sky" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset=".58" stopColor="#eef5ff" />
            <stop offset="1" stopColor="#e9f8ed" />
          </linearGradient>
          <linearGradient id="welcome-road" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#8fb9fb" />
            <stop offset=".55" stopColor="#5cb526" />
            <stop offset="1" stopColor="#7ac82e" />
          </linearGradient>
          <filter id="welcome-shadow" x="-25%" y="-20%" width="150%" height="160%">
            <feDropShadow dx="0" dy="12" stdDeviation="10" floodColor="#0b2249" floodOpacity=".2" />
          </filter>
          <filter id="welcome-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="8" result="glow" />
            <feMerge>
              <feMergeNode in="glow" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <clipPath id="welcome-phone-one">
            <rect x="432" y="106" width="157" height="317" rx="19" />
          </clipPath>
          <clipPath id="welcome-phone-two">
            <rect x="647" y="128" width="141" height="285" rx="18" />
          </clipPath>
        </defs>

        <rect width="900" height="500" fill="url(#welcome-sky)" />
        <path d="M0 316 98 277l74 26 74-89 66 44 79-108 86 82 72-61 71 52 75-74 79 74 75-40v317H0z" fill="#dbe9ff" fillOpacity=".42" />
        <g fill="#cfe4dc">
          <path d="M0 398V309h38v89zm43 0V276h45v122zm51 0V330h37v68zm43 0V250h55v148zm62 0V292h48v106zm55 0V270h58v128zm67 0V314h45v84zm52 0V232h68v166zm76 0V286h49v112zm57 0V258h59v140zm67 0V301h45v97zm53 0V244h64v154zm72 0V292h53v106zm61 0V267h48v131z" />
        </g>
        <g fill="#ffffff" fillOpacity=".82">
          <path d="M10 329h7v10h-7zm18 0h7v10h-7zm-18 20h7v10h-7zm18 0h7v10h-7zm42-59h7v10h-7zm18 0h7v10h-7zm-18 20h7v10h-7zm18 0h7v10h-7zm105-39h8v11h-8zm19 0h8v11h-8zm-19 21h8v11h-8zm19 0h8v11h-8zm98 30h8v11h-8zm18 0h8v11h-8zm-18 21h8v11h-8zm18 0h8v11h-8zm158-79h8v11h-8zm20 0h8v11h-8zm-20 21h8v11h-8zm20 0h8v11h-8zm115 38h8v11h-8zm19 0h8v11h-8zm-19 21h8v11h-8zm19 0h8v11h-8z" />
        </g>

        <path d="M0 438C138 393 227 440 333 426s114-74 215-85 194 13 352-72" fill="none" stroke="#dbe9ff" strokeWidth="84" strokeLinecap="round" />
        <path d="M0 438C138 393 227 440 333 426s114-74 215-85 194 13 352-72" fill="none" stroke="url(#welcome-road)" strokeWidth="5" strokeLinecap="round" filter="url(#welcome-glow)" />
        <path d="M0 438C138 393 227 440 333 426s114-74 215-85 194 13 352-72" fill="none" stroke="#ffffff" strokeOpacity=".8" strokeWidth="2" strokeDasharray="12 16" strokeLinecap="round" />

        <g transform="translate(145 172)">
          <circle cx="0" cy="0" r="44" fill="#5cb526" fillOpacity=".1" />
          <path d="M0 38C-21 17-34 2-34-14a34 34 0 1 1 68 0C34 2 21 17 0 38Z" fill="#0b5fd3" />
          <circle cy="-14" r="11" fill="#ffffff" />
        </g>

        <g transform="translate(34 322)" filter="url(#welcome-shadow)">
          <ellipse cx="153" cy="109" rx="142" ry="15" fill="#0b2249" fillOpacity=".12" />
          <path d="M16 79 33 51q8-15 28-18l39-30q12-9 30-9h73q19 0 32 14l32 32q27 6 36 27l6 27-16 13H23z" fill="#ffffff" stroke="#bdd6ff" strokeWidth="4" />
          <path d="m110 3-37 31h88V-6h-12q-23 0-39 9zm64-9v40h82l-27-27q-8-13-25-13z" fill="#8fb9fb" stroke="#ffffff" strokeWidth="3" />
          <path d="M20 74h290" stroke="#5cb526" strokeWidth="7" strokeLinecap="round" />
          <rect x="22" y="63" width="25" height="13" rx="6" fill="#7ac82e" />
          <rect x="286" y="63" width="18" height="13" rx="6" fill="#0b5fd3" />
          <circle cx="86" cy="94" r="25" fill="#0b2249" stroke="#ffffff" strokeWidth="6" />
          <circle cx="86" cy="94" r="9" fill="#8fb9fb" />
          <circle cx="247" cy="94" r="25" fill="#0b2249" stroke="#ffffff" strokeWidth="6" />
          <circle cx="247" cy="94" r="9" fill="#8fb9fb" />
        </g>
        <g transform="translate(99 280)">
          <rect width="110" height="36" rx="18" fill="#ffffff" stroke="#dbe9ff" />
          <circle cx="20" cy="18" r="6" fill="#5cb526" />
          <text x="36" y="22" fill="#0c418f" fontSize="13" fontWeight="700">Shared route</text>
        </g>

        <g transform="rotate(-5 510 260)" filter="url(#welcome-shadow)">
          <rect x="420" y="88" width="181" height="354" rx="29" fill="#0b2249" />
          <rect x="426" y="94" width="169" height="342" rx="24" fill="#ffffff" />
          <rect x="481" y="101" width="58" height="12" rx="6" fill="#0b2249" />
          <g clipPath="url(#welcome-phone-one)">
            <rect x="432" y="106" width="157" height="317" fill="#ffffff" />
            <text x="446" y="135" fill="#0f3772" fontSize="10" fontWeight="700">LIFTCLUB</text>
            <text x="446" y="165" fill="#0b2249" fontSize="17" fontWeight="800">Find a lift</text>
            <text x="446" y="181" fill="#64748b" fontSize="9">Where are you heading?</text>
            <rect x="444" y="192" width="132" height="35" rx="10" fill="#eef5ff" stroke="#dbe9ff" />
            <circle cx="458" cy="209" r="5" fill="none" stroke="#0b5fd3" strokeWidth="2" />
            <text x="470" y="212" fill="#64748b" fontSize="9">Enter destination</text>
            <g>
              <rect x="444" y="238" width="39" height="42" rx="10" fill="#eef5ff" />
              <rect x="490" y="238" width="39" height="42" rx="10" fill="#eef5ff" />
              <rect x="537" y="238" width="39" height="42" rx="10" fill="#eef5ff" />
              <circle cx="463" cy="252" r="6" fill="#0b5fd3" />
              <circle cx="509" cy="252" r="6" fill="#5cb526" />
              <circle cx="556" cy="252" r="6" fill="#7ac82e" />
              <text x="463" y="271" textAnchor="middle" fill="#0f3772" fontSize="7" fontWeight="700">Work</text>
              <text x="509" y="271" textAnchor="middle" fill="#0f3772" fontSize="7" fontWeight="700">Study</text>
              <text x="556" y="271" textAnchor="middle" fill="#0f3772" fontSize="7" fontWeight="700">Other</text>
            </g>
            <text x="446" y="302" fill="#0b2249" fontSize="11" fontWeight="800">Nearby rides</text>
            <g>
              <rect x="444" y="310" width="132" height="45" rx="10" fill="#f3f8ff" />
              <circle cx="461" cy="332" r="10" fill="#dbe9ff" />
              <path d="M455 334h12l-2-6h-8z" fill="#0b5fd3" />
              <text x="478" y="329" fill="#0b2249" fontSize="8" fontWeight="700">To the city</text>
              <text x="478" y="341" fill="#64748b" fontSize="7">3 seats · 8:10 AM</text>
              <rect x="444" y="362" width="132" height="45" rx="10" fill="#f3f8ff" />
              <circle cx="461" cy="384" r="10" fill="#e9f8ed" />
              <path d="M455 386h12l-2-6h-8z" fill="#3a9a26" />
              <text x="478" y="381" fill="#0b2249" fontSize="8" fontWeight="700">To campus</text>
              <text x="478" y="393" fill="#64748b" fontSize="7">2 seats · 8:25 AM</text>
            </g>
          </g>
        </g>

        <g transform="rotate(5 717 267)" filter="url(#welcome-shadow)">
          <rect x="636" y="112" width="163" height="320" rx="27" fill="#0b2249" />
          <rect x="642" y="118" width="151" height="308" rx="22" fill="#ffffff" />
          <rect x="687" y="124" width="60" height="11" rx="6" fill="#0b2249" />
          <g clipPath="url(#welcome-phone-two)">
            <rect x="647" y="128" width="141" height="285" fill="#f7fbff" />
            <path d="M647 169h141M647 216h141M647 263h141M647 310h141M682 128v285M729 128v285M765 128v285" stroke="#dbe9ff" strokeWidth="2" />
            <path d="m658 165 27 42 39 5 31 44 17 6" fill="none" stroke="#5cb526" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="685" cy="207" r="6" fill="#0b5fd3" stroke="#ffffff" strokeWidth="3" />
            <path d="M755 232C746 222 741 216 741 209a14 14 0 1 1 28 0c0 7-5 13-14 23Z" fill="#5cb526" />
            <circle cx="755" cy="208" r="4" fill="#ffffff" />
            <rect x="654" y="287" width="127" height="112" rx="13" fill="#ffffff" stroke="#dbe9ff" />
            <text x="666" y="308" fill="#0b2249" fontSize="10" fontWeight="800">Your trip</text>
            <circle cx="674" cy="331" r="10" fill="#dbe9ff" />
            <path d="M669 333h10l-2-5h-6z" fill="#0b5fd3" />
            <text x="691" y="330" fill="#0b2249" fontSize="8" fontWeight="700">Driver confirmed</text>
            <text x="691" y="342" fill="#64748b" fontSize="7">Pickup details ready</text>
            <rect x="665" y="359" width="105" height="26" rx="9" fill="#0b5fd3" />
            <text x="718" y="376" textAnchor="middle" fill="#ffffff" fontSize="8" fontWeight="700">View ride</text>
          </g>
        </g>
      </svg>
    </div>
  );
}
