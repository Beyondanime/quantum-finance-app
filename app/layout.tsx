import type { Metadata } from "next";
import "./globals.css";
import Header from "@/components/Header";
import { AuthProvider } from "@/lib/auth";
import { DATA, fmtDate } from "@/lib/data";

export const metadata: Metadata = {
  title: "Quantum Finance Analytics — Classical vs QAOA Portfolio Optimization",
  description:
    "Classical (Markowitz) vs quantum (QAOA) portfolio optimization on real market data. A research comparison, not an investment edge.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <Header />
          <main className="mx-auto max-w-[960px] px-4 pb-24 pt-6 md:pb-16">
            {children}
          </main>
          <footer className="mx-auto max-w-[960px] px-4 pb-24 md:pb-10">
            <div className="border-t border-line pt-4 text-[13.5px] text-faint">
              <p>
                The quantum run uses a software simulator, not real quantum
                hardware.
              </p>
              <p>
                This is a research and learning tool — not investment advice.
                Past performance doesn&apos;t predict future results.
              </p>
              <p>
                Treasury bonds are represented by the IEF ETF. The risk-free
                rate used for Sharpe ratios is 4.0%, an assumption, not a
                market quote.
              </p>
              <p>
                Data: Yahoo Finance, {fmtDate(DATA.start_date)} →{" "}
                {fmtDate(DATA.end_date)}. Built with $0 of infrastructure — no
                backend, no accounts required, no tracking.
              </p>
            </div>
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
