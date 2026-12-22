import React from "react";
const route =
  "M485 213 C570 156 722 225 753 133 C779 53 669 61 705 123 C752 206 914 33 1120 66";
function Palm({ x, y, size, flip = 1 }) {
  return (
    <g
      transform={
        "translate(" + x + " " + y + ") scale(" + size * flip + " " + size + ")"
      }
      fill="#042c3e"
    >
      <path d="M-11 3Q-8-93-60-183Q-2-119 9 3Z" />
      <g transform="translate(-60 -180)">
        {[-74, -36, 4, 43, 82, 125, 171].map((a, i) => (
          <path
            key={a}
            transform={"rotate(" + a + ") scale(" + (1 - i * 0.036) + ")"}
            d="M0 0Q52-42 103 17L74 4 77 10 52 0 57 7 39-1 41 5Q18-3 0 0Z"
          />
        ))}
      </g>
    </g>
  );
}
export default function Coast({ night }) {
  const sky = night
    ? ["#0b1644", "#5841a3", "#fa99a9"]
    : ["#188aaf", "#ffb079", "#ffe3a6"];
  return (
    <svg
      className="sky ocean"
      viewBox="0 0 1240 410"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sunset" x2="0" y2="1">
          {sky.map((color, i) => (
            <stop key={i} offset={[0, 0.7, 1][i]} stopColor={color} />
          ))}
        </linearGradient>
        <linearGradient id="tide" x2="0" y2="1">
          <stop stopColor={night ? "#8762b4" : "#6bded2"} />
          <stop offset="1" stopColor={night ? "#0a2352" : "#027493"} />
        </linearGradient>
        <linearGradient id="veil">
          <stop stopColor="#052337" />
          <stop offset=".26" stopColor="#05314b" stopOpacity=".97" />
          <stop offset=".65" stopColor="#063047" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="aurora" x2="0" y2="1">
          <stop stopColor="#6affdf" stopOpacity="0" />
          <stop offset="1" stopColor="#6affdf" stopOpacity=".6" />
        </linearGradient>
        <mask id="moonCut">
          <rect width="1240" height="410" fill="white" />
          {night && <circle cx="974" cy="129" r="63" fill="black" />}
        </mask>
      </defs>
      <path fill="url(#sunset)" d="M0 0H1240V245H0Z" />
      {night ? (
        <>
          <path
            className="aurora"
            fill="url(#aurora)"
            d="M330 0H1240V50C970 146 913 6 740 105S475 183 330 150Z"
          />
          {Array.from({ length: 105 }, (_, i) => (
            <circle
              className="glint"
              style={{ animationDelay: -i * 0.33 + "s" }}
              key={i}
              cx={440 + ((i * 197) % 800)}
              cy={(i * 31) % 175}
              r={i % 4 === 0 ? 1.6 : 0.8}
              fill="white"
            />
          ))}
        </>
      ) : (
        <g fill="#ffedd3" opacity=".65" className="wisps">
          <path d="M570 69q30-9 64-4l52 5ZM950 115q60-12 74-5l81 6ZM787 177l55-6 51 6Z" />
        </g>
      )}
      <circle cx="937" cy="161" r="112" fill="#fff0bb" opacity=".12" />
      <circle cx="937" cy="161" r="87" fill="#fff0bb" opacity=".2" />
      <circle
        cx="937"
        cy="161"
        r="69"
        fill={night ? "#f2f6ff" : "#fff6cf"}
        mask="url(#moonCut)"
      />
      <path
        fill={night ? "#544588" : "#cc8380"}
        d="M0 245V166L675 144 720 177 744 168 824 218 874 203 950 237 1066 178 1123 195 1240 112V245Z"
      />
      <path
        fill="#24627e"
        d="M0 244V80L593 131 691 197 763 214 845 245ZM970 245L1040 218 1066 216 1099 181 1115 175 1160 199 1240 163V245Z"
      />
      <path fill="url(#tide)" d="M0 242H1240V410H0Z" />
      <g fill={night ? "#eddafa" : "#ffe9b0"}>
        {Array.from({ length: 26 }, (_, i) => (
          <rect
            key={i}
            className="glint"
            style={{ animationDelay: -i * 0.27 + "s" }}
            x={901 + Math.sin(i * 11) * 26 + i * 0.8}
            y={244 + i * 4}
            width={95 - i * 3.1}
            height="2"
            rx="1"
          />
        ))}
      </g>
      <g className="ripples" stroke="#d8ffff" opacity=".62">
        {Array.from({ length: 38 }, (_, i) => (
          <path
            key={i}
            d={
              "M" +
              (625 + ((i * 127) % 571)) +
              " " +
              (248 + ((i * 17) % 151)) +
              "h" +
              ((i % 7) * 8 + 6)
            }
          />
        ))}
      </g>
      <path
        fill="#0a4359"
        d="M0 178L630 187 665 216 747 254 797 271 715 284 643 278 0 304ZM1240 178L1154 201 1123 251 1036 266 1240 279Z"
      />
      <g className="sail">
        <g className="bob">
          <path d="M812 319h81l-15 9h-54Z" fill="#092c44" />
          <path d="M854 240v75h-37Q845 278 854 240" fill="#fff7e3" />
          <path d="M858 256l28 59h-28Z" fill="#ff784d" />
          <path d="M810 333h70" stroke="#fffadb" opacity=".6" />
        </g>
      </g>
      <path
        d="M0 272Q640 274 828 410H0ZM966 410Q1095 361 1128 317T1240 283V410Z"
        fill="#042c3e"
      />
      <g className="palms">
        <Palm x={1230} y={351} size={1.24} />
        <Palm x={1157} y={358} size={0.68} flip={-1} />
        <Palm x={1128} y={355} size={0.55} />
      </g>
      <path
        d={route}
        fill="none"
        stroke="white"
        strokeWidth="1.8"
        opacity=".73"
        strokeDasharray="5 8"
        strokeLinecap="round"
        className="flightPath"
      />
      <g className="jet" style={{ offsetPath: 'path("' + route + '")' }}>
        <path
          fill="white"
          d="M22 0Q21-3 15-3L5-4 -9-20 -14-20 -6-4 -16-3 -22-9 -25-9 -22 0 -25 9 -22 9 -16 3 -6 4 -14 20 -9 20 5 4 15 3Q21 3 22 0"
        />
      </g>
      <rect width="1240" height="410" fill="url(#veil)" />
    </svg>
  );
}
