import { motion, MotionConfig } from "motion/react";

// Eight seconds are two rounds of the beams: in from the left, then out to the right.
const LOOP = { duration: 8, repeat: Infinity, ease: "easeInOut" } as const;
const LOOK = { ...LOOP, times: [0, 0.13, 0.19, 0.44, 0.5, 0.63, 0.69, 0.94, 1] };
const BLINK = { ...LOOP, times: [0, 0.31, 0.325, 0.34, 1] };

function LookingEye({ className }: { className?: string }) {
  return (
    <MotionConfig reducedMotion="user">
      <svg viewBox="0 0 512 512" aria-hidden className={className}>
        <defs>
          <linearGradient id="eye-blue" gradientUnits="userSpaceOnUse" x1="30" y1="90" x2="482" y2="422">
            <stop stopColor="#8ac9ff" />
            <stop offset="1" stopColor="#3d93f0" />
          </linearGradient>
        </defs>
        <path
          d="M160 110 36 256l124 146M352 110l124 146-124 146"
          fill="none"
          stroke="url(#eye-blue)"
          strokeWidth="44"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <motion.g animate={{ scaleY: [1, 1, 0.08, 1, 1] }} transition={BLINK}>
          <circle cx="256" cy="256" r="116" fill="#fff" />
          <motion.g
            animate={{ x: [-34, -34, 34, 34, -34, -34, 34, 34, -34], y: [-14, -14, -14, -14, 14, 14, 14, 14, -14] }}
            transition={LOOK}
          >
            <circle cx="256" cy="256" r="72" fill="url(#eye-blue)" />
            <circle cx="256" cy="256" r="38" fill="#0b1224" />
            <circle cx="276" cy="234" r="16" fill="#fff" />
          </motion.g>
        </motion.g>
      </svg>
    </MotionConfig>
  );
}

export default LookingEye;
