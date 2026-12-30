import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";

const config = [
  ...next,
  ...ts,
  { ignores: ["src/generated/**", ".next/**", "next-env.d.ts"] },
  {
    // Pages and components go through services; only the server layer touches the database.
    files: ["src/app/**", "src/components/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [{ group: ["@/lib/db", "@/generated/*"], message: "Call a service in src/server instead." }] },
      ],
    },
  },
];
export default config;
