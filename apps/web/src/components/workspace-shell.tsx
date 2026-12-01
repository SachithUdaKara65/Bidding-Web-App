"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest, clearSession, getSession, type Session, type User, type UserRole } from "@/lib/api";
import WorkspaceContent from "@/components/workspace-content";
import styles from "./app-shell.module.css";
import contentStyles from "./workspace-content.module.css";

type Section = { label: string; icon: string };

const sections: Record<UserRole, Section[]> = {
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

function roleName(role: UserRole) {
  return role === "BIDDER" ? "Vendor" : role.charAt(0) + role.slice(1).toLowerCase();
}

export default function WorkspaceShell() {
  const router = useRouter();
  const [session, setCurrentSession] = useState<Session | null>(null);
  const [activeSection, setActiveSection] = useState("Overview");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const stored = getSession();
    if (!stored) {
      router.replace("/");
      return;
    }
    setCurrentSession(stored);
    apiRequest<User>("/auth/me")
      .then((user) => {
        const refreshed = { ...stored, user };
        window.localStorage.setItem("bidly-session", JSON.stringify(refreshed));
        setCurrentSession(refreshed);
      })
      .catch((cause: unknown) => {
        setError(cause instanceof Error ? cause.message : "Could not verify the current session.");
      });
  }, [router]);

  const role = session?.user.role;
  const navigation = useMemo(() => role ? sections[role] : [], [role]);

  async function logout() {
    try {
      await apiRequest<{ message: string }>("/auth/logout", { method: "POST" });
      clearSession();
      router.replace("/");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Logout failed; your session is still active.");
    }
  }

  if (!session) {
    return <main className={contentStyles.content}><p className={contentStyles.loading}>Opening your workspace…</p></main>;
  }

  return (
    <div className={styles.workspace}>
      <header className={styles.header}>
        <button aria-expanded={mobileOpen} aria-label={mobileOpen ? "Close navigation" : "Open navigation"} className={styles.mobileMenu} onClick={() => setMobileOpen((open) => !open)} type="button"><span aria-hidden="true">☰</span></button>
        <a aria-label="TenderLK home" className={styles.brand} href="/">
          <span className={styles.brandMark}>TL</span><span className={styles.brandName}>TenderLK</span>
          <span className={styles.brandDivider} /><span className={styles.brandContext}>Workspace</span>
        </a>
        <a className={styles.headerLink} href="/tenders">Public tenders</a>
        <div className={styles.headerActions}>
          <span className={styles.demoBadge}>{roleName(session.user.role)}</span>
          <span aria-label={`${session.user.firstName} ${session.user.lastName}`} className={styles.avatar}>
            {session.user.firstName.slice(0, 1)}{session.user.lastName.slice(0, 1)}
          </span>
        </div>
      </header>
      <div className={styles.body}>
        {mobileOpen && <button aria-label="Close navigation" className={styles.backdrop} onClick={() => setMobileOpen(false)} type="button" />}
        <aside className={`${styles.sidebar} ${mobileOpen ? styles.sidebarOpen : ""}`}>
          <div className={styles.sidebarTop}>
            <p className={styles.sectionLabel}>Signed in as</p>
            <div className={styles.accountCard}>
              <strong>{session.user.firstName} {session.user.lastName}</strong>
              <span>{roleName(session.user.role)} account</span>
            </div>
          </div>
          <nav aria-label={`${roleName(session.user.role)} navigation`} className={styles.navigation}>
            <p className={styles.sectionLabel}>Workspace</p>
            {navigation.map((item) => (
              <button
                aria-current={activeSection === item.label ? "page" : undefined}
                className={`${styles.navItem} ${activeSection === item.label ? styles.navItemActive : ""}`}
                key={item.label}
                onClick={() => { setActiveSection(item.label); setMobileOpen(false); }}
                type="button"
              >
                <span aria-hidden="true" className={styles.navSymbol}>{item.icon}</span>
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
          <div className={styles.sidebarFooter}>
            <span className={styles.helpMark}>?</span>
            <div><strong>Need a hand?</strong><span>API-connected workspace</span></div>
          </div>
        </aside>
        <main className={styles.main}>
          {error && <p className={`${contentStyles.notice} ${contentStyles.error}`} role="alert">{error}</p>}
          <WorkspaceContent key={`${session.user.id}:${activeSection}`} onLogout={() => void logout()} role={session.user.role} section={activeSection} user={session.user} />
        </main>
      </div>
    </div>
  );
}
