import Link from "next/link";
import type { ReactNode } from "react";

import SiteDocument from "@/components/SiteDocument";

export { metadata } from "@/components/SiteDocument";

export default function BackupLayout({ children }: { children: ReactNode }) {
  return (
    <SiteDocument>
      <header className="border-b border-brand-logo/30 bg-bg-section">
        <div className="mx-auto max-w-4xl px-6 py-5 sm:px-10">
          <Link href="/" prefetch={false} className="font-heading text-xl text-brand-dark hover:underline">
            VivaClin Saúde
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-6 py-10 sm:px-10 sm:py-16">
        {children}
      </main>
    </SiteDocument>
  );
}
