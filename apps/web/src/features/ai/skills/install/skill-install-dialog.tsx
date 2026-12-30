import { Download, Search } from "lucide-react";
import { useState } from "react";
import type { TRegistrySource, TSkill } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { useAiChoice } from "@/hooks/use-ai-choice";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useInstallSkill, useLiveRegistrySources, useSearchSkillRegistry, useSyncSkills } from "@/services/ai/ai";
import { describeApiError, type ApiError } from "@/services/api/axios";
import RegistrySkillRow from "./registry-skill-row";
import { describeSyncResult } from "./skill-sync-label";

type Props = {
  installed: TSkill[];
  projectId?: string;
};

function SkillInstallDialog({ installed, projectId }: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const query = useDebouncedValue(search.trim(), 400);
  const searchQuery = useSearchSkillRegistry(open ? query : "");
  const results = searchQuery.data ?? [];
  const liveQueries = useLiveRegistrySources(results);
  const allGone = results.length > 0 && liveQueries.every((live) => live.data === null);
  const installMutation = useInstallSkill(projectId);
  const syncMutation = useSyncSkills(projectId);
  const { installedTools } = useAiChoice("general");
  const busy = installMutation.isPending || syncMutation.isPending;

  const findInstalled = (name: string) => installed.find((skill) => skill.name.toLowerCase() === name.toLowerCase());

  const link = (skill: TSkill) =>
    syncMutation.mutate(skill.id, {
      onSuccess: (result) =>
        toast.add({ title: `Linked ${skill.name}`, description: describeSyncResult(result), type: "success" }),
      onError: (error) =>
        toast.add({
          title: `Couldn't link ${skill.name}`,
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  // Awaited, because mutate's own callbacks are skipped when the user leaves the page.
  const install = async (name: string, source: TRegistrySource) => {
    const id = `install-skill-${name}`;

    toast.add({
      id,
      title: `Installing ${name}`,
      description: "You can close this window. You'll get a message here when it's done.",
      type: "loading",
    });

    try {
      const result = await installMutation.mutateAsync({ source: source.source, skill: name });

      toast.add({
        id,
        title: `Installed ${result.name}`,
        description:
          result.securityWarning ??
          (installedTools.length > 0
            ? "All your AI tools can use it now."
            : "It's ready for when you install an AI tool."),
        type: result.securityWarning ? "warning" : "success",
      });
    } catch (error) {
      if ((error as Partial<ApiError>).status === 404) {
        setGone((ids) => new Set(ids).add(source.id));
      }

      toast.add({
        id,
        title: `Couldn't install ${name}`,
        description: describeApiError(error, "Something went wrong"),
        type: "error",
      });
    }
  };

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        <Download className="size-4" />
        Install skills
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Install skills</DialogTitle>
            <DialogDescription>
              Search the skills.sh registry and install a skill {projectId ? "into this project" : "for every project"}.
              All your AI tools get it. Check a skill's page before installing: skills can run scripts.
            </DialogDescription>
          </DialogHeader>

          <div className="relative">
            <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
            <Input
              autoFocus
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="react, testing, docker…"
              className="pl-8"
            />
          </div>

          <div className="max-h-96 min-h-24 overflow-auto">
            {query.length < 2 ? (
              <p className="text-muted-foreground p-4 text-center text-sm">Type at least 2 letters to search.</p>
            ) : searchQuery.isPending ? (
              <div className="space-y-2">
                <Skeleton className="h-12" />
                <Skeleton className="h-12" />
                <Skeleton className="h-12" />
              </div>
            ) : searchQuery.isError ? (
              <p className="text-destructive p-4 text-sm">{describeApiError(searchQuery.error, "Search failed")}</p>
            ) : results.length === 0 || allGone ? (
              <p className="text-muted-foreground p-4 text-center text-sm">No skills found.</p>
            ) : (
              <ul className="divide-border divide-y rounded-lg border">
                {results.map((skill, index) => {
                  const live = liveQueries[index];
                  const local = findInstalled(skill.name);

                  return (
                    <RegistrySkillRow
                      key={skill.name}
                      skill={skill}
                      live={live}
                      local={local}
                      projectId={projectId}
                      busy={busy}
                      installing={installMutation.isPending && installMutation.variables.skill === skill.name}
                      linking={syncMutation.isPending && syncMutation.variables === local?.id}
                      gone={live.data ? gone.has(live.data.id) : false}
                      onInstall={(source) => void install(skill.name, source)}
                      onLink={link}
                    />
                  );
                })}
              </ul>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default SkillInstallDialog;
