"use client";

import type { UserRole } from "@/lib/api";
import styles from "./app-shell.module.css";

type Section = { label: string; icon: string };

const standardSections: Section[] = [
  { label: "My tenders", icon: "▤" },
  { label: "Browse tenders", icon: "⌕" },
  { label: "My bids", icon: "▤" },
  { label: "Recommendations", icon: "✧" },
  { label: "Bid opening", icon: "⌑" },
  { label: "Evaluations", icon: "✓" },
  { label: "Awards", icon: "★" },
  { label: "Documents", icon: "▧" },
  { label: "AI analyzer", icon: "✧" },
  { label: "Bid AI review", icon: "◎" },
];

const adminSections: Section[] = [
  { label: "Users", icon: "♙" },
  { label: "Audit logs", icon: "◷" },
  { label: "Tenders", icon: "▤" },
  { label: "Bid opening", icon: "⌑" },
  { label: "Evaluations", icon: "✓" },
  { label: "Awards", icon: "★" },
  { label: "Documents", icon: "▧" },
  { label: "AI analyzer", icon: "✧" },
  { label: "Bid AI review", icon: "◎" },
];

export const workspaceSections: Record<UserRole, Section[]> = {
  BUYER: standardSections,
  BIDDER: standardSections,
  ADMIN: adminSections,
};

export function roleName(role: UserRole) {
  return role === "ADMIN" ? "Admin" : "Workspace";
}

type Props = {
  role: UserRole;
  activeSection: string;
  onSelect: (section: string) => void;
};

export default function WorkspaceNavigation({ role, activeSection, onSelect }: Props) {
  const sections = role === "ADMIN" ? adminSections : standardSections;

  return (
    <nav aria-label={`${role === "ADMIN" ? "Admin" : "Workspace"} navigation`} className={styles.navigation}>
      {sections.map((item) => (
        <button
          aria-current={activeSection === item.label ? "page" : undefined}
          className={`${styles.navItem} ${activeSection === item.label ? styles.navItemActive : ""}`}
          key={item.label}
          onClick={() => onSelect(item.label)}
          type="button"
        >
          <span aria-hidden="true" className={styles.navSymbol}>{item.icon}</span>
          <span>{item.label}</span>
        </button>
      ))}
    </nav>
  );
}
