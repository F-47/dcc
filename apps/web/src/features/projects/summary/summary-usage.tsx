import { Coins } from "lucide-react";
import type { TSummaryUsage } from "@deveye/shared";

const compact = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });
const dollars = new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" });

type Props = {
  usage: TSummaryUsage;
};

function SummaryUsage({ usage: { tokens, costUsd } }: Props) {
  const read = tokens.input + tokens.cacheWrite;

  return (
    <p className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 text-sm tabular-nums">
      <Coins className="size-4" />
      <span>
        <span className="text-foreground font-medium">
          {compact.format(read + tokens.output + tokens.cacheRead)} tokens
        </span>{" "}
        used to write this
      </span>
      <span>· {compact.format(read)} read</span>
      {tokens.cacheRead > 0 && (
        <span title="Text the AI had already read, sent again with each step. It costs much less than new text.">
          · {compact.format(tokens.cacheRead)} reused from cache
        </span>
      )}
      <span>· {compact.format(tokens.output)} written</span>
      {costUsd !== null && (
        <span title="What these tokens cost at API prices. A subscription isn't billed this way.">
          · {costUsd < 0.01 ? "under $0.01" : `about ${dollars.format(costUsd)}`} at API prices
        </span>
      )}
    </p>
  );
}

export default SummaryUsage;
