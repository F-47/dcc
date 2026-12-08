import { Copy } from "lucide-react";
import { toast } from "@/components/ui/toast";

type Props = {
  text: string;
  copiedTitle: string;
};

function CopyTextButton({ text, copiedTitle }: Props) {
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.add({ title: copiedTitle, type: "success" });
    } catch {
      toast.add({ title: "Couldn't copy", description: "Select the text and copy it yourself.", type: "error" });
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title="Copy"
      className="border-border bg-muted/50 hover:bg-muted text-foreground inline-flex max-w-full min-w-0 items-center gap-2 rounded-md border px-2 py-1 font-mono text-xs"
    >
      <span className="truncate">{text}</span>
      <Copy className="text-muted-foreground size-3 shrink-0" />
    </button>
  );
}

export default CopyTextButton;
