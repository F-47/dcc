import { FileKey2 } from "lucide-react";
import { Link } from "react-router";
import type { TEnvFile } from "@deveye/shared";
import { toCodeUrl } from "@/utils/code-url";
import { pluralize } from "@/utils/pluralize";
import EnvKeyRow from "./env-key-row";

type Props = {
  projectId: string;
  file: TEnvFile;
};

function EnvFileSection({ projectId, file }: Props) {
  const hasRows = file.keys.length + file.missingKeys.length > 0;

  return (
    <section aria-labelledby={`env-${file.path}`} className="bg-card overflow-hidden rounded-xl border">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b px-5 py-3">
        <h2 id={`env-${file.path}`} className="flex items-center gap-2 font-mono text-sm font-semibold">
          <FileKey2 className="text-muted-foreground size-4" aria-hidden />
          {file.path}
        </h2>
        <p className="text-muted-foreground text-xs">
          {pluralize(file.keys.length, "key")}
          {file.missingKeys.length > 0 && (
            <span className="text-warning font-medium"> · {file.missingKeys.length} missing</span>
          )}
          {" · "}
          {file.examplePath ? (
            <>
              checked against{" "}
              <Link
                to={toCodeUrl(projectId, file.examplePath)}
                className="hover:text-foreground font-mono underline underline-offset-2"
              >
                {file.examplePath.split("/").at(-1)}
              </Link>
            </>
          ) : (
            "no .env.example to check against"
          )}
        </p>
      </header>

      {hasRows ? (
        <table className="w-full table-fixed">
          <colgroup>
            <col className="w-[34%]" />
            <col />
            <col className="w-32" />
          </colgroup>
          <thead className="sr-only">
            <tr className="text-muted-foreground border-b text-left text-xs font-medium tracking-widest uppercase">
              <th scope="col" className="py-2 pr-4 pl-5 font-medium">
                Key
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">
                Value
              </th>
              <th scope="col" className="py-2 pr-5 font-medium">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-border divide-y">
            {file.keys.map(({ key, isEmpty }) => (
              <EnvKeyRow
                key={key}
                projectId={projectId}
                path={file.path}
                name={key}
                status={isEmpty ? "empty" : "set"}
              />
            ))}
            {file.missingKeys.map((key) => (
              <EnvKeyRow key={key} projectId={projectId} path={file.path} name={key} status="missing" />
            ))}
          </tbody>
        </table>
      ) : (
        <p className="text-muted-foreground px-5 py-4 text-sm">This file has no keys yet.</p>
      )}
    </section>
  );
}

export default EnvFileSection;
