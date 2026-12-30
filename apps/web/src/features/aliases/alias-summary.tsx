import type { ReactNode } from "react";
import type { TFoundAlias } from "@deveye/shared";
import { Badge } from "@/components/ui/badge";

type Props = {
  alias: Omit<TFoundAlias, "source">;
  children?: ReactNode;
};

function AliasSummary({ alias: { name, command, isScript }, children }: Props) {
  return (
    <div className="min-w-0 space-y-1">
      <div className="text-sm sm:flex sm:items-baseline sm:gap-4">
        <p className="shrink-0 font-mono font-medium sm:w-32 sm:truncate" title={name}>
          {name}
        </p>
        <Badge variant="outline" className="shrink-0 sm:w-14">
          {isScript ? "Script" : "Alias"}
        </Badge>
        {command ? (
          <p className="text-muted-foreground font-mono break-all">{command}</p>
        ) : (
          <p className="text-muted-foreground">DevEye can't add this one. It keeps working as it does now.</p>
        )}
      </div>
      {children && <p className="text-muted-foreground text-xs wrap-anywhere sm:pl-54">{children}</p>}
    </div>
  );
}

export default AliasSummary;
