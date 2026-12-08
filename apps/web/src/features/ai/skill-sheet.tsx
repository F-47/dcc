import { ArrowLeftRight, FolderOpen } from "lucide-react";
import { AI_TOOL_NAMES, type TSkill, type TSkillUsageReport } from "@dcc/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { useGetSkill, useOpenSkillFolder, useSyncSkills } from "@/services/ai";
import { describeApiError } from "@/services/axios";
import SkillRemoveButton from "./skill-remove-button";
import { describeSyncResult, missingTools, toolNames } from "./skill-sync-label";
import SkillText from "./skill-text";
import { describeSkillUsage, findSkillUsage } from "./skill-usage-label";

type Props = {
  skill: TSkill | null;
  projectId?: string;
  usage: TSkillUsageReport | undefined;
  onClose: () => void;
};

function SkillSheet({ skill, projectId, usage, onClose }: Props) {
  const skillQuery = useGetSkill(skill?.id ?? null, projectId);
  const skillUsage = skill ? findSkillUsage(skill, usage) : null;
  const openFolderMutation = useOpenSkillFolder(projectId);
  const syncMutation = useSyncSkills(projectId);
  const missing = skill ? missingTools(skill) : [];

  const syncOne = (skillId: string) =>
    syncMutation.mutate(skillId, {
      onSuccess: (result) => {
        onClose();
        toast.add({ title: "Skill synced", description: describeSyncResult(result), type: "success" });
      },
      onError: (error) =>
        toast.add({
          title: "Couldn't sync this skill",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  const openFolder = (skillId: string) =>
    openFolderMutation.mutate(skillId, {
      onError: (error) =>
        toast.add({
          title: "Couldn't open the folder",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return (
    <Sheet open={skill !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full gap-0 data-[side=right]:sm:max-w-2xl">
        {skill && (
          <>
            <SheetHeader className="border-b pr-12">
              <SheetTitle>{skill.name}</SheetTitle>
              {skill.description && <SheetDescription>{skill.description}</SheetDescription>}
              <div className="flex flex-wrap items-center gap-2 pt-2">
                {missing.length > 0 && (
                  <Button size="sm" onClick={() => syncOne(skill.id)} disabled={syncMutation.isPending}>
                    <ArrowLeftRight className="size-4" />
                    Make available to {toolNames(missing)}
                  </Button>
                )}
                <SkillRemoveButton skill={skill} projectId={projectId} onRemoved={onClose} />
              </div>
            </SheetHeader>

            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 border-b p-4 text-xs">
              <dt className="text-muted-foreground">Used</dt>
              <dd>
                {usage ? describeSkillUsage(skillUsage) : "Counting…"}
                {skillUsage &&
                  ` (${Object.entries(skillUsage.byTool)
                    .map(([id, count]) => `${AI_TOOL_NAMES[id as keyof typeof AI_TOOL_NAMES]} ${count}`)
                    .join(" · ")})`}
              </dd>
              <dt className="text-muted-foreground">Tools</dt>
              <dd className="flex flex-wrap gap-1">
                {skill.tools.map((id) => (
                  <Badge key={id} variant="outline">
                    {AI_TOOL_NAMES[id]}
                  </Badge>
                ))}
              </dd>
              <dt className="text-muted-foreground">Folder</dt>
              <dd>
                <button
                  type="button"
                  onClick={() => openFolder(skill.id)}
                  title="Open in your file manager"
                  className="hover:text-primary inline-flex items-start gap-1.5 text-left font-mono break-all hover:underline"
                >
                  <FolderOpen className="mt-px size-3.5 shrink-0" />
                  {skill.path}
                </button>
              </dd>
              {skill.locations.some((location) => location !== skill.path) && (
                <>
                  <dt className="text-muted-foreground">Linked from</dt>
                  <dd className="font-mono break-all">
                    {skill.locations.filter((location) => location !== skill.path).join("\n")}
                  </dd>
                </>
              )}
            </dl>

            <div className="min-h-0 flex-1 overflow-auto">
              {skillQuery.isPending ? (
                <div className="space-y-2 p-4">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-4 w-3/4" />
                </div>
              ) : skillQuery.isError ? (
                <p className="text-destructive p-4 text-sm">Couldn't read this skill's SKILL.md.</p>
              ) : (
                <SkillText text={skillQuery.data.content} />
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

export default SkillSheet;
