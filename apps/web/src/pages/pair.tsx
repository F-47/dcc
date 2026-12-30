import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { useLoaderData, useNavigate } from "react-router";
import { pairPayloadSchema, type TPairPayload } from "@deveye/shared";
import Logo from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { pair } from "@/services/auth";
import { IS_DESKTOP_APP } from "@/utils/is-desktop-app";

function PairPage() {
  const navigate = useNavigate();
  const linkError = useLoaderData<string | null>();
  const form = useForm<TPairPayload>({
    resolver: zodResolver(pairPayloadSchema),
    defaultValues: { code: "" },
  });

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
    <main data-tauri-drag-region className="bg-background flex min-h-screen items-center justify-center px-4">
      <div className="bg-card border-border w-full max-w-md rounded-2xl border p-8 shadow-sm">
        <div className="mb-8 text-center">
          <Logo className="text-foreground mx-auto mb-4 size-16" />

          <h1 className="text-foreground text-2xl font-semibold">
            {IS_DESKTOP_APP ? "You're signed out" : "Connect your DevEye Agent"}
          </h1>

          <p className="text-muted-foreground mt-2 text-sm">
            {IS_DESKTOP_APP
              ? "Your projects and settings are still here."
              : "Pair this browser with the agent running on your machine."}
          </p>
        </div>

        {IS_DESKTOP_APP ? (
          <div className="bg-muted rounded-lg p-4">
            <p className="text-foreground text-sm font-medium">Restart DevEye to sign in again</p>
            <ol className="text-muted-foreground mt-3 list-inside list-decimal space-y-2 text-sm">
              <li>Right-click the DevEye icon in the system tray.</li>
              <li>Choose Quit DevEye.</li>
              <li>Open DevEye again. It signs you in by itself.</li>
            </ol>
          </div>
        ) : (
          <>
            {linkError && (
              <p role="alert" className="text-destructive mb-6 text-center text-sm">
                {linkError} Use the pairing code instead.
              </p>
            )}

            <div className="bg-muted mb-6 rounded-lg p-4">
              <p className="text-foreground text-sm font-medium">Where can I find my pairing code?</p>

              <ol className="text-muted-foreground mt-3 list-inside list-decimal space-y-2 text-sm">
                <li>Start the DevEye Agent on your computer.</li>
                <li>Open its terminal output.</li>
                <li>Find the six-digit pairing code.</li>
              </ol>

              <p className="text-muted-foreground mt-3 text-xs">The code expires after 5 minutes.</p>
            </div>

            <form noValidate onSubmit={form.handleSubmit(({ code }) => mutation.mutate(code))} className="grid gap-5">
              <Controller
                name="code"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="pairing-code">Pairing code</FieldLabel>
                    <Input
                      {...field}
                      id="pairing-code"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      placeholder="000000"
                      onChange={(event) => {
                        field.onChange(event.target.value.replace(/\D/g, ""));
                        mutation.reset();
                      }}
                      className="h-auto px-4 py-3 text-center font-mono text-2xl tracking-[0.5em] md:text-2xl"
                      aria-invalid={fieldState.invalid}
                    />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />

              <Button type="submit" disabled={mutation.isPending} className="h-auto w-full py-3">
                {mutation.isPending ? "Connecting..." : "Connect agent"}
              </Button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}

export default PairPage;
