export const INTERESTS = {
  arts: "Arts and design",
  business: "Business",
  education: "Education",
  health: "Health",
  humanities: "Humanities",
  science: "Science and math",
  social: "Social sciences",
  technology: "Technology",
  undecided: "Still deciding",
} as const;

export type Interest = keyof typeof INTERESTS;
export const INTEREST_KEYS = Object.keys(INTERESTS) as [Interest, ...Interest[]];
