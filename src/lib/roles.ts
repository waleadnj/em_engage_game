export { Role } from "@/generated/prisma/enums";

export const ROLE_LABELS = {
  STUDENT: "Student",
  PARENT: "Parent or guardian",
  COUNSELOR: "Counselor",
  CONTENT_AUTHOR: "Writer",
  CONTENT_ADMIN: "Publisher",
  SYSTEM_ADMIN: "Administrator",
} as const;
