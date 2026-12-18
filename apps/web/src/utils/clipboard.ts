import { toast } from "@/components/ui/toast";

export async function copyText(text: string, copiedTitle: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.add({ title: copiedTitle, type: "success" });
  } catch {
    toast.add({ title: "Couldn't copy", description: "Select the text and copy it yourself.", type: "error" });
  }
}
