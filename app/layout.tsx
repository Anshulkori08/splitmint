import "./globals.css";
import Link from "next/link";

export const metadata = { title: "SplitMint", description: "Your Gateway to Karbon" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900">
        <header className="border-b bg-white">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
            <Link href="/" className="text-xl font-semibold">
              SplitMint
            </Link>
            <nav className="space-x-4 text-sm">
              <Link href="/groups">Groups</Link>
              <Link href="/login">Login</Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
