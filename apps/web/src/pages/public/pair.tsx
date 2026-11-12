import { toast } from "@/components/ui/toast";
import { pair } from "@/services/auth";
import { describeApiError } from "@/services/axios";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router";

export function PairPage() {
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
    <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-xl bg-gray-900 text-xl font-bold text-white">
            D
          </div>

          <h1 className="text-2xl font-semibold text-gray-900">Connect your dcc Agent</h1>

          <p className="mt-2 text-sm text-gray-500">Pair this browser with the agent running on your machine.</p>
        </div>

        <div className="mb-6 rounded-lg bg-gray-50 p-4">
          <p className="text-sm font-medium text-gray-900">Where can I find my pairing code?</p>

          <ol className="mt-3 list-inside list-decimal space-y-2 text-sm text-gray-600">
            <li>Start the dcc Agent on your computer.</li>
            <li>Open its terminal output.</li>
            <li>Find the six-digit pairing code.</li>
          </ol>

          <p className="mt-3 text-xs text-gray-500">The code expires after 5 minutes.</p>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (/^\d{6}$/.test(code)) mutation.mutate(code);
          }}
        >
          <label htmlFor="pairing-code" className="mb-2 block text-sm font-medium text-gray-700">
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
            className="w-full rounded-lg border border-gray-300 px-4 py-3 text-center font-mono text-2xl tracking-[0.5em] text-black transition outline-none focus:border-gray-900 focus:ring-2 focus:ring-gray-900/10"
          />

          <button
            type="submit"
            disabled={code.length !== 6 || mutation.isPending}
            className="mt-5 w-full rounded-lg bg-gray-900 px-4 py-3 text-sm font-medium text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {mutation.isPending ? "Connecting..." : "Connect agent"}
          </button>
        </form>
      </div>
    </main>
  );
}
