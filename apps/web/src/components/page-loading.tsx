type Props = {
  label: string;
};

function PageLoading({ label }: Props) {
  return (
    <p role="status" className="text-muted-foreground p-8 text-sm">
      {label}
    </p>
  );
}

export default PageLoading;
