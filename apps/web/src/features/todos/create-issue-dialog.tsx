import type { TGetTodo } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { useCreateTodoIssue } from "@/services/todos";

type Props = {
  projectId: string;
  todo: TGetTodo | null;
  onClose: () => void;
};

function CreateIssueDialog({ projectId, todo, onClose }: Props) {
  const createMutation = useCreateTodoIssue(projectId);

  const handleCreate = () => {
    if (!todo) return;

    createMutation.mutate(todo.id, {
      onSuccess: () => {
        toast.add({ title: "Issue created", description: `"${todo.title}" is now linked to it.`, type: "success" });
        onClose();
      },
      onError: (error) =>
        toast.add({
          title: "Couldn't create the issue",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });
  };

  return (
    <Dialog open={Boolean(todo)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create an issue?</DialogTitle>
          <DialogDescription>
            This adds "{todo?.title}" to the project's GitHub or GitLab repository and assigns it to you. Everyone with
            access to the repository can see its title and description.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={createMutation.isPending} onClick={handleCreate}>
            {createMutation.isPending ? "Creating..." : "Create issue"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default CreateIssueDialog;
