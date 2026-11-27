"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/", label: "Dashboard" },
  { href: "/orders", label: "Pesanan" },
  { href: "/history", label: "Riwayat" },
  { href: "/customers", label: "Pelanggan" },
  { href: "/trash", label: "Sampah" },
  { href: "/settings", label: "Pengaturan" },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navigasi utama"
      className="flex w-56 shrink-0 flex-col gap-1 border-r-2 border-foreground bg-surface p-3"
    >
      <div className="mb-3 flex items-center gap-2 px-2 py-1">
        <img src="/logo.png" alt="" width={28} height={28} className="size-7" />
        <span className="text-base font-bold">RekapJersey</span>
      </div>
      {items.map((item) => {
        const active =
          item.href === "/"
            ? pathname === "/"
            : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`px-3 py-2 text-base ${
              active
                ? "border-l-4 border-primary bg-background font-bold"
                : "border-l-4 border-transparent text-foreground hover:underline"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
