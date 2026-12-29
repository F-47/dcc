import { cn } from "cn";
import { motion, MotionConfig, useInView, type Variants } from "motion/react";
import { useRef, useState, type ReactNode } from "react";

const arrive: Variants = {
  hidden: { opacity: 0, y: 8, transition: { duration: 0 } },
  shown: (at: number) => ({ opacity: 1, y: 0, transition: { delay: at, duration: 0.35 } }),
};

const leave: Variants = {
  hidden: { opacity: 1, transition: { duration: 0 } },
  shown: (at: number) => ({ opacity: 0, transition: { delay: at, duration: 0.15 } }),
};

type SceneProps = { children: ReactNode; className?: string };

export function Scene({ children, className }: SceneProps) {
  const ref = useRef<HTMLDivElement>(null);
  const isSeen = useInView(ref, { once: true, amount: 0.5 });
  const [replays, setReplays] = useState(0);

  return (
    <MotionConfig reducedMotion="user">
      <div ref={ref} className="h-full" onPointerEnter={() => isSeen && setReplays((count) => count + 1)}>
        <motion.div key={replays} className={className} initial="hidden" animate={isSeen ? "shown" : "hidden"}>
          {children}
        </motion.div>
      </div>
    </MotionConfig>
  );
}

type ArriveProps = { at: number; children: ReactNode; className?: string };

export function Arrive({ at, children, className }: ArriveProps) {
  return (
    <motion.div variants={arrive} custom={at} className={className}>
      {children}
    </motion.div>
  );
}

const TONES = {
  idle: "bg-raised text-dim",
  good: "bg-good/15 text-good",
  wait: "bg-wait/15 text-wait",
  bad: "bg-bad/15 text-bad",
  done: "bg-done/15 text-done",
};

type TTone = keyof typeof TONES;

type StatusProps = { label: string; tone: TTone; className?: string };

export function Status({ label, tone, className }: StatusProps) {
  return (
    <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap", TONES[tone], className)}>
      {label}
    </span>
  );
}

type ChangingStatusProps = { at: number; from: StatusProps; to: StatusProps };

export function ChangingStatus({ at, from, to }: ChangingStatusProps) {
  return (
    <span className="grid justify-items-end *:col-start-1 *:row-start-1">
      <motion.span variants={leave} custom={at}>
        <Status {...from} />
      </motion.span>
      <Arrive at={at + 0.1}>
        <Status {...to} />
      </Arrive>
    </span>
  );
}
