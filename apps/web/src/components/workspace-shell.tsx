"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest, clearSession, getSession, type Session, type User } from "@/lib/api";
import WorkspaceContent from "@/components/workspace-content";
import WorkspaceNavigation, { roleName } from "@/components/workspace-navigation";
import { WorkspaceErrorState, WorkspaceLoadingState } from "@/components/workspace-ui";
import styles from "./app-shell.module.css";

export default function WorkspaceShell() {
  const router = useRouter();
  const [session, setCurrentSession] = useState<Session | null>(null);
  const [activeSection, setActiveSection] = useState("Overview");
  const [sectionHistory, setSectionHistory] = useState<string[]>([]);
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

  async function logout() {
    try {
      await apiRequest<{ message: string }>("/auth/logout", { method: "POST" });
      clearSession();
      router.replace("/");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Logout failed; your session is still active.");
    }
  }

  function selectSection(section: string) {
    if (section === activeSection) return;
    setSectionHistory((history) => [...history, activeSection]);
    setActiveSection(section);
  }

  function goBack() {
    const previousSection = sectionHistory[sectionHistory.length - 1];
    if (previousSection) {
      setSectionHistory((history) => history.slice(0, -1));
      setActiveSection(previousSection);
    } else if (activeSection !== "Overview") {
      setActiveSection("Overview");
    } else {
      router.push("/");
    }
  }

  if (!session) {
    return <main className={styles.main}><WorkspaceLoadingState variant="page">Opening your workspace…</WorkspaceLoadingState></main>;
  }

  return (
    <div className={`${styles.workspace} ${activeSection === "Overview" ? styles.workspaceWithHero : ""}`}>
      <header className={styles.header}>
        <div className={styles.headerTop}>
          <a aria-label="TenderLK home" className={styles.brand} href="/">
            <span className={styles.brandName}>TenderLK</span>
          </a>
          {activeSection !== "Overview" && <a className={styles.headerLink} href="/tenders">Auctions</a>}
          {activeSection !== "Overview" && <span className={styles.brandContext}>Workspace</span>}
          <div className={styles.headerActions}>
            <span className={styles.headerEmail}>{session.user.email}</span>
            <button className={styles.headerSignOut} onClick={() => void logout()} type="button">Sign out</button>
            {session.user.role === "ADMIN" && <span className={styles.demoBadge}>{roleName(session.user.role)}</span>}
            <span aria-label={`${session.user.firstName} ${session.user.lastName}`} className={styles.avatar}>
              {session.user.firstName.slice(0, 1)}{session.user.lastName.slice(0, 1)}
            </span>
          </div>
        </div>
        <WorkspaceNavigation
          activeSection={activeSection}
          onSelect={selectSection}
          role={session.user.role}
        />
      </header>
      <div className={styles.body}>
        <main className={styles.main}>
          {error && <WorkspaceErrorState>{error}</WorkspaceErrorState>}
          <WorkspaceContent
            key={`${session.user.id}:${activeSection}`}
            onBack={goBack}
            onSelectSection={selectSection}
            role={session.user.role}
            section={activeSection}
            user={session.user}
          />
        </main>
      </div>
    </div>
  );
}
