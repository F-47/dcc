import { cn } from "cn";
import { RefreshCw } from "lucide-react";
import type { ComponentProps } from "react";
import { Button } from "./ui/button";

type Props = Pick<ComponentProps<typeof Button>, "size" | "className" | "title" | "disabled" | "disabledReason"> & {
  label?: string;
  isRefreshing: boolean;
  onRefresh: () => void;
};

function RefreshButton({ label = "Refresh", isRefreshing, onRefresh, disabled, ...props }: Props) {
  return (
    <Button {...props} type="button" variant="outline" disabled={disabled || isRefreshing} onClick={onRefresh}>
      <RefreshCw className={cn("size-4", isRefreshing && "animate-spin")} />
      {label}
    </Button>
  );
}

export default RefreshButton;
