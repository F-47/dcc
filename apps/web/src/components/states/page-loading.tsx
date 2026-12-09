import { Skeleton } from "../ui/skeleton";

type Props = {
  label: string;
};

function PageLoading({ label }: Props) {
  return (
    <div role="status" aria-label={label} className="space-y-8">
      <div className="space-y-1.5">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-5 w-full max-w-md" />
      </div>

      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-16 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}

export default PageLoading;
