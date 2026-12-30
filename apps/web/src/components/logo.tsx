import { useId } from "react";

type Props = {
  className?: string;
};

function Logo({ className }: Props) {
  const blue = useId();

  return (
    <svg viewBox="0 0 512 512" aria-hidden className={className}>
      <defs>
        <linearGradient id={blue} gradientUnits="userSpaceOnUse" x1="30" y1="90" x2="482" y2="422">
          <stop stopColor="#8ac9ff" />
          <stop offset="1" stopColor="#3d93f0" />
        </linearGradient>
      </defs>
      <path
        d="M160 110 36 256l124 146M352 110l124 146-124 146"
        fill="none"
        stroke={`url(#${blue})`}
        strokeWidth="44"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="256" cy="256" r="116" fill="currentColor" />
      <circle cx="284" cy="250" r="72" fill={`url(#${blue})`} />
      <circle cx="288" cy="250" r="38" fill="#0b1224" />
      <circle cx="308" cy="228" r="16" fill="#fff" />
    </svg>
  );
}

export default Logo;
