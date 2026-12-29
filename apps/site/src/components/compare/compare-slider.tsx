import { ChevronsLeftRight } from "lucide-react";
import { animate, motion, useInView, useMotionTemplate, useMotionValue, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import { ServersScreen } from "@/components/day/screens";
import DccWindow from "./dcc-window";
import Mess from "./mess";

function CompareSlider() {
  const ref = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const isSeen = useInView(ref, { once: true, amount: 0.6 });
  const prefersStill = useReducedMotion();
  const split = useMotionValue(50);
  const left = useMotionTemplate`${split}%`;
  const clipPath = useMotionTemplate`inset(0 calc(100% - ${split}%) 0 0)`;

  useEffect(() => {
    if (!isSeen || prefersStill) return;
    const sweep = animate(split, [50, 96, 96, 12], { duration: 3.4, times: [0, 0.25, 0.45, 1], ease: "easeInOut" });
    return () => sweep.stop();
  }, [isSeen, prefersStill, split]);

  useEffect(
    () =>
      split.on("change", (value) => {
        if (input.current) input.current.value = String(value);
      }),
    [split],
  );

  return (
    <div
      ref={ref}
      className="border-line has-focus-visible:outline-ink relative h-[34rem] overflow-hidden rounded-xl border has-focus-visible:outline-2 sm:h-[38rem]"
    >
      <motion.div aria-hidden="true" className="h-full" initial="shown">
        <DccWindow page="Dev Servers" className="h-full rounded-none border-0">
          <ServersScreen />
        </DccWindow>
      </motion.div>
      <motion.div aria-hidden="true" style={{ clipPath }} className="absolute inset-0 bg-[#33191e]">
        <Mess />
      </motion.div>
      <motion.div aria-hidden="true" style={{ left }} className="bg-ink absolute inset-y-0 w-0.5 -translate-x-1/2">
        <span className="bg-ink text-page absolute top-1/2 left-1/2 grid size-12 -translate-1/2 place-items-center rounded-full shadow-2xl">
          <ChevronsLeftRight className="size-6" />
        </span>
      </motion.div>
      <input
        ref={input}
        type="range"
        min={0}
        max={100}
        defaultValue={50}
        aria-label="Slide between a messy desktop and DCC"
        onPointerDown={() => split.stop()}
        onKeyDown={() => split.stop()}
        onChange={(event) => split.set(event.currentTarget.valueAsNumber)}
        className="absolute inset-y-0 -left-6 h-full w-[calc(100%+3rem)] cursor-ew-resize touch-pan-y appearance-none opacity-0 [&::-moz-range-thumb]:size-12 [&::-webkit-slider-thumb]:size-12 [&::-webkit-slider-thumb]:appearance-none"
      />
    </div>
  );
}

export default CompareSlider;
