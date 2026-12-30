import { Bell, Check, Copy } from "lucide-react";
import { Arrive, ChangingStatus, Status } from "@/components/scene";
import FeatureCard, { Row } from "./feature-card";

const SKILLS = ["release-notes", "write-migration", "explain-code"];
const RULES_FOR = ["Claude Code", "Codex", "OpenCode"];

function AiCards() {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <FeatureCard isWide title="Know when one needs you">
        <div className="flex items-center gap-8">
          <div className="grid flex-1 gap-3">
            <Row label="Claude Code">
              <ChangingStatus
                at={1}
                from={{ label: "working", tone: "wait" }}
                to={{ label: "needs you", tone: "bad" }}
              />
            </Row>
            <Row label="Codex">
              <Status label="working" tone="wait" />
            </Row>
            <Row label="OpenCode">
              <ChangingStatus
                at={2.2}
                from={{ label: "working", tone: "wait" }}
                to={{ label: "finished", tone: "done" }}
              />
            </Row>
          </div>
          <Arrive
            at={1.4}
            className="border-line bg-raised flex w-56 items-center gap-3 rounded-lg border px-4 py-3 shadow-2xl max-lg:hidden"
          >
            <Bell className="text-bad size-4" />
            <p className="font-medium">
              Claude Code needs you<span className="text-dim block text-xs font-normal">storefront</span>
            </p>
          </Arrive>
        </div>
      </FeatureCard>

      <FeatureCard title="Give it your todos">
        {["Add a cart drawer", "Fix the empty state"].map((todo, index) => (
          <Row key={todo} label={todo}>
            <Arrive at={0.6 + index * 0.4}>
              <Check className="text-good size-4" />
            </Arrive>
          </Row>
        ))}
        <Arrive at={1.6} className="bg-accent text-page justify-self-end rounded-md px-3 py-1.5 font-medium">
          Give todos to AI
        </Arrive>
      </FeatureCard>

      <FeatureCard title="Check what a tool may do">
        {[
          { rule: "npm run test", label: "allow", tone: "good" as const },
          { rule: "git push", label: "ask", tone: "wait" as const },
          { rule: "read .env", label: "deny", tone: "bad" as const },
        ].map(({ rule, label, tone }, index) => (
          <div
            key={rule}
            className="border-line bg-page flex items-center justify-between rounded-lg border px-4 py-2.5 font-mono text-xs"
          >
            {rule}
            <Arrive at={0.4 + index * 0.35}>
              <Status label={label} tone={tone} className="font-sans" />
            </Arrive>
          </div>
        ))}
      </FeatureCard>

      <FeatureCard isWide title="Copy skills between tools">
        {SKILLS.map((skill, index) => (
          <div key={skill} className="flex items-center gap-3">
            <span className="border-line bg-page flex-1 rounded-lg border px-4 py-2.5 font-mono text-xs">{skill}</span>
            <Copy className="text-dim size-4" />
            <Arrive at={0.5 + index * 0.4} className="bg-good/15 text-good rounded-lg px-3 py-2 text-xs font-medium">
              Codex
            </Arrive>
          </div>
        ))}
      </FeatureCard>

      <FeatureCard isWide title="Write your rules once">
        <p className="border-line bg-page rounded-lg border px-4 py-3 font-mono text-xs leading-6">
          Keep pull requests small.
          <br />
          Never commit secrets.
        </p>
        <div className="flex flex-wrap gap-2">
          {RULES_FOR.map((tool, index) => (
            <Arrive
              key={tool}
              at={0.5 + index * 0.35}
              className="border-line flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium"
            >
              <Check className="text-good size-3.5" /> {tool}
            </Arrive>
          ))}
        </div>
      </FeatureCard>

      <FeatureCard title="See every MCP server">
        <Row label="github">
          <span className="text-dim text-xs">Claude Code</span>
        </Row>
        <Row label="playwright">
          <span className="text-dim text-xs">Claude Code, Codex</span>
        </Row>
        <Row label="context7">
          <span className="text-dim text-xs">Claude Code, Codex</span>
        </Row>
      </FeatureCard>
    </ul>
  );
}

export default AiCards;
