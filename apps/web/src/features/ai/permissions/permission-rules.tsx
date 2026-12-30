import { cn } from "cn";
import type { TPermissionEffect, TPermissionRule } from "@deveye/shared";
import { Badge } from "@/components/ui/badge";
import PermissionSource from "./permission-source";

type Props = {
  rules: TPermissionRule[];
  inOrder: boolean;
};

const EFFECT_LABELS: Record<TPermissionEffect, string> = {
  deny: "Blocked",
  ask: "Asks first",
  allow: "Allowed without asking",
};

const STRICTEST_FIRST: TPermissionEffect[] = ["deny", "ask", "allow"];

function RuleLine({ rule, showEffect }: { rule: TPermissionRule; showEffect: boolean }) {
  return (
    <li className={cn("flex flex-wrap items-center gap-2", rule.waitsForTrust && "opacity-60")}>
      {showEffect && (
        <Badge variant={rule.effect === "deny" ? "destructive" : "outline"}>{EFFECT_LABELS[rule.effect]}</Badge>
      )}
      <code className="bg-muted rounded px-1.5 py-0.5 font-mono text-xs">{rule.rule}</code>
      {rule.agent && <Badge variant="outline">Agent: {rule.agent}</Badge>}
      <PermissionSource source={rule} />
    </li>
  );
}

function PermissionRules({ rules, inOrder }: Props) {
  if (rules.length === 0) {
    return <p className="text-muted-foreground text-sm">No rules set.</p>;
  }

  if (inOrder) {
    return (
      <ol className="space-y-1">
        {rules.map((rule, index) => (
          <RuleLine key={index} rule={rule} showEffect />
        ))}
      </ol>
    );
  }

  return (
    <div className="space-y-3">
      {STRICTEST_FIRST.map((effect) => {
        const matching = rules.filter((rule) => rule.effect === effect);
        if (matching.length === 0) return null;

        return (
          <div key={effect} className="space-y-1.5">
            <p className={cn("text-sm font-medium", effect === "deny" && "text-destructive")}>
              {EFFECT_LABELS[effect]}
            </p>
            <ul className="space-y-1">
              {matching.map((rule, index) => (
                <RuleLine key={index} rule={rule} showEffect={false} />
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

export default PermissionRules;
