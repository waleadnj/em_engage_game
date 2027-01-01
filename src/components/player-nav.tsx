"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function PlayerNav({ isStudent, hasCampus }: { isStudent: boolean; hasCampus: boolean }) {
  const path = usePathname();
  const links = [
    { href: "/dashboard", label: "Trails" },
    ...(hasCampus ? [{ href: "/campus", label: "Campus" }] : []),
    { href: "/history", label: "History" },
    ...(isStudent ? [{ href: "/leaderboard", label: "Leaderboard" }] : []),
    { href: "/settings", label: "Settings" },
  ];
  return (
    <nav aria-label="Main">
      <ul className="mx-auto flex max-w-5xl flex-wrap px-2 sm:gap-x-1 sm:px-3">
        {links.map(({ href, label }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={path === href || path.startsWith(`${href}/`) ? "page" : undefined}
              className="flex min-h-11 items-center px-2 font-game text-base leading-none text-white decoration-3 underline-offset-8 hover:text-sun aria-[current]:text-sun aria-[current]:underline sm:px-3 sm:text-lg"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
