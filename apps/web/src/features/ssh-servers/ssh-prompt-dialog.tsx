import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { sshPromptAnswerSchema, type TSshPrompt, type TSshPromptAnswer } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { useAnswerSshPrompt, useCancelSshPrompt } from "@/services/ssh-prompts";

type Props = {
  prompt: TSshPrompt;
};

function SshPromptDialog({ prompt }: Props) {
  const answerMutation = useAnswerSshPrompt();
  const cancelMutation = useCancelSshPrompt();
  const isConfirm = prompt.kind === "confirm";
  const isBusy = !answerMutation.isIdle || !cancelMutation.isIdle;

  const form = useForm<TSshPromptAnswer>({
    resolver: zodResolver(sshPromptAnswerSchema),
    defaultValues: { answer: isConfirm ? "yes" : "" },
  });

  const showError = (error: Error) => {
    answerMutation.reset();
    cancelMutation.reset();
    toast.add({
      title: `Couldn't answer ${prompt.serverName}`,
      description: describeApiError(error, "Something went wrong"),
      type: "error",
    });
  };

  const cancel = () => cancelMutation.mutate(prompt.id, { onError: showError });

  return (
    <Dialog open disablePointerDismissal onOpenChange={(open) => !open && !isBusy && cancel()}>
      <DialogContent finalFocus={false} className="sm:max-w-md">
        <form
          noValidate
          onSubmit={form.handleSubmit(({ answer }) =>
            answerMutation.mutate({ id: prompt.id, answer }, { onError: showError }),
          )}
          className="grid min-w-0 gap-4"
        >
          <DialogHeader>
            <DialogTitle>{isConfirm ? "Trust this server?" : `Sign in to ${prompt.serverName}`}</DialogTitle>
            <DialogDescription className="wrap-anywhere whitespace-pre-wrap">
              {isConfirm ? prompt.text : "SSH needs this to connect."}
            </DialogDescription>
          </DialogHeader>

          {!isConfirm && (
            <Controller
              name="answer"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid || prompt.isRetry}>
                  <FieldLabel htmlFor="ssh-answer" className="wrap-anywhere whitespace-pre-wrap">
                    {prompt.text.trim()}
                  </FieldLabel>
                  <Input
                    {...field}
                    id="ssh-answer"
                    type="password"
                    autoComplete="off"
                    aria-invalid={fieldState.invalid || prompt.isRetry}
                    aria-describedby="ssh-answer-description"
                  />
                  {fieldState.invalid ? (
                    <FieldError errors={[fieldState.error]} />
                  ) : (
                    prompt.isRetry && <FieldError>That didn't work. Try again.</FieldError>
                  )}
                  <FieldDescription id="ssh-answer-description" className="text-xs">
                    DevEye remembers passwords until it closes and never saves them to disk.
                  </FieldDescription>
                </Field>
              )}
            />
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" disabled={isBusy} onClick={cancel}>
              Cancel
            </Button>
            <Button type="submit" disabled={isBusy}>
              {isConfirm ? "Yes, trust it" : "Sign in"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default SshPromptDialog;
