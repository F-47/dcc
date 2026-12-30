import { FolderOpen } from "lucide-react";
import { AI_TOOL_NAMES, type TAiToolId, type TSkill, type TSkillUsageReport } from "@deveye/shared";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/components/ui/toast";
import { useAiChoice } from "@/hooks/use-ai-choice";
import { useOpenSkillFolder } from "@/services/ai/ai";
import { describeApiError } from "@/services/api/axios";
import { describeSkillUsage, findSkillUsage } from "./skill-usage-label";

type Props = {
  skill: TSkill;
  projectId?: string;
  usage: TSkillUsageReport | undefined;
};

function SkillDetails({ skill, projectId, usage }: Props) {
  const { installedTools } = useAiChoice("general");
  const openFolderMutation = useOpenSkillFolder(projectId);
  const skillUsage = findSkillUsage(skill, usage);
  const links = skill.locations.filter((location) => location !== skill.path);

  const openFolder = () =>
    openFolderMutation.mutate(skill.id, {
      onError: (error) =>
        toast.add({
          title: "Couldn't open the folder",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return (
    <dl className="bg-card space-y-4 rounded-xl border p-4 text-sm">
      <div className="space-y-1">
        <dt className="text-muted-foreground text-xs">Used</dt>
        <dd>{usage ? describeSkillUsage(skillUsage) : "Counting…"}</dd>
        {skillUsage && (
          <dd className="text-muted-foreground text-xs">
            {Object.entries(skillUsage.byTool)
              .map(([id, count]) => `${AI_TOOL_NAMES[id as TAiToolId]} ${count}`)
              .join(" · ")}
          </dd>
        )}
      </div>
      <div className="space-y-1">
        <dt className="text-muted-foreground text-xs">Tools</dt>
        <dd className="flex flex-wrap gap-1">
          {installedTools.length === 0 && !skill.synced && "No AI tool installed"}
          {skill.tools
            .filter((id) => installedTools.includes(id))
            .map((id) => (
              <Badge key={id} variant="outline">
                {AI_TOOL_NAMES[id]}
              </Badge>
            ))}
          {skill.synced && <Badge variant="outline">claude.ai</Badge>}
        </dd>
      </div>
      <div className="space-y-1">
        <dt className="text-muted-foreground text-xs">Folder</dt>
        <dd>
          <button
            type="button"
            onClick={openFolder}
            title="Open in your file manager"
            className="hover:text-primary inline-flex items-start gap-1.5 text-left font-mono text-xs break-all hover:underline"
          >
            <FolderOpen className="mt-px size-3.5 shrink-0" />
            {skill.path}
          </button>
        </dd>
      </div>
      {links.length > 0 && (
        <div className="space-y-1">
          <dt className="text-muted-foreground text-xs">Linked from</dt>
          {links.map((location) => (
            <dd key={location} className="font-mono text-xs break-all">
              {location}
            </dd>
          ))}
        </div>
      )}
    </dl>
  );
}

export default SkillDetails;
