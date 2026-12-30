import { Tabs } from "@base-ui/react/tabs";
import { motion, MotionConfig, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import AiPage from "@/components/app/ai-page";
import { NeedsYouToast } from "@/components/app/pieces";
import ServersPage from "@/components/app/servers-page";
import SettingsPage, { LOOKS } from "@/components/app/settings-page";
import StatsPage from "@/components/app/stats-page";
import TestsPage from "@/components/app/tests-page";
import { BorderBeam } from "@/components/magicui/border-beam";

const SECONDS_PER_MOMENT = 7;

const MOMENTS = [
  { time: "09:00", label: "Start your servers" },
  { time: "10:30", label: "See all your AI tools" },
  { time: "13:15", label: "Fix failed tests with AI" },
  { time: "16:45", label: "Look back at your work" },
  { time: "18:00", label: "Make it yours" },
];

function DayDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { amount: 0.3 });
  const prefersStill = useReducedMotion();
  const [momentIndex, setMomentIndex] = useState(0);
  const [isPicked, setIsPicked] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [accentIndex, setAccentIndex] = useState(0);

  const { time, label } = MOMENTS[momentIndex]!;
  const isLastMoment = momentIndex === MOMENTS.length - 1;
  const accent = LOOKS[accentIndex]!.color;
  const isPlaying = isInView && !isHovered;

  useEffect(() => {
    if (!isLastMoment || prefersStill) return;
    const timer = setInterval(() => setAccentIndex((index) => (index + 1) % LOOKS.length), 1600);
    return () => clearInterval(timer);
  }, [isLastMoment, prefersStill]);

  return (
    <MotionConfig reducedMotion="user">
      <Tabs.Root
        ref={ref}
        orientation="vertical"
        value={time}
        onValueChange={(value) => {
          setIsPicked(true);
          setMomentIndex(MOMENTS.findIndex((moment) => moment.time === value));
        }}
        className="grid grid-cols-[minmax(0,1fr)] gap-5 text-left lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-12"
      >
        <Tabs.List aria-label="A day with DevEye" className="grid grid-cols-5 lg:grid-cols-1">
          {MOMENTS.map((moment, index) => (
            <Tabs.Tab
              key={moment.time}
              value={moment.time}
              onClick={() => setIsPicked(true)}
              className="group border-line text-dim hover:text-ink data-active:text-ink relative flex cursor-pointer flex-col justify-center border-t-2 py-3 text-left transition-colors lg:border-t-0 lg:border-l-2 lg:py-0 lg:pl-6"
            >
              <span className="font-mono text-sm tracking-tight transition-[font-size] duration-300 sm:text-lg lg:group-data-active:text-4xl">
                {moment.time}
              </span>
              <span className="mt-0.5 max-lg:sr-only">{moment.label}</span>
              {index === momentIndex && (
                <i
                  key={momentIndex}
                  onAnimationEnd={() => setMomentIndex((current) => (current + 1) % MOMENTS.length)}
                  style={{
                    animationDuration: `${SECONDS_PER_MOMENT}s`,
                    animationPlayState: isPlaying ? "running" : "paused",
                    animationName: isPicked || prefersStill ? "none" : undefined,
                  }}
                  className="bg-accent absolute -top-0.5 left-0 h-0.5 w-full origin-top-left animate-[fill-across_linear_both] lg:top-0 lg:-left-0.5 lg:h-full lg:w-0.5 lg:animate-[fill-down_linear_both]"
                />
              )}
            </Tabs.Tab>
          ))}
        </Tabs.List>
        <p aria-hidden="true" className="text-2xl font-medium tracking-tight lg:hidden">
          {label}
        </p>
        <div className="relative" onPointerEnter={() => setIsHovered(true)} onPointerLeave={() => setIsHovered(false)}>
          <Tabs.Panel
            key={time}
            value={time}
            style={{ "--accent": isLastMoment ? accent : "#6db8ff" } as CSSProperties}
            className="border-line bg-page relative flex h-[29rem] flex-col overflow-hidden rounded-2xl border text-sm sm:h-[33rem]"
          >
            <motion.div
              className="h-full [zoom:0.8] p-4 sm:p-8"
              initial="hidden"
              animate={isInView ? "shown" : "hidden"}
            >
              {momentIndex === 0 && <ServersPage />}
              {momentIndex === 1 && (
                <>
                  <AiPage />
                  <NeedsYouToast at={1.6} className="bottom-4" />
                </>
              )}
              {momentIndex === 2 && <TestsPage />}
              {momentIndex === 3 && <StatsPage />}
              {momentIndex === 4 && <SettingsPage activeLook={accentIndex} />}
            </motion.div>
          </Tabs.Panel>
          <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
            <BorderBeam size={220} duration={9} colorFrom="#eef3ff" colorTo="#6db8ff" />
          </div>
        </div>
      </Tabs.Root>
    </MotionConfig>
  );
}

export default DayDemo;
