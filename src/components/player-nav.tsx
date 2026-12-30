"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function PlayerNav({ isStudent }: { isStudent: boolean }) {
  const path = usePathname();
  const links = [
    { href: "/dashboard", label: "Trails" },
    { href: "/history", label: "History" },
    ...(isStudent ? [{ href: "/leaderboard", label: "Leaderboard" }] : []),
    { href: "/settings", label: "Settings" },
  ];
  return (
    <nav aria-label="Main">
      <ul className="mx-auto flex max-w-5xl gap-x-1 px-2 sm:px-3">
        {links.map(({ href, label }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={path === href ? "page" : undefined}
              className="flex min-h-11 items-center px-2 font-game text-base leading-none text-white hover:text-sun aria-[current]:text-sun sm:px-3 sm:text-lg"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
