import { Trash2 } from "lucide-react";
import { useState } from "react";
import type { TSkill } from "@deveye/shared";
import ConfirmRemoveDialog from "@/components/confirm-remove-dialog";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useRemoveSkill } from "@/services/ai/ai";
import { describeApiError } from "@/services/api/axios";

type Props = {
  skill: TSkill;
  projectId?: string;
  onRemoved: () => void;
};

function SkillRemoveButton({ skill, projectId, onRemoved }: Props) {
  const [confirming, setConfirming] = useState(false);
  const removeMutation = useRemoveSkill(projectId);
  const linkCount = skill.locations.filter((location) => location !== skill.path).length;

  if (skill.synced) {
    return <p className="text-muted-foreground text-xs">Synced from claude.ai. Remove it there to delete it.</p>;
  }

  const remove = () =>
    removeMutation.mutate(skill.id, {
      onSuccess: ({ trashedTo }) => {
        setConfirming(false);
        onRemoved();
        toast.add({
          title: `Deleted ${skill.name}`,
          description: trashedTo ? `Moved to ${trashedTo}` : "Removed its links.",
          type: "success",
        });
      },
      onError: (error) =>
        toast.add({
          title: "Couldn't delete this skill",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return (
    <>
      <Button variant="outline" size="sm" className="text-destructive" onClick={() => setConfirming(true)}>
        <Trash2 className="size-4" />
        Delete skill
      </Button>
      <ConfirmRemoveDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Delete ${skill.name}?`}
        body={`Your AI tools stop seeing it. The folder moves to a .trash folder next to it, so you can restore it by hand${
          linkCount > 0 ? `, and ${linkCount === 1 ? "its link is" : `its ${linkCount} links are`} removed` : ""
        }.`}
        confirmLabel="Delete"
        pending={removeMutation.isPending}
        onConfirm={remove}
      />
    </>
  );
}

export default SkillRemoveButton;
