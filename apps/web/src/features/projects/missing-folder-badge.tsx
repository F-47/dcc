import { TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";

function MissingFolderBadge() {
  return (
    <Badge variant="outline" className="border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400">
      <TriangleAlert className="size-3" />
      Folder missing
    </Badge>
  );
}

export default MissingFolderBadge;
