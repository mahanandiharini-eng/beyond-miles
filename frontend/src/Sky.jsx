import React from "react";
export default function Sky() {
  return (
    <svg
      className="sky"
      aria-hidden="true"
      viewBox="0 0 1240 390"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id="horizon" x2="0" y2="1">
          <stop stopColor="#5dbbcd" />
          <stop offset=".47" stopColor="#ffe2ae" />
          <stop offset=".72" stopColor="#ff9766" />
        </linearGradient>
        <linearGradient id="water" x2="0" y2="1">
          <stop stopColor="#a1dfd6" />
          <stop offset="1" stopColor="#146885" />
        </linearGradient>
        <linearGradient id="shade">
          <stop stopColor="#052b40" />
          <stop offset=".28" stopColor="#062e44" stopOpacity=".95" />
          <stop offset=".6" stopColor="#00354e" stopOpacity="0" />
        </linearGradient>
        <g id="air">
          <path
            d="M-9 37C-13 22-38 9-38-16a38 38 0 0176 0C38 9 13 22 9 37Z"
            fill="#ff673c"
          />
          <path
            d="M-6 36C-8 18-25 6-25-17Q-25-52 0-54Q-9-48-9-18L-2 36M6 36C8 18 25 6 25-17Q25-52 0-54Q9-48 9-18L2 36"
            fill="#fff1c9"
          />
          <path d="M-8 36h16l-3 9h-10Z" fill="none" stroke="#633f30" />
          <path d="M-6 44h12l-1 8H-5Z" fill="#462b2c" />
        </g>
        <path
          id="fir"
          fill="#073344"
          d="M0 0L-6 22H-3L-10 38H-6L-14 58H14L6 38H10L3 22H6Z"
        />
      </defs>
      <rect width="1240" height="390" fill="url(#horizon)" />
      <circle cx="926" cy="162" r="117" fill="#ffedbf" opacity=".26" />
      <circle cx="926" cy="162" r="83" fill="#fff5c9" />
      <g className="wisps" fill="#fff" opacity=".58">
        <path d="M682 98q17-10 55-9t32 4l62 6Z" />
        <path d="M936 130q50-8 60-2l73 4Z" />
        <path d="M1000 62q40-12 70-4l59 4Z" />
      </g>
      <path
        fill="#b78985"
        d="M400 252L655 122 746 186 805 150 918 233 1021 173 1064 184 1220 99 1240 248Z"
      />
      <path
        fill="#46778a"
        d="M401 262L598 128 653 162 720 100 790 181 810 172 923 260 1044 192 1079 207 1190 116 1240 169V280Z"
      />
      <path
        fill="#ffebd4"
        d="M659 157L720 100 790 181 743 151 735 165 716 130 701 155 695 140Z M1110 182L1190 116 1240 169 1191 141 1170 165 1168 153Z"
      />
      <path
        fill="#236279"
        d="M300 64L580 135 624 201 715 184 896 265H300ZM1240 112L1110 209 1070 213 975 264H1240Z"
      />
      <path fill="url(#water)" d="M0 257H1240V390H0Z" />
      <path
        fill="#ffdb97"
        d="M851 257h145l-83 6 62 4-96 4 72 5-71 4 88 3-45 4 28 3-42 2 10-7-55-3 46-8-47-5Z"
      />
      <g stroke="#f1f6e6" opacity=".65" className="ripples">
        <path d="M752 290h110m-75 7h47m53 21h91m-189 32h76m-20 8h68m40-55h65m-52-22h71m-275 46h80" />
      </g>
      <path
        fill="#0d495e"
        d="M1240 165l-124 68-39 42-82 20h245ZM0 70l606 111 94 81 119 18-130 22 86 25L0 380Z"
      />
      <path
        fill="#073344"
        d="M0 219l652 91 176 80H0ZM1240 245l-83 36-31 41-182 68h296Z"
      />
      {Array.from({ length: 30 }, (_, i) => (
        <use
          key={i}
          href="#fir"
          transform={
            "translate(" +
            (1010 + 9 * i) +
            " " +
            (368 - i * 4) +
            ") scale(" +
            (0.45 + i * 0.042 + Math.sin(i * 7) * 0.27) +
            ") translate(0 -52)"
          }
        />
      ))}
      <g transform="translate(1066 91)">
        <use className="balloon" href="#air" />
      </g>
      <g transform="translate(837 129) scale(.46)">
        <use className="balloon slow" href="#air" />
      </g>
      <g transform="translate(755 58) scale(.24)">
        <use className="balloon" href="#air" />
      </g>
      <rect width="1240" height="390" fill="url(#shade)" />
    </svg>
  );
}
