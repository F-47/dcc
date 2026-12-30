import type { UseQueryResult } from "@tanstack/react-query";
import { ArrowLeftRight, Check, ExternalLink } from "lucide-react";
import { Link } from "react-router";
import type { TRegistrySkill, TRegistrySource, TSkill } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import { pluralize } from "@/utils/pluralize";
import { skillPageUrl } from "../skill-url";
import { missingTools, toolNames } from "./skill-sync-label";

type Props = {
  skill: TRegistrySkill;
  live: UseQueryResult<TRegistrySource | null>;
  local: TSkill | undefined;
  projectId?: string;
  busy: boolean;
  installing: boolean;
  linking: boolean;
  gone: boolean;
  onInstall: (source: TRegistrySource) => void;
  onLink: (local: TSkill) => void;
};

const installCount = new Intl.NumberFormat(undefined, { notation: "compact" });

function RegistrySkillRow({
  skill,
  live,
  local,
  projectId,
  busy,
  installing,
  linking,
  gone,
  onInstall,
  onLink,
}: Props) {
  if (live.data === null) return null;

  const source = live.data ?? skill.sources[0];
  const otherSources = skill.sources.length - 1;
  const missing = local ? missingTools(local) : [];

  return (
    <li className="flex items-center gap-3 px-3 py-2">
      <div className="min-w-0 flex-1">
        <a
          href={source.url}
          target="_blank"
          rel="noreferrer"
          className="hover:text-primary inline-flex items-center gap-1 font-medium hover:underline"
        >
          {skill.name}
          <ExternalLink className="size-3" />
        </a>
        <p className="text-muted-foreground truncate text-xs">
          {source.source} · {installCount.format(source.installs)} installs
          {otherSources > 0 && ` · also in ${pluralize(otherSources, "other repo")}`}
        </p>
      </div>
      {gone ? (
        <span className="text-muted-foreground text-xs">No longer in its repo</span>
      ) : local && missing.length > 0 ? (
        <Button
          size="sm"
          variant="outline"
          onClick={() => onLink(local)}
          disabled={busy}
          title="Already installed. Link it so every tool can use it."
        >
          <ArrowLeftRight className="size-4" />
          {linking ? "Linking…" : `Link to ${toolNames(missing)}`}
        </Button>
      ) : local ? (
        <Button
          size="sm"
          variant="ghost"
          nativeButton={false}
          render={<Link to={skillPageUrl(local.id, projectId)} />}
          title="Already installed for every tool. Open its page."
        >
          <Check className="size-4" />
          Installed
        </Button>
      ) : live.isPending ? (
        <Button size="sm" variant="outline" disabled title="Checking the skill is still in its repo">
          Checking…
        </Button>
      ) : (
        <Button size="sm" variant="outline" onClick={() => onInstall(source)} disabled={busy}>
          {installing ? "Installing…" : "Install"}
        </Button>
      )}
    </li>
  );
}

export default RegistrySkillRow;
