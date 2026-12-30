import { cn } from "cn";
import { Fragment, useRef, type RefObject } from "react";
import { AnimatedBeam } from "@/components/magicui/animated-beam";
import LookingEye from "./looking-eye";

const TOOLS = ["Claude Code", "Codex", "OpenCode", "Antigravity"];
const GIVES = ["Skills", "MCP servers", "Usage", "Alerts"];
const CURVES = [40, 15, -15, -40];

type ChipsProps = { labels: string[]; refs: RefObject<HTMLLIElement | null>[]; className?: string };

function Chips({ labels, refs, className }: ChipsProps) {
  return (
    <ul className={cn("z-1 flex flex-col justify-between", className)}>
      {labels.map((label, index) => (
        <li
          key={label}
          ref={refs[index]}
          className="border-line bg-panel rounded-lg border px-3 py-2 text-sm font-medium sm:px-5 sm:py-3 sm:text-base"
        >
          {label}
        </li>
      ))}
    </ul>
  );
}

function useChipRefs() {
  return [
    useRef<HTMLLIElement>(null),
    useRef<HTMLLIElement>(null),
    useRef<HTMLLIElement>(null),
    useRef<HTMLLIElement>(null),
  ];
}

function AiBeams() {
  const container = useRef<HTMLDivElement>(null);
  const center = useRef<HTMLDivElement>(null);
  const toolRefs = useChipRefs();
  const giveRefs = useChipRefs();

  return (
    <div ref={container} className="relative mx-auto flex h-72 max-w-4xl items-stretch justify-between sm:h-80">
      <Chips labels={TOOLS} refs={toolRefs} className="items-start" />
      <div
        ref={center}
        className="bg-raised border-accent/40 z-1 grid size-18 place-items-center self-center rounded-2xl border sm:size-24"
      >
        <LookingEye className="size-12 sm:size-16" />
      </div>
      <Chips labels={GIVES} refs={giveRefs} className="items-end" />
      {CURVES.map((curvature, index) => (
        <Fragment key={curvature}>
          <AnimatedBeam
            containerRef={container}
            fromRef={toolRefs[index]!}
            toRef={center}
            curvature={curvature}
            duration={4}
            delay={index * 0.4}
            pathColor="#9dabc9"
            gradientStartColor="#6db8ff"
            gradientStopColor="#eef3ff"
          />
          <AnimatedBeam
            containerRef={container}
            fromRef={center}
            toRef={giveRefs[index]!}
            curvature={curvature}
            duration={4}
            delay={index * 0.4 + 0.8}
            pathColor="#9dabc9"
            gradientStartColor="#eef3ff"
            gradientStopColor="#6db8ff"
          />
        </Fragment>
      ))}
    </div>
  );
}

export default AiBeams;
