import { cn } from "cn";
import { motion, useTransform, type MotionValue } from "motion/react";
import type { ReactNode, RefObject } from "react";

type TMessyWindow = {
  title: string;
  lines: ReactNode;
  left: number;
  top: number;
  tilt: number;
  place?: string;
  isNote?: boolean;
};

const bad = "text-bad";

const WINDOWS: TMessyWindow[] = [
  {
    title: "logs",
    left: 41,
    top: 27,
    tilt: -4,
    place: "max-lg:hidden",
    lines: (
      <>
        {"GET  /bookings      200  12ms\nPOST /bookings      201  31ms\nGET  /bookings/482  "}
        <span className={bad}>404</span>
        {"  3ms\nGET  /rooms         200  8ms"}
      </>
    ),
  },
  {
    title: "storefront",
    left: 4,
    top: 6,
    tilt: -6,
    lines: "$ pnpm dev\n\n  VITE ready in 312 ms\n  http://localhost:5173/",
  },
  {
    title: "bookings-api",
    left: 70,
    top: 5,
    tilt: 5,
    place: "max-sm:hidden",
    lines: (
      <>
        {"$ npm run start:dev\n\n"}
        <span className={bad}>Error: listen EADDRINUSE</span>
        {"\naddress already in use :::3000"}
      </>
    ),
  },
  {
    title: "storefront (2)",
    left: 27,
    top: 3,
    tilt: 3,
    lines: (
      <>
        {"$ git status\nOn branch feat/cart-drawer\nYour branch is ahead by "}
        <span className={bad}>7 commits</span>
      </>
    ),
  },
  {
    title: "recipe-box",
    left: 49,
    top: 10,
    tilt: -3,
    place: "max-lg:hidden",
    lines: "$ pnpm dev\n  http://localhost:3001/",
  },
  {
    title: "AI tool",
    left: 11,
    top: 31,
    tilt: 5,
    lines: (
      <>
        {"May I edit src/cart.ts?\n\n  1. Yes\n  2. No\n\n"}
        <span className="text-wait">waiting for 23 minutes</span>
      </>
    ),
  },
  {
    title: "AI tool (2)",
    left: 77,
    top: 47,
    tilt: -5,
    place: "max-sm:hidden",
    lines: "Done. 14 files changed.\n\nfinished an hour ago",
  },
  {
    title: "notes.txt",
    left: 61,
    top: 32,
    tilt: 7,
    isNote: true,
    place: "max-sm:hidden",
    lines: "- push the cart branch!!\n- which port was the api?\n- work email, not personal",
  },
];

type WindowProps = {
  window: TMessyWindow;
  index: number;
  progress: MotionValue<number>;
  desk: RefObject<HTMLDivElement | null>;
};

function MessyWindow({ window, index, progress, desk }: WindowProps) {
  const { title, lines, left, top, tilt, place, isNote } = window;
  const pull = [0.04 + index * 0.012, 0.36 + index * 0.012];
  const x = useTransform(progress, pull, ["0vw", `${40 - left}vw`]);
  const y = useTransform(progress, pull, ["0vh", `${38 - top}vh`]);
  const scale = useTransform(progress, pull, [1, 0.2]);
  const opacity = useTransform(progress, [pull[1]! - 0.08, pull[1]!], [1, 0]);

  return (
    <motion.div className={cn("absolute", place)} style={{ left: `${left}%`, top: `${top}%`, x, y, scale, opacity }}>
      <motion.div
        drag
        dragConstraints={desk}
        dragElastic={0.1}
        dragMomentum={false}
        initial={{ opacity: 0, scale: 0.85, rotate: 0 }}
        animate={{ opacity: 1, scale: 1, rotate: tilt }}
        transition={{ delay: 0.15 + index * 0.13, type: "spring", stiffness: 260, damping: 20 }}
        whileDrag={{ scale: 1.04, rotate: 0, zIndex: 1 }}
        className={cn(
          "border-line bg-panel cursor-grab touch-pan-y! overflow-hidden rounded-lg border text-[0.7rem] shadow-2xl select-none active:cursor-grabbing sm:text-xs xl:text-sm",
          isNote && "text-page border-transparent bg-[#e6ecf8]",
        )}
      >
        <p className={cn("bg-raised px-3 py-1.5 font-medium", isNote && "bg-[#cdd8ec]")}>{title}</p>
        <pre className="px-4 py-3 font-mono leading-relaxed">{lines}</pre>
      </motion.div>
    </motion.div>
  );
}

type Props = { progress: MotionValue<number>; desk: RefObject<HTMLDivElement | null> };

function MessyWindows({ progress, desk }: Props) {
  return (
    <div aria-hidden="true" className="absolute inset-0">
      {WINDOWS.map((window, index) => (
        <MessyWindow key={window.title} window={window} index={index} progress={progress} desk={desk} />
      ))}
    </div>
  );
}

export default MessyWindows;
