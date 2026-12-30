import { ArrowDown } from "lucide-react";
import { memo, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { TDevServerLog } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/utils/date";

const BOTTOM_THRESHOLD_PX = 24;

type Props = {
  logs: TDevServerLog[];
  label: string;
  emptyMessage: string;
  footer?: ReactNode;
};

function LogViewer({ logs, label, emptyMessage, footer }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isFollowing, setIsFollowing] = useState(true);

  useLayoutEffect(() => {
    const container = containerRef.current;

    if (container && isFollowing) container.scrollTop = container.scrollHeight;
  }, [logs, isFollowing]);

  const handleScroll = () => {
    const container = containerRef.current;
    if (!container) return;

    const distance = container.scrollHeight - container.scrollTop - container.clientHeight;
    setIsFollowing(distance <= BOTTOM_THRESHOLD_PX);
  };

  return (
    <div className="border-border bg-card overflow-hidden rounded-xl border">
      <div className="relative">
        <div
          ref={containerRef}
          onScroll={handleScroll}
          role="log"
          aria-live="off"
          aria-label={label}
          tabIndex={0}
          className="focus-visible:ring-ring h-[60vh] min-h-80 overflow-auto p-4 font-mono text-xs leading-5 outline-none focus-visible:ring-2 focus-visible:ring-inset"
        >
          {logs.length === 0 ? (
            <p className="text-muted-foreground">{emptyMessage}</p>
          ) : (
            logs.map((log) => <LogLine key={log.seq} log={log} />)
          )}
        </div>

        {!isFollowing && (
          <Button
            size="sm"
            variant="secondary"
            className="absolute right-6 bottom-4"
            onClick={() => setIsFollowing(true)}
          >
            <ArrowDown className="size-4" />
            Jump to latest
          </Button>
        )}
      </div>

      {footer}
    </div>
  );
}

const LogLine = memo(function LogLine({ log }: { log: TDevServerLog }) {
  return (
    <div className="flex gap-3">
      <time dateTime={log.timestamp} className="text-muted-foreground shrink-0 tabular-nums select-none">
        {formatDate(log.timestamp, "time")}
      </time>
      <span className="text-muted-foreground w-12 shrink-0 select-none">{log.stream}</span>
      <span className="min-w-0 flex-1 break-words whitespace-pre-wrap">{log.text}</span>
    </div>
  );
});

export default LogViewer;
