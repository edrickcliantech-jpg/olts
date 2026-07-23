export default function UnauthorizedPage() {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-3 text-center">
      <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center">
        <span className="text-red-400 text-lg font-semibold">!</span>
      </div>
      <div>
        <h1 className="text-sm font-semibold text-[var(--foreground)]">No Access</h1>
        <p className="text-xs text-[var(--muted-foreground)]/70 mt-1">
          You don’t have permission to view this page.
        </p>
      </div>
    </div>
  );
}
