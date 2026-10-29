import Link from "next/link";
import { ArrowLeft, BookOpen, Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#07080D] text-white flex flex-col items-center justify-center p-6 text-center font-sans antialiased">
      <div className="w-14 h-14 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mb-6 text-zinc-400">
        <Compass className="w-6 h-6 text-emerald-400 animate-pulse" />
      </div>

      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-[11px] font-mono text-zinc-400 mb-4">
        <span>Error 404</span>
        <span>•</span>
        <span className="text-zinc-500">Page Not Found</span>
      </div>

      <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mb-2">
        We couldn&apos;t find that page
      </h1>
      <p className="text-sm text-zinc-400 max-w-md mx-auto mb-8">
        The examination paper or portal link you requested might have been updated or moved. You can return home or browse the full question library.
      </p>

      <div className="flex items-center gap-3 flex-wrap justify-center">
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-black hover:bg-zinc-200 text-xs font-semibold transition-all shadow-md active:scale-95"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Home</span>
        </Link>
        <Link
          href="/library"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-200 border border-white/[0.08] text-xs font-semibold transition-all active:scale-95"
        >
          <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
          <span>Browse Library</span>
        </Link>
      </div>
    </div>
  );
}
