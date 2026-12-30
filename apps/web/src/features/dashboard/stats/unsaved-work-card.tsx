import { CloudOff } from "lucide-react";
import type { TStats, TUnsavedProject } from "@deveye/shared";
import { pluralize } from "@/utils/pluralize";
import StatCard from "./stat-card";
import StatList from "./stat-list";

type Props = {
  unsaved: TStats["unsaved"];
};

function describeUnsaved({ changedFiles, unpushedCommits }: TUnsavedProject) {
  const parts = [
    changedFiles > 0 && pluralize(changedFiles, "changed file"),
    unpushedCommits > 0 && pluralize(unpushedCommits, "unpushed commit"),
  ];

  return parts.filter(Boolean).join(" · ");
}

function UnsavedWorkCard({ unsaved }: Props) {
  const rows = unsaved.items.map((project) => ({
    key: project.projectId,
    to: `/projects/${project.projectId}/git/changes`,
    title: project.name,
    detail: describeUnsaved(project),
  }));

  return (
    <StatCard title="Not saved anywhere" icon={CloudOff} className="lg:col-span-2">
      <StatList rows={rows} total={unsaved.total} empty="Everything is committed and pushed 🎉" />
    </StatCard>
  );
}

export default UnsavedWorkCard;
