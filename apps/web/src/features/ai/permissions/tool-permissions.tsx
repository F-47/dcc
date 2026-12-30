import { cn } from "cn";
import { AI_TOOL_NAMES, type TAiPermissions, type TPermissionSetting } from "@deveye/shared";
import AiToolIcon from "../tools/ai-tool-icon";
import PermissionRules from "./permission-rules";
import PermissionSource from "./permission-source";
import type { TPermissionTool, TSettingRow } from "./permission-tools";

type Props = {
  config: TPermissionTool;
  permissions: TAiPermissions;
};

function SettingLine({ row, settings }: { row: TSettingRow; settings: TPermissionSetting[] }) {
  if (settings.length === 0 && !row.unset) return null;

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      <span className="text-muted-foreground">{row.label}:</span>
      {settings.length === 0 && <span>{row.unset}</span>}
      {settings.map((setting) => (
        <span key={setting.configPath} className={cn("flex items-center gap-2", setting.waitsForTrust && "opacity-60")}>
          <span>{row.values?.[setting.value] ?? setting.value}</span>
          <PermissionSource source={setting} />
        </span>
      ))}
    </div>
  );
}

function ToolPermissions({ config, permissions }: Props) {
  const { tool } = config;
  const settings = permissions.settings.filter((setting) => setting.tool === tool);
  const rules = permissions.rules.filter((rule) => rule.tool === tool);
  const hooks = permissions.hooks.filter((hook) => hook.tool === tool);

  return (
    <section className="space-y-5 rounded-xl border p-4">
      <h3 className="flex items-center gap-2 font-semibold">
        <AiToolIcon tool={tool} />
        {AI_TOOL_NAMES[tool]}
      </h3>

      {config.settings.length > 0 && (
        <div className="space-y-1.5">
          {config.settings.map((row) => (
            <SettingLine
              key={row.setting}
              row={row}
              settings={settings.filter((setting) => setting.setting === row.setting)}
            />
          ))}
        </div>
      )}

      <div className="space-y-2">
        <p className="text-muted-foreground text-xs">{config.rulesNote}</p>
        <PermissionRules rules={rules} inOrder={config.rulesInOrder} />
      </div>

      {config.hasHooks && (
        <div className="space-y-2">
          <p className="text-sm font-medium">Hooks</p>
          {config.hooksNote && hooks.length > 0 && <p className="text-muted-foreground text-xs">{config.hooksNote}</p>}
          {hooks.length === 0 ? (
            <p className="text-muted-foreground text-sm">No hooks.</p>
          ) : (
            <ul className="space-y-1.5">
              {hooks.map((hook, index) => (
                <li
                  key={`${hook.configPath}:${index}`}
                  className={cn("flex flex-wrap items-center gap-2 text-sm", hook.waitsForTrust && "opacity-60")}
                >
                  <span className="font-medium">{hook.event}</span>
                  <span className="text-muted-foreground">{hook.matcher ? `on ${hook.matcher}` : "on every tool"}</span>
                  <code
                    className="text-muted-foreground min-w-0 flex-1 truncate font-mono text-xs"
                    title={hook.target || hook.type}
                  >
                    {hook.target || hook.type}
                  </code>
                  <PermissionSource source={hook} />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

export default ToolPermissions;
