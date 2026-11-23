import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "@/components/ui/toast";
import { pair } from "@/services/auth";
import { describeApiError } from "@/services/axios";

function PairPage() {
  const [code, setCode] = useState("");
  const navigate = useNavigate();

  const mutation = useMutation({
    mutationFn: pair,
    onSuccess: () => {
      navigate("/", { replace: true });
    },
    onError: (error) => {
      toast.add({
        title: "Connection failed",
        description: describeApiError(error, "Invalid pairing code. Please try again."),
        type: "error",
      });
    },
  });

  return (
    <main className="bg-background flex min-h-screen items-center justify-center px-4">
      <div className="bg-card border-border w-full max-w-md rounded-2xl border p-8 shadow-sm">
        <div className="mb-8 text-center">
          <div className="bg-primary text-primary-foreground mx-auto mb-4 flex size-14 items-center justify-center rounded-xl text-xl font-bold">
            D
          </div>

          <h1 className="text-foreground text-2xl font-semibold">Connect your dcc Agent</h1>

          <p className="text-muted-foreground mt-2 text-sm">
            Pair this browser with the agent running on your machine.
          </p>
        </div>

        <div className="bg-muted mb-6 rounded-lg p-4">
          <p className="text-foreground text-sm font-medium">Where can I find my pairing code?</p>

          <ol className="text-muted-foreground mt-3 list-inside list-decimal space-y-2 text-sm">
            <li>Start the dcc Agent on your computer.</li>
            <li>Open its terminal output.</li>
            <li>Find the six-digit pairing code.</li>
          </ol>

          <p className="text-muted-foreground mt-3 text-xs">The code expires after 5 minutes.</p>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (/^\d{6}$/.test(code)) mutation.mutate(code);
          }}
        >
          <label htmlFor="pairing-code" className="text-foreground mb-2 block text-sm font-medium">
            Pairing code
          </label>
          <input
            id="pairing-code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="000000"
            value={code}
            onChange={(event) => {
              setCode(event.target.value.replace(/\D/g, "").slice(0, 6));
              mutation.reset();
            }}
            className="border-input focus:border-ring focus:ring-ring/20 text-foreground w-full rounded-lg border px-4 py-3 text-center font-mono text-2xl tracking-[0.5em] transition outline-none"
          />

          <button
            type="submit"
            disabled={code.length !== 6 || mutation.isPending}
            className="bg-primary hover:bg-primary/90 text-primary-foreground mt-5 w-full rounded-lg px-4 py-3 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50"
          >
            {mutation.isPending ? "Connecting..." : "Connect agent"}
          </button>
        </form>
      </div>
    </main>
  );
}

export default PairPage;
