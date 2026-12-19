"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Ikon from "./Ikon";

const MENU = [
  { href: "/", label: "Dompet", ikon: "home" },
  { href: "/transaksi", label: "Transaksi", ikon: "transaksi" },
  { href: "/history", label: "History", ikon: "history" },
];

export default function NavBawah() {
  const pathname = usePathname();
  if (pathname === "/login") return null;
  return (
    <nav className="fixed bottom-0 left-1/2 z-40 flex w-full max-w-md -translate-x-1/2 justify-around rounded-t-2xl border-t border-white/60 bg-white/90 px-4 pb-4 pt-2 shadow-[0_-4px_20px_rgba(124,92,240,0.12)] backdrop-blur">
      {MENU.map((m) => {
        const aktif = pathname === m.href;
        return (
          <Link
            key={m.href}
            href={m.href}
            className={`flex w-24 flex-col items-center gap-0.5 text-xs ${aktif ? "font-semibold text-blue-500" : "text-gray-400"}`}
          >
            <Ikon nama={m.ikon} className="h-6 w-6" />
            {m.label}
          </Link>
        );
      })}
    </nav>
  );
}
