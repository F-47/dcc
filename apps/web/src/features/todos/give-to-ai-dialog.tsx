import { zodResolver } from "@hookform/resolvers/zod";
import { Bot, Loader2 } from "lucide-react";
import { useRef, type RefObject } from "react";
import { Controller, useForm } from "react-hook-form";
import { Link } from "react-router";
import { AI_TOOL_NAMES, giveTodosToAiSchema, type TAiChoice, type TGetTodo, type TGiveTodosToAi } from "@dcc/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { useAiChoice } from "@/hooks/use-ai-choice";
import { useTerminalDrawer } from "@/hooks/use-terminal-drawer";
import { useGiveTodosToAi } from "@/services/ai/ai-terminals";
import { describeApiError } from "@/services/api/axios";

type Props = {
  projectId: string;
  openTodos: TGetTodo[];
  selectedIds: number[] | null;
  onClose: () => void;
};

function GiveToAiDialog({ projectId, openTodos, selectedIds, onClose }: Props) {
  const { choice, isLoaded } = useAiChoice("todos");
  const submitRef = useRef<HTMLButtonElement>(null);

  return (
    <Dialog open={selectedIds !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md" initialFocus={submitRef}>
        <DialogHeader>
          <DialogTitle>Give todos to AI</DialogTitle>
          <DialogDescription>
            Opens {choice ? AI_TOOL_NAMES[choice.tool] : "your AI tool"} in DCC's terminal, in this project, and starts
            it on the todos you pick. You can change the tool on the <Link to="/ai?defaults=open">AI page</Link>.
          </DialogDescription>
        </DialogHeader>

        {isLoaded && !choice && (
          <p className="text-muted-foreground text-sm">No AI tool is installed. Add one on the AI page.</p>
        )}
        {selectedIds && isLoaded && choice && (
          <GiveToAiForm
            projectId={projectId}
            openTodos={openTodos}
            selectedIds={selectedIds}
            onClose={onClose}
            choice={choice}
            submitRef={submitRef}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

type FormProps = Omit<Props, "selectedIds"> & {
  selectedIds: number[];
  choice: TAiChoice;
  submitRef: RefObject<HTMLButtonElement | null>;
};

function GiveToAiForm({ projectId, openTodos, selectedIds, onClose, choice, submitRef }: FormProps) {
  const giveMutation = useGiveTodosToAi(projectId);
  const { show } = useTerminalDrawer();

  const form = useForm<TGiveTodosToAi>({
    resolver: zodResolver(giveTodosToAiSchema),
    defaultValues: { ...choice, todoIds: selectedIds },
  });

  const onSubmit = (values: TGiveTodosToAi) =>
    giveMutation.mutate(values, {
      onSuccess: (session) => {
        onClose();
        show(session.id);
      },
      onError: (error) =>
        toast.add({
          title: `Couldn't start ${AI_TOOL_NAMES[values.tool]}`,
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4">
      <Controller
        name="todoIds"
        control={form.control}
        render={({ field, fieldState }) => (
          <fieldset className="grid min-w-0 gap-2">
            <legend className="mb-2 text-sm font-medium">Todos</legend>
            <div className="border-border max-h-60 overflow-y-auto rounded-lg border p-1">
              {openTodos.map((todo) => (
                <label key={todo.id} className="hover:bg-muted/50 flex items-center gap-2 rounded-md p-2 text-sm">
                  <Input
                    type="checkbox"
                    className="size-4 shrink-0"
                    checked={field.value.includes(todo.id)}
                    onChange={(event) =>
                      field.onChange(
                        event.target.checked
                          ? [...field.value, todo.id]
                          : field.value.filter((todoId) => todoId !== todo.id),
                      )
                    }
                  />
                  <span className="truncate">{todo.title}</span>
                </label>
              ))}
            </div>
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </fieldset>
        )}
      />

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button ref={submitRef} type="submit" disabled={giveMutation.isPending}>
          {giveMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : <Bot className="size-4" />}
          {giveMutation.isPending ? "Starting..." : "Start working"}
        </Button>
      </div>
    </form>
  );
}

export default GiveToAiDialog;
