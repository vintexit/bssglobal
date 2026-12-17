import { Compass, Home } from 'lucide-react';

/**
 * Shown when the address bar points somewhere this app does not serve.
 * Before this existed an unknown URL silently rendered the home page under a
 * wrong address, which made broken links look like they had worked.
 */
export function NotFoundView({ onHome }: { onHome: () => void }) {
  return (
    <section className="mx-auto flex max-w-md flex-col items-center px-4 pt-16 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-white shadow-[0_10px_30px_rgba(15,23,42,0.08)]">
        <Compass className="h-7 w-7 text-[#2563EB]" strokeWidth={1.8} />
      </div>

      <h1 className="mt-6 text-[22px] font-semibold tracking-tight text-[#0F172A]">
        এই পাতাটা খুঁজে পাওয়া গেল না
      </h1>
      <p className="mt-2 text-[14px] leading-relaxed text-[#64748B]">
        ঠিকানাটা হয়তো ভুল, নয়তো পাতাটা সরানো হয়েছে। নিচের বাটন থেকে শুরুতে ফিরে যান।
      </p>

      <button
        type="button"
        onClick={onHome}
        className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-[#0F172A] px-5 py-3 text-[14px] font-semibold text-white transition active:scale-[0.98]"
      >
        <Home className="h-4 w-4" strokeWidth={2} />
        শুরুতে ফিরুন
      </button>

      <p className="mt-8 text-[12px] text-[#94A3B8]">
        BSS Global · ভিসা, ওয়ার্ক পারমিট ও ট্রাভেল
      </p>
    </section>
  );
}
