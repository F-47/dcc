import { ArrowDown, ArrowUp, FolderOpen, Trash2 } from "lucide-react";
import { useRef } from "react";
import { Controller, useWatch, type UseFormReturn } from "react-hook-form";
import type { TWorkflowPayload } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import { Field, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { selectProjectFolder, useGetProjectScripts } from "@/services/projects/projects";
import {
  CUSTOM_COMMAND,
  isCustomRow,
  NO_PROJECT,
  scriptTarget,
  type TWorkflowFormValues,
} from "./workflow-form-schema";

type TOption = { value: string; label: string };

const RUN_IN_OPTIONS: TOption[] = [
  { value: "BACKGROUND", label: "Run in the background, like a dev server" },
  { value: "TERMINAL", label: "Open in a DevEye terminal, for interactive tools" },
  { value: "WINDOW", label: "Open in a terminal window" },
];

type Props = {
  form: UseFormReturn<TWorkflowFormValues, unknown, TWorkflowPayload>;
  index: number;
  projectOptions: TOption[];
  canMoveUp: boolean;
  canMoveDown: boolean;
  canRemove: boolean;
  onMove: (to: number) => void;
  onRemove: () => void;
};

function WorkflowRowFields({
  form,
  index,
  projectOptions,
  canMoveUp,
  canMoveDown,
  canRemove,
  onMove,
  onRemove,
}: Props) {
  const row = useWatch({ control: form.control, name: `steps.${index}` });

  const hasProject = row.projectId !== "" && row.projectId !== NO_PROJECT;
  const scriptsQuery = useGetProjectScripts(hasProject ? row.projectId : "");
  const workspaces = scriptsQuery.data?.workspaces ?? [];
  const showsWorkspace = workspaces.length > 1;

  const scriptOptions: TOption[] = [
    ...workspaces.flatMap((workspace) =>
      workspace.scripts.map((script) => ({
        value: scriptTarget(workspace.path, script.name),
        label: showsWorkspace && workspace.path !== "." ? `${workspace.path} › ${script.name}` : script.name,
      })),
    ),
    { value: CUSTOM_COMMAND, label: "Custom command" },
  ];

  return (
    <li className="border-border bg-card grid gap-3 rounded-lg border p-3 md:grid-cols-[2rem_minmax(0,12rem)_minmax(0,14rem)_minmax(0,1fr)_auto] md:items-start">
      <span className="text-muted-foreground pt-2 text-sm tabular-nums">{index + 1}.</span>

      <Controller
        name={`steps.${index}.projectId`}
        control={form.control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid} className="gap-1">
            <Select
              items={[{ value: NO_PROJECT, label: "(no project)" }, ...projectOptions]}
              value={field.value}
              onValueChange={(value) => {
                form.setValue(`steps.${index}.projectId`, value ?? "", { shouldValidate: true });
                form.setValue(`steps.${index}.target`, "");
                form.setValue(`steps.${index}.cwd`, "");
              }}
            >
              <SelectTrigger
                className="w-full"
                aria-label={`Row ${index + 1} project`}
                aria-invalid={fieldState.invalid}
              >
                <SelectValue placeholder="Project" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_PROJECT}>(no project)</SelectItem>
                <SelectSeparator />
                {projectOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      {hasProject ? (
        <Controller
          name={`steps.${index}.target`}
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid} className="gap-1">
              <Select items={scriptOptions} value={field.value} onValueChange={(value) => field.onChange(value ?? "")}>
                <SelectTrigger
                  className="w-full"
                  aria-label={`Row ${index + 1} script`}
                  aria-invalid={fieldState.invalid}
                  disabled={scriptsQuery.isPending}
                >
                  <SelectValue placeholder={scriptsQuery.isPending ? "Loading scripts..." : "Script"} />
                </SelectTrigger>
                <SelectContent>
                  {workspaces.map((workspace) => (
                    <SelectGroup key={workspace.path}>
                      {showsWorkspace && <SelectLabel>{workspace.path === "." ? "root" : workspace.path}</SelectLabel>}
                      {workspace.scripts.map((script) => (
                        <SelectItem key={script.name} value={scriptTarget(workspace.path, script.name)}>
                          {script.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                  {workspaces.length > 0 && <SelectSeparator />}
                  <SelectItem value={CUSTOM_COMMAND}>Custom command</SelectItem>
                </SelectContent>
              </Select>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
      ) : (
        <p className="text-muted-foreground pt-2 text-sm">
          {row.projectId === NO_PROJECT ? "Custom command" : "Pick a project first"}
        </p>
      )}

      <div className="space-y-2">
        {isCustomRow(row) && (
          <div className="space-y-1">
            <Controller
              name={`steps.${index}.command`}
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid} className="gap-1">
                  <Input
                    {...field}
                    placeholder="e.g. npx prisma studio"
                    className="font-mono"
                    aria-label={`Row ${index + 1} command`}
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
            <Controller
              name={`steps.${index}.runIn`}
              control={form.control}
              render={({ field }) => (
                <Select items={RUN_IN_OPTIONS} value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger size="sm" className="w-fit text-xs" aria-label={`Row ${index + 1} runs`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {RUN_IN_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        )}
        {row.projectId === NO_PROJECT && <FolderField form={form} index={index} />}
      </div>

      <div className="flex gap-1 md:pt-0.5">
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          aria-label="Move up"
          disabledReason={!canMoveUp && "This is already the first row"}
          onClick={() => onMove(index - 1)}
        >
          <ArrowUp className="size-4" />
        </Button>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          aria-label="Move down"
          disabledReason={!canMoveDown && "This is already the last row"}
          onClick={() => onMove(index + 1)}
        >
          <ArrowDown className="size-4" />
        </Button>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          className="text-muted-foreground hover:text-destructive"
          aria-label="Remove row"
          disabledReason={!canRemove && "A workflow needs at least one row"}
          onClick={onRemove}
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
    </li>
  );
}

function FolderField({ form, index }: Pick<Props, "form" | "index">) {
  const browseController = useRef<AbortController | null>(null);

  return (
    <div className="flex gap-2">
      <Controller
        name={`steps.${index}.cwd`}
        control={form.control}
        render={({ field }) => (
          <Input
            {...field}
            placeholder="Runs in your home folder"
            className="font-mono text-xs"
            aria-label={`Row ${index + 1} folder`}
          />
        )}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={async () => {
          browseController.current?.abort();
          const controller = new AbortController();
          browseController.current = controller;

          try {
            const folder = await selectProjectFolder(controller.signal);
            if (folder) form.setValue(`steps.${index}.cwd`, folder, { shouldDirty: true });
          } catch (error) {
            if (controller.signal.aborted) return;
            toast.add({
              title: "Couldn't open the folder picker",
              description: describeApiError(error, ""),
              type: "error",
            });
          }
        }}
      >
        <FolderOpen className="size-4" />
        Browse
      </Button>
    </div>
  );
}

export default WorkflowRowFields;
