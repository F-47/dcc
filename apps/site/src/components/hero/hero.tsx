import { motion, MotionConfig, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef, useState, type ReactNode } from "react";
import AiPage from "@/components/app/ai-page";
import AppWindow from "@/components/app/app-window";
import MessyWindows from "./messy-windows";

type Props = { children: ReactNode };

function Hero({ children }: Props) {
  const section = useRef<HTMLElement>(null);
  const desk = useRef<HTMLDivElement>(null);
  const prefersStill = useReducedMotion();
  const [isTidy, setIsTidy] = useState(false);
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] });

  const textOpacity = useTransform(scrollYProgress, [0.08, 0.3], [1, 0]);
  const textY = useTransform(scrollYProgress, [0.08, 0.3], [0, -60]);
  const textVisibility = useTransform(scrollYProgress, (progress) => (progress < 0.3 ? "visible" : "hidden"));
  const windowScale = useTransform(scrollYProgress, [0.34, 0.68], [0.25, 1]);
  const windowOpacity = useTransform(scrollYProgress, [0.34, 0.44], [0, 1]);
  const windowVisibility = useTransform(scrollYProgress, (progress) => (progress > 0.34 ? "visible" : "hidden"));

  useMotionValueEvent(scrollYProgress, "change", (progress) => setIsTidy(progress > 0.55));

  const tidyWindow = (
    <motion.div
      className="h-full [--accent:var(--color-accent)]"
      initial="hidden"
      animate={isTidy || prefersStill ? "shown" : "hidden"}
    >
      <AppWindow>
        <AiPage />
      </AppWindow>
    </motion.div>
  );

  return (
    <MotionConfig reducedMotion="user">
      <section ref={section} className="relative h-[230vh] motion-reduce:h-auto">
        <div
          ref={desk}
          className="sticky top-16 h-[calc(100svh-4rem)] min-h-[34rem] overflow-hidden motion-reduce:relative motion-reduce:top-0"
        >
          <MessyWindows progress={scrollYProgress} desk={desk} />
          <motion.div
            style={prefersStill ? undefined : { opacity: textOpacity, y: textY, visibility: textVisibility }}
            className="from-page via-page/90 pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t via-65% to-transparent pt-28 pb-10 sm:pb-14 [&_a]:pointer-events-auto"
          >
            {children}
          </motion.div>
          {!prefersStill && (
            <motion.div
              aria-hidden="true"
              style={{ scale: windowScale, opacity: windowOpacity, visibility: windowVisibility }}
              className="wrap absolute inset-0 m-auto h-[min(44rem,90%)]"
            >
              {tidyWindow}
            </motion.div>
          )}
        </div>
        {prefersStill && (
          <div aria-hidden="true" className="wrap mt-16 h-[38rem]">
            {tidyWindow}
          </div>
        )}
      </section>
    </MotionConfig>
  );
}

export default Hero;
