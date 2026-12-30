import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { Row } from "./cards/feature-card";
import { Arrive, ChangingStatus, Scene } from "./scene";

const PANEL = "border-line bg-panel flex min-w-0 flex-col gap-3 rounded-2xl border p-5 text-sm sm:p-7";

type CallProps = { at: number; tool: string; children: ReactNode };

function Call({ at, tool, children }: CallProps) {
  return (
    <Arrive at={at} className="border-line border-l-2 pl-4">
      <span className="text-accent font-mono text-xs">deveye · {tool}</span>
      <span className="mt-0.5 block">{children}</span>
    </Arrive>
  );
}

function McpDemo() {
  return (
    <div aria-hidden="true">
      <Scene className="grid gap-4 lg:grid-cols-2">
        <div className={PANEL}>
          <p className="text-dim">Claude Code</p>
          <p className="bg-raised self-start rounded-lg px-4 py-2.5 font-medium">Why is the storefront down?</p>
          <Call at={0.7} tool="get_dev_server_logs">
            It crashed: the cart is empty.
          </Call>
          <Arrive at={2} className="border-line border-l-2 pl-4">
            <span className="text-dim font-mono text-xs">edit</span>
            <span className="mt-0.5 block">Fixed cart.ts</span>
          </Arrive>
          <Call at={2.9} tool="restart_dev_server">
            It’s running again.
          </Call>
          <Call at={4.1} tool="set_todo_completion">
            Your todo is done.
          </Call>
        </div>

        <div className={PANEL}>
          <p className="text-dim">DevEye</p>
          <Row label="storefront">
            <ChangingStatus at={3.3} from={{ label: "crashed", tone: "bad" }} to={{ label: "running", tone: "good" }} />
          </Row>
          <div className="border-line bg-page flex-1 overflow-hidden rounded-lg border px-4 py-3 font-mono text-xs leading-6">
            <p className="text-dim">$ pnpm run dev</p>
            <Arrive at={1.1} className="text-bad">
              TypeError: cart.items is undefined
            </Arrive>
            <Arrive at={3.4} className="text-dim">
              $ pnpm run dev
            </Arrive>
            <Arrive at={3.7} className="text-good">
              Ready on localhost:3000
            </Arrive>
          </div>
          <Row label="Fix the empty cart">
            <Arrive at={4.5}>
              <Check className="text-good size-4" />
            </Arrive>
          </Row>
        </div>
      </Scene>
    </div>
  );
}

export default McpDemo;
