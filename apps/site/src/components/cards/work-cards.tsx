import { Database, Play } from "lucide-react";
import { Arrive, ChangingStatus, Status } from "@/components/scene";
import FeatureCard, { Row } from "./feature-card";

const MORNING = ["docker compose up", "bookings-api", "storefront"];
const SHELLS = ["PowerShell", "bash", "zsh", "fish"];

function WorkCards() {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <FeatureCard title="Start your morning in one click">
        {MORNING.map((step, index) => (
          <Row key={step} label={step}>
            <ChangingStatus
              at={0.5 + index * 0.5}
              from={{ label: "waiting", tone: "idle" }}
              to={{ label: "running", tone: "good" }}
            />
          </Row>
        ))}
      </FeatureCard>

      <FeatureCard title="The right name on every commit">
        <Row label="storefront">
          <ChangingStatus
            at={0.9}
            from={{ label: "me@home.example", tone: "bad" }}
            to={{ label: "me@work.example", tone: "good" }}
          />
        </Row>
        <Row label="recipe-box">
          <Status label="me@home.example" tone="good" />
        </Row>
      </FeatureCard>

      <FeatureCard title="One alias, every shell">
        <p className="border-line bg-page rounded-lg border px-4 py-3 text-center font-mono text-base">
          gs = git status
        </p>
        <div className="grid grid-cols-2 gap-2">
          {SHELLS.map((shell, index) => (
            <Arrive
              key={shell}
              at={0.4 + index * 0.25}
              className="border-line flex items-center justify-between rounded-lg border px-3 py-2 font-mono text-xs"
            >
              {shell} <span className="text-good">✓</span>
            </Arrive>
          ))}
        </div>
      </FeatureCard>

      <FeatureCard title="See who took your port">
        <p className="text-center font-mono text-5xl tracking-tight">:3000</p>
        <Arrive at={0.7} className="justify-self-center">
          <Status label="taken by bookings-api" tone="bad" className="text-sm" />
        </Arrive>
      </FeatureCard>

      <FeatureCard title="Check your Docker services">
        {["postgres", "redis"].map((service, index) => (
          <Row key={service} label={service}>
            <ChangingStatus
              at={0.6 + index * 0.5}
              from={{ label: "created", tone: "idle" }}
              to={{ label: "running", tone: "good" }}
            />
          </Row>
        ))}
        <p className="text-dim flex items-center gap-2 px-1 font-mono text-xs">
          <Database className="size-3.5" /> localhost:5432
        </p>
      </FeatureCard>

      <FeatureCard title="Open a server over SSH">
        <Row label="staging">
          <Play className="size-4" />
        </Row>
        <div className="border-line bg-page rounded-lg border px-4 py-3 font-mono text-xs leading-6">
          <Arrive at={0.6}>$ ssh staging</Arrive>
          <Arrive at={1.2} className="text-good">
            deploy@staging:~$
          </Arrive>
        </div>
      </FeatureCard>
    </ul>
  );
}

export default WorkCards;
