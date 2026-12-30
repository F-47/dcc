import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { AI_TOOL_IDS, AI_TOOL_NAMES, type TAiToolId, type TSkill, type TSkillUsageReport } from "@deveye/shared";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAiChoice } from "@/hooks/use-ai-choice";
import AiToolIcon from "../tools/ai-tool-icon";
import { skillPageUrl } from "./skill-url";
import { describeSkillUsage, findSkillUsage } from "./skill-usage-label";

type Props = {
  skills: TSkill[];
  projectId?: string;
  usage: TSkillUsageReport | undefined;
};

const ALL_TOOLS = "all";

const TOOL_OPTIONS = [
  { value: ALL_TOOLS, label: "All tools" },
  ...AI_TOOL_IDS.map((id) => ({ value: id, label: AI_TOOL_NAMES[id] })),
];

function SkillsTable({ skills, projectId, usage }: Props) {
  const { installedTools } = useAiChoice("general");
  const [search, setSearch] = useState("");
  const [tool, setTool] = useState<TAiToolId | typeof ALL_TOOLS>(ALL_TOOLS);
  const [unusedOnly, setUnusedOnly] = useState(false);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();

    return skills.filter(
      (skill) =>
        (!query ||
          skill.name.toLowerCase().includes(query) ||
          (skill.description?.toLowerCase().includes(query) ?? false)) &&
        (tool === ALL_TOOLS || skill.tools.includes(tool)) &&
        (!unusedOnly || !findSkillUsage(skill, usage)),
    );
  }, [skills, usage, search, tool, unusedOnly]);

  const unusedCount = skills.filter((skill) => !findSkillUsage(skill, usage)).length;

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search skills"
            className="pl-8"
          />
        </div>
        <Select items={TOOL_OPTIONS} value={tool} onValueChange={(value) => setTool(value as typeof tool)}>
          <SelectTrigger className="sm:w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {TOOL_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <label className="flex items-center gap-2 text-sm whitespace-nowrap">
          <Input type="checkbox" checked={unusedOnly} onChange={(event) => setUnusedOnly(event.target.checked)} />
          Unused only ({unusedCount})
        </label>
      </div>

      {visible.length === 0 ? (
        <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">
          No skills match.
        </p>
      ) : (
        <ul className="divide-border divide-y rounded-lg border">
          {visible.map((skill) => {
            const skillUsage = findSkillUsage(skill, usage);

            return (
              <li key={skill.id}>
                <Link
                  to={skillPageUrl(skill.id, projectId)}
                  className="hover:bg-muted/50 flex w-full flex-col gap-1.5 px-4 py-3 text-left sm:flex-row sm:items-center sm:gap-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{skill.name}</span>
                      {skill.synced && <Badge variant="outline">claude.ai</Badge>}
                      {usage && !skillUsage && <Badge variant="secondary">Unused</Badge>}
                    </div>
                    {skill.description && (
                      <p className="text-muted-foreground line-clamp-1 text-xs">{skill.description}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {skill.tools
                      .filter((id) => installedTools.includes(id))
                      .map((id) => (
                        <AiToolIcon key={id} tool={id} />
                      ))}
                  </div>
                  <span className="text-muted-foreground shrink-0 text-xs sm:w-40 sm:text-right">
                    {usage ? describeSkillUsage(skillUsage) : "Counting…"}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default SkillsTable;
