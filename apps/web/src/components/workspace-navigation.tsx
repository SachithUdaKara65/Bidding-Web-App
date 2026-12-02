"use client";

import type { UserRole } from "@/lib/api";
import styles from "./app-shell.module.css";

type Section = { label: string; icon: string };

export const workspaceSections: Record<UserRole, Section[]> = {
  BUYER: [
    { label: "Overview", icon: "◫" },
    { label: "My tenders", icon: "▤" },
    { label: "Create tender", icon: "+" },
    { label: "Bid opening", icon: "⌑" },
    { label: "Evaluations", icon: "✓" },
    { label: "Awards", icon: "★" },
    { label: "Organization", icon: "⌂" },
    { label: "Documents", icon: "▧" },
    { label: "AI analyzer", icon: "✧" },
    { label: "Bid AI review", icon: "◎" },
  ],
  BIDDER: [
    { label: "Overview", icon: "◫" },
    { label: "Browse tenders", icon: "⌕" },
    { label: "My bids", icon: "▤" },
    { label: "Recommendations", icon: "✧" },
    { label: "Organization", icon: "⌂" },
    { label: "Documents", icon: "▧" },
    { label: "AI analyzer", icon: "✧" },
    { label: "Bid AI review", icon: "◎" },
  ],
  ADMIN: [
    { label: "Overview", icon: "◫" },
    { label: "Users", icon: "♙" },
    { label: "Audit logs", icon: "◷" },
    { label: "Tenders", icon: "▤" },
    { label: "Bid opening", icon: "⌑" },
    { label: "Evaluations", icon: "✓" },
    { label: "Awards", icon: "★" },
    { label: "Organization", icon: "⌂" },
    { label: "Documents", icon: "▧" },
    { label: "AI analyzer", icon: "✧" },
    { label: "Bid AI review", icon: "◎" },
  ],
};

export function roleName(role: UserRole) {
  return role === "BIDDER" ? "Vendor" : role.charAt(0) + role.slice(1).toLowerCase();
}

type Props = {
  role: UserRole;
  activeSection: string;
  onSelect: (section: string) => void;
};

export default function WorkspaceNavigation({ role, activeSection, onSelect }: Props) {
  const label = roleName(role);

  return (
    <nav aria-label={`${label} workspace navigation`} className={styles.navigation}>
      <p className={styles.sectionLabel}>Workspace</p>
      {workspaceSections[role].map((item) => (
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
