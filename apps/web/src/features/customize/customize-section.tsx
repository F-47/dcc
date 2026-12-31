import { zodResolver } from "@hookform/resolvers/zod";
import { Bot, Loader2 } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { useLocation } from "react-router";
import { AI_TOOL_NAMES, changeUiWithAiSchema, type TAiChoice } from "@deveye/shared";
import CopyTextButton from "@/components/copy-text-button";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import ModList from "@/features/mods/mod-list";
import { useAiChoice } from "@/hooks/use-ai-choice";
import { useTerminalDrawer } from "@/hooks/use-terminal-drawer";
import { useUiConfig } from "@/hooks/use-ui-config";
import { useChangeUiWithAi } from "@/services/ai/ai-terminals";
import { describeApiError } from "@/services/api/axios";
import { CUSTOMIZE_IDEAS } from "./customize-ideas";
import SavedLooks from "./saved-looks";
import ShortcutList from "./shortcut-list";

const formSchema = changeUiWithAiSchema.pick({ request: true });

function CustomizeSection() {
  const { error, folder } = useUiConfig();
  const { choice, isLoaded } = useAiChoice("general");

  if (!folder) return null;

  return (
    <>
      <section className="bg-card space-y-4 rounded-xl border p-5">
        <div className="space-y-1">
          <h3 className="font-semibold">Ask your AI tool</h3>
          <p className="text-muted-foreground text-sm">
            Change colors, the font, the menu, the sidebars and the status bar, or add your own command buttons and
            keyboard shortcuts. Changes show right away.
          </p>
        </div>

        {choice && <CustomizeForm choice={choice} />}
        {isLoaded && !choice && (
          <div className="space-y-2">
            <p className="text-muted-foreground text-sm">
              No AI tool is installed. Edit ui.json yourself, or give this to another AI tool, followed by what you
              want.
            </p>
            <CopyTextButton
              text={`Read ${folder.replaceAll("\\", "/")}/AGENTS.md, then change DevEye like this: `}
              copiedTitle="Prompt copied"
            />
          </div>
        )}

        {error && (
          <p role="alert" className="text-destructive text-sm whitespace-pre-wrap">
            Your look has a mistake, so the last one was kept.{"\n"}
            {error}
          </p>
        )}
      </section>
      <SavedLooks />
      <ModList />
      <ShortcutList />
    </>
  );
}

function CustomizeForm({ choice }: { choice: TAiChoice }) {
  const changeMutation = useChangeUiWithAi();
  const drawer = useTerminalDrawer();
  const { hash } = useLocation();
  const form = useForm({ resolver: zodResolver(formSchema), defaultValues: { request: "" } });
  const toolName = AI_TOOL_NAMES[choice.tool];

  const onSubmit = form.handleSubmit(({ request }) =>
    changeMutation.mutate(
      { ...choice, request },
      {
        onSuccess: (session) => {
          form.reset();
          drawer.show(session.id);
        },
        onError: (error) =>
          toast.add({
            title: `Couldn't start ${toolName}`,
            description: describeApiError(error, "Something went wrong"),
            type: "error",
          }),
      },
    ),
  );

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-3">
      <Controller
        name="request"
        control={form.control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="customize-request">What do you want to change?</FieldLabel>
            <Textarea
              {...field}
              id="customize-request"
              rows={3}
              autoFocus={hash === "#customize"}
              placeholder="Make it teal, hide SSH and add a button that runs my tests"
              aria-invalid={fieldState.invalid}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />
      <div role="group" aria-label="Ideas" className="flex flex-wrap items-center gap-2">
        <span className="text-muted-foreground text-sm">Ideas:</span>
        {CUSTOMIZE_IDEAS.map(({ label, request }) => (
          <Button
            key={label}
            type="button"
            variant="outline"
            size="sm"
            onClick={() => form.setValue("request", request, { shouldValidate: true })}
          >
            {label}
          </Button>
        ))}
      </div>
      <Button type="submit" disabled={changeMutation.isPending}>
        {changeMutation.isPending ? <Loader2 className="animate-spin" /> : <Bot />}
        {changeMutation.isPending ? "Starting..." : `Ask ${toolName}`}
      </Button>
    </form>
  );
}

export default CustomizeSection;
