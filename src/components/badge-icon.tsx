import type { BadgeIconName } from "@/lib/badge-rules";

const SHAPES: Record<BadgeIconName, string> = {
  star: "M32 15l5 11.3 12.3 1.2-9.3 8.2 2.7 12.100L32 41.500l-10.7 6.300L24 35.700l-9.3-8.200L27 26.300z",
  feather: "M46 16c-14 0-25 9-25 21 0 2 .3 3.6 1 5l-5 7 2.4 1.6 4.6-6.600c11 2 20-4 21-14l-9 2 9-6c.7-3 1-6.5 1-10z",
  book: "M14 20c6-2 12-1 17 2.500V47c-5-3.5-11-4.5-17-2.500zM50 20c-6-2-12-1-17 2.500V47c5-3.5 11-4.5 17-2.500z",
  trophy: "M22 16h20v3h7c0 8-3 13-9 14-1.5 2.5-3.5 4-6 4.600V43h6v5H24v-5h6v-5.400c-2.5-.6-4.5-2.1-6-4.6-6-1-9-6-9-14h7zM18.5 22c.5 3 1.7 5.3 3.8 6.500L22 22zM45.5 22H42l-.3 6.500c2.1-1.2 3.3-3.5 3.8-6.500z",
  compass: "M32 14a18 18 0 1 0 0 36 18 18 0 0 0 0-36zm0 4a14 14 0 1 1 0 28 14 14 0 0 1 0-28zm8 6l-11 5-5 11 11-5zM32 30a2 2 0 1 1 0 4 2 2 0 0 1 0-4z",
  pin: "M32 13a13 13 0 0 0-13 13c0 10 9 14 13 25 4-11 13-15 13-25a13 13 0 0 0-13-13zm0 8a5 5 0 1 1 0 10 5 5 0 0 1 0-10z",
  tree: "M32 12l9 12h-5l8 10h-6l9 10H34.500v6h-5v-6H17l9-10h-6l8-10h-5z",
  heart: "M32 49C20 40 14 34 14 26a9.5 9.5 0 0 1 18-4 9.5 9.5 0 0 1 18 4c0 8-6 14-18 23z",
};

/** A gold medal once earned, or blue glass with a question mark. The text beside it says which. */
export function BadgeIcon({ icon, earned }: { icon: BadgeIconName; earned: boolean }) {
  return (
    <svg viewBox="0 0 64 64" className="size-14 shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id="badge-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff3c9" />
          <stop offset="0.45" stopColor="#ffc423" />
          <stop offset="1" stopColor="#ce8e00" />
        </linearGradient>
        <linearGradient id="badge-glass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0069aa" />
          <stop offset="1" stopColor="#001a3d" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="29" fill={earned ? "url(#badge-gold)" : "#0069aa"} />
      <circle cx="32" cy="32" r="24" fill="url(#badge-glass)" />
      {earned ? (
        <path d={SHAPES[icon]} fill="url(#badge-gold)" fillRule="evenodd" />
      ) : (
        <path
          d="M25 27a7 7 0 1 1 10 6.300c-2.3 1.2-3 2.3-3 4.700M32 44.500v.5"
          fill="none"
          stroke="#79bde9"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
      )}
      <path d="M12 26a22 22 0 0 1 40 0a30 18 0 0 0-40 0z" fill="#fff" opacity="0.22" />
    </svg>
  );
}
