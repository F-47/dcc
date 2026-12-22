import { Copy, FileKey2 } from "lucide-react";
import { useState } from "react";
import { useParams } from "react-router";
import type { TEnvFile } from "@dcc/shared";
import PageIntro from "@/components/page-intro";
import EmptyState from "@/components/states/empty-state";
import QueryFallback from "@/components/states/query-fallback";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import EnvFileSection from "@/features/env-files/env-file-section";
import { describeApiError } from "@/services/api/axios";
import { getEnvFileText, useGetEnvFiles } from "@/services/projects/env-files";
import { copyText } from "@/utils/clipboard";
import { pluralize } from "@/utils/pluralize";

async function readAllEnvFiles(projectId: string, files: TEnvFile[]) {
  const texts = await Promise.all(files.map(({ path }) => getEnvFileText(projectId, path)));
  return files.map(({ path }, index) => `# ${path}\n${texts[index].trimEnd()}\n`).join("\n");
}

function EnvSummary({ files }: { files: TEnvFile[] }) {
  const keyCount = files.reduce((total, file) => total + file.keys.length, 0);
  const missingCount = files.reduce((total, file) => total + file.missingKeys.length, 0);

  return (
    <p className="text-muted-foreground text-sm tabular-nums">
      {pluralize(files.length, "file")} · {pluralize(keyCount, "key")}
      {missingCount > 0 && <span className="text-warning font-medium"> · {missingCount} missing</span>}
    </p>
  );
}

function EnvironmentPage() {
  const { projectId = "" } = useParams();
  const envFilesQuery = useGetEnvFiles(projectId);
  const files = envFilesQuery.data;
  const [isCopying, setIsCopying] = useState(false);

  const handleCopyAll = async (envFiles: TEnvFile[]) => {
    setIsCopying(true);
    try {
      await copyText(await readAllEnvFiles(projectId, envFiles), "Copied all .env files");
    } catch (error) {
      toast.add({
        title: "Couldn't read the .env files",
        description: describeApiError(error, "Something went wrong"),
        type: "error",
      });
    } finally {
      setIsCopying(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <PageIntro
          icon={FileKey2}
          category="Project"
          title="Environment"
          description="The project's .env files. Values stay hidden until you show them."
        />
        {files && files.length > 0 && (
          <div className="flex items-center gap-4">
            <EnvSummary files={files} />
            <Button variant="outline" onClick={() => handleCopyAll(files)} disabled={isCopying}>
              <Copy className="size-4" />
              {isCopying ? "Copying..." : "Copy all"}
            </Button>
          </div>
        )}
      </div>

      {!files ? (
        <QueryFallback
          query={envFilesQuery}
          loadingLabel="Loading .env files..."
          errorTitle="Couldn't load the .env files"
        />
      ) : files.length === 0 ? (
        <EmptyState
          icon={FileKey2}
          title="No .env files"
          description="No .env files were found in the project folder or its packages."
        />
      ) : (
        <div className="space-y-4">
          {files.map((file) => (
            <EnvFileSection key={file.path} projectId={projectId} file={file} />
          ))}
        </div>
      )}
    </div>
  );
}

export default EnvironmentPage;
