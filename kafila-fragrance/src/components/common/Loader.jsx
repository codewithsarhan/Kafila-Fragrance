export default function Loader({ label = "Loading…" }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-sm text-[#A8A29A]" role="status" aria-live="polite">
      <span className="h-7 w-7 animate-spin rounded-full border-2 border-[#C8A24A]/25 border-t-[#C8A24A]" />
      <span>{label}</span>
    </div>
  );
}
