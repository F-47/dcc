import { Skeleton } from "@/components/ui/skeleton";
import { describeApiError } from "@/services/api/axios";
import { useGetImageUrl } from "@/services/projects/files";

type Props = {
  projectId: string;
  path: string;
};

function ImagePreview({ projectId, path }: Props) {
  const { data: url, isError, error } = useGetImageUrl(projectId, path);

  if (isError) {
    return <p className="text-destructive p-6 text-sm">{describeApiError(error, "Couldn't load this image.")}</p>;
  }

  if (!url) return <Skeleton className="m-6 size-48 rounded-lg" />;

  return (
    <div className="flex justify-center p-6">
      <img
        src={url}
        alt={path}
        className="max-h-[70vh] max-w-full rounded-md bg-[repeating-conic-gradient(var(--muted)_0_25%,transparent_0_50%)] bg-size-[16px_16px] object-contain"
      />
    </div>
  );
}

export default ImagePreview;
