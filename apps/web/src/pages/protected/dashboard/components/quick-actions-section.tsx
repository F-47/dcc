import { Card, CardContent } from "@/components/ui/card";
import { Code2, FolderPlus, Terminal } from "lucide-react";

type Props = {
  setIsOpen: (isOpen: boolean) => void;
};

function QuickActionsSection({ setIsOpen }: Props) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Quick actions</h2>
        <p className="text-muted-foreground text-sm">Jump straight into your workflow.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="hover:bg-muted/50 cursor-pointer transition-colors" onClick={() => setIsOpen(true)}>
          <CardContent className="flex items-center gap-4 p-5">
            <FolderPlus className="text-muted-foreground size-6" />
            <div>
              <p className="font-medium">Add project</p>
              <p className="text-muted-foreground text-xs">Register a local project</p>
            </div>
          </CardContent>
        </Card>

        <Card className="hover:bg-muted/50 transition-colors">
          <CardContent className="flex items-center gap-4 p-5">
            <Terminal className="text-muted-foreground size-6" />
            <div>
              <p className="font-medium">New terminal</p>
              <p className="text-muted-foreground text-xs">Start a terminal session</p>
            </div>
          </CardContent>
        </Card>

        <Card className="hover:bg-muted/50 transition-colors">
          <CardContent className="flex items-center gap-4 p-5">
            <Code2 className="text-muted-foreground size-6" />
            <div>
              <p className="font-medium">Workspace settings</p>
              <p className="text-muted-foreground text-xs">Configure your environment</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}

export default QuickActionsSection;
