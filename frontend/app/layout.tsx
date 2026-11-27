import type { Metadata } from "next";
import "./globals.css";
import { Sidebar } from "@/components/sidebar";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: "RekapJersey",
  description: "Pencatatan pemesanan jersey",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className="h-full antialiased">
      <body className="flex h-full bg-background text-foreground">
        <Providers>
          <Sidebar />
          <main className="flex min-w-0 flex-1 flex-col overflow-auto">
            {children}
          </main>
        </Providers>
      </body>
    </html>
  );
}
