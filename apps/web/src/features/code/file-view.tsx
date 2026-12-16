import { FileWarning } from "lucide-react";
import { useLocation, useNavigate } from "react-router";
import SectionError from "@/components/states/section-error";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetFileContent } from "@/services/projects/files";
import { extendLineRange, formatLineRange, parseLineRange, type TLineRange } from "@/utils/code-url";
import CodeLines from "./code-lines";
import ImagePreview from "./image-preview";

type Props = {
  projectId: string;
  path: string;
  markedLines: ReadonlySet<number>;
  onMarkLines: (range: TLineRange) => void;
};

const IMAGE_EXTENSIONS = /\.(avif|gif|ico|jpe?g|png|svg|webp)$/i;
const SKELETON_WIDTHS = ["w-1/2", "w-3/4", "w-2/3", "w-5/6", "w-1/3", "w-3/5"];

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;

  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function FileNotice({ message }: { message: string }) {
  return (
    <p className="text-muted-foreground flex items-center gap-2 p-6 text-sm">
      <FileWarning className="size-4" />
      {message}
    </p>
  );
}

function TextFile({ projectId, path, markedLines, onMarkLines }: Props) {
  const contentQuery = useGetFileContent(projectId, path);
  const { hash } = useLocation();
  const navigate = useNavigate();
  const selected = parseLineRange(hash);

  if (contentQuery.isPending) {
    return (
      <div className="space-y-2 p-6">
        {SKELETON_WIDTHS.map((width, index) => (
          <Skeleton key={index} className={`h-4 ${width}`} />
        ))}
      </div>
    );
  }

  if (contentQuery.isError) {
    return (
      <div className="p-6">
        <SectionError
          error={contentQuery.error}
          fallback="Couldn't open this file."
          onRetry={() => contentQuery.refetch()}
        />
      </div>
    );
  }

  const file = contentQuery.data;

  if (file.kind === "too-large")
    return <FileNotice message={`This file is too large to show (${formatSize(file.size)}).`} />;
  if (file.kind === "binary") return <FileNotice message={`Binary file, ${formatSize(file.size)}`} />;

  const selectLine = (line: number, extend: boolean) =>
    navigate({ hash: formatLineRange(extendLineRange(selected, line, extend)) }, { replace: true });

  const toggleMark = (line: number) => {
    const useSelection = !markedLines.has(line) && selected && line >= selected.start && line <= selected.end;
    onMarkLines(useSelection ? selected : { start: line, end: line });
  };

  return (
    <CodeLines
      text={file.text}
      path={file.path}
      selected={selected}
      onSelectLine={selectLine}
      markedLines={markedLines}
      onToggleMark={toggleMark}
    />
  );
}

function FileView({ projectId, path, markedLines, onMarkLines }: Props) {
  return IMAGE_EXTENSIONS.test(path) ? (
    <ImagePreview projectId={projectId} path={path} />
  ) : (
    <TextFile projectId={projectId} path={path} markedLines={markedLines} onMarkLines={onMarkLines} />
  );
}

export default FileView;
