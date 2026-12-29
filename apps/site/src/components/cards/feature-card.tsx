import { cn } from "cn";
import type { ReactNode } from "react";
import { Scene } from "@/components/scene";

type Props = { title: string; children: ReactNode; isWide?: boolean };

function FeatureCard({ title, children, isWide }: Props) {
  return (
    <li className={cn("border-line bg-panel overflow-hidden rounded-xl border", isWide && "lg:col-span-2")}>
      <Scene className="flex h-full flex-col">
        <div aria-hidden="true" className="relative grid h-60 content-center gap-3 overflow-hidden px-6 text-sm">
          {children}
        </div>
        <h3 className="border-line border-t px-6 py-5 text-lg font-medium tracking-tight">{title}</h3>
      </Scene>
    </li>
  );
}

type RowProps = { label: string; children: ReactNode };

export function Row({ label, children }: RowProps) {
  return (
    <div className="border-line bg-page flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5">
      <span className="font-medium">{label}</span>
      {children}
    </div>
  );
}

export default FeatureCard;
