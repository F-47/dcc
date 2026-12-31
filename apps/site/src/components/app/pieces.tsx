import { cn } from "cn";
import { X, type LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { Arrive } from "@/components/scene";

type ToolIconProps = { tool: string; className?: string };

export function ToolIcon({ tool, className }: ToolIconProps) {
  return (
    <img
      src={`/ai-tools/${tool}.svg`}
      alt=""
      className={cn("size-4 shrink-0", tool === "opencode" && "invert", className)}
    />
  );
}

const VARIANTS = {
  primary: "border-transparent bg-(--accent) text-page",
  outline: "border-[#33426a] bg-[#33426a]/30",
  secondary: "bg-raised border-transparent",
  ghost: "border-transparent",
};

type SmallButtonProps = {
  children: ReactNode;
  variant?: keyof typeof VARIANTS;
  className?: string;
  onClick?: () => void;
};

export function SmallButton({ children, variant = "outline", className, onClick }: SmallButtonProps) {
  const Tag = onClick ? "button" : "span";

  return (
    <Tag
      onClick={onClick}
      className={cn(
        "inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-[0.8rem] font-medium whitespace-nowrap [&_svg]:size-3.5",
        VARIANTS[variant],
        onClick && "cursor-pointer transition-[filter] hover:brightness-125",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

const BADGE_TONES = {
  plain: "bg-raised border-transparent",
  outline: "border-line",
  running: "border-emerald-500/20 bg-emerald-500/10 text-emerald-500",
  busy: "border-amber-500/20 bg-amber-500/10 text-amber-500",
  failed: "bg-bad/15 text-bad border-bad/25",
  stopped: "border-line bg-raised text-dim",
};

type BadgeProps = { children: ReactNode; tone?: keyof typeof BADGE_TONES };

export function Badge({ children, tone = "plain" }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center gap-1 rounded-full border px-2 text-xs font-medium whitespace-nowrap",
        BADGE_TONES[tone],
      )}
    >
      {children}
    </span>
  );
}

type PageIntroProps = { icon: LucideIcon; category: string; title: string; description: string };

export function PageIntro({ icon: Icon, category, title, description }: PageIntroProps) {
  return (
    <div className="space-y-1.5">
      <p className="text-dim flex items-center gap-2 text-xs font-medium tracking-widest uppercase">
        <Icon className="size-5 text-(--accent)" /> {category}
      </p>
      <p className="text-2xl font-semibold tracking-tight">{title}</p>
      <p className="text-dim">{description}</p>
    </div>
  );
}

type SwapProps = { at: number; before: ReactNode; after: ReactNode; className?: string };

export function Swap({ at, before, after, className }: SwapProps) {
  return (
    <span className={cn("grid *:col-start-1 *:row-start-1", className)}>
      <motion.span
        variants={{ hidden: { opacity: 1 }, shown: { opacity: 0, transition: { delay: at, duration: 0.15 } } }}
      >
        {before}
      </motion.span>
      <motion.span
        variants={{ hidden: { opacity: 0 }, shown: { opacity: 1, transition: { delay: at + 0.1, duration: 0.2 } } }}
      >
        {after}
      </motion.span>
    </span>
  );
}

type NeedsYouToastProps = { at: number; className?: string; onOpen?: () => void; onClose?: () => void };

export function NeedsYouToast({ at, className, onOpen, onClose }: NeedsYouToastProps) {
  return (
    <Arrive
      at={at}
      className={cn(
        "border-line absolute right-4 flex w-88 max-w-[calc(100%-2rem)] items-center gap-3 rounded-2xl border bg-[#16203b] p-4 text-left font-[Inter_Variable] text-sm shadow-lg",
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="font-medium">Claude Code needs you</p>
        <p className="text-dim">storefront</p>
      </div>
      <SmallButton onClick={onOpen}>Open</SmallButton>
      {onClose ? (
        <button aria-label="Close" onClick={onClose} className="text-dim hover:text-ink cursor-pointer">
          <X className="size-4 shrink-0" />
        </button>
      ) : (
        <X className="text-dim size-4 shrink-0" />
      )}
    </Arrive>
  );
}
