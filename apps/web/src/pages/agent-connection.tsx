type Props = {
  onRetry: () => void;
  isRetrying: boolean;
};

function AgentConnection({ onRetry, isRetrying }: Props) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold">Can't reach your dcc Agent</h1>
        <p className="mt-2 text-sm text-gray-500">Make sure the agent is running on your computer, then try again.</p>
        <button
          onClick={onRetry}
          disabled={isRetrying}
          className="mt-6 rounded-lg bg-gray-900 px-5 py-3 text-sm font-medium text-white disabled:opacity-50"
        >
          {isRetrying ? "Trying again..." : "Retry connection"}
        </button>
      </div>
    </main>
  );
}

export default AgentConnection;
