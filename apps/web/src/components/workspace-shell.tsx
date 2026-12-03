"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest, clearSession, getSession, saveSession, type Session, type User } from "@/lib/api";
import WorkspaceContent from "@/components/workspace-content";
import WorkspaceNavigation, { roleName } from "@/components/workspace-navigation";
import { WorkspaceErrorState, WorkspaceLoadingState } from "@/components/workspace-ui";
import styles from "./app-shell.module.css";

export default function WorkspaceShell() {
  const router = useRouter();
  const [session, setCurrentSession] = useState<Session | null>(null);
  const [activeSection, setActiveSection] = useState("Overview");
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
        const latest = getSession();
        if (!latest) {
          router.replace("/");
          return;
        }
        const refreshed = { ...latest, user };
        saveSession(refreshed);
        setCurrentSession(refreshed);
      })
      .catch((cause: unknown) => {
        if (!getSession()) {
          router.replace("/");
          return;
        }
        setError(cause instanceof Error ? cause.message : "Could not verify the current session.");
      });
  }, [router]);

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
    return <main className={styles.main}><WorkspaceLoadingState>Opening your workspace…</WorkspaceLoadingState></main>;
  }

  return (
    <div className={styles.workspace}>
      <header className={styles.header}>
        <div className={styles.headerTop}>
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
        </div>
        <WorkspaceNavigation
          activeSection={activeSection}
          onSelect={setActiveSection}
          role={session.user.role}
        />
      </header>
      <div className={styles.body}>
        <main className={styles.main}>
          {error && <WorkspaceErrorState>{error}</WorkspaceErrorState>}
          <WorkspaceContent
            key={`${session.user.id}:${activeSection}`}
            onLogout={() => void logout()}
            onSelectSection={setActiveSection}
            role={session.user.role}
            section={activeSection}
            user={session.user}
          />
        </main>
      </div>
    </div>
  );
}
