import { GitBranch, GitPullRequest, Globe, type LucideIcon } from "lucide-react";
import type { TProjectWebLinks } from "@deveye/shared";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";

type Props = {
  links: TProjectWebLinks;
};

function WebLinkItems({ links }: Props) {
  return (
    <>
      <WebLinkItem href={links.repository} icon={Globe} label={`Open on ${links.siteName}`} />
      {links.branch && <WebLinkItem href={links.branch} icon={GitBranch} label={`Open branch on ${links.siteName}`} />}
      {links.mergeRequest && (
        <WebLinkItem href={links.mergeRequest.url} icon={GitPullRequest} label={links.mergeRequest.label} />
      )}
    </>
  );
}

function WebLinkItem({ href, icon: Icon, label }: { href: string; icon: LucideIcon; label: string }) {
  return (
    <DropdownMenuItem render={<a href={href} target="_blank" rel="noreferrer" />}>
      <Icon className="size-4" />
      {label}
    </DropdownMenuItem>
  );
}

export default WebLinkItems;
