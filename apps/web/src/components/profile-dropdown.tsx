"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  getProfileSummary,
  getSession,
  logoutSession,
  type Session,
  type UserProfileSummary,
} from "@/lib/api";

type ProfileDropdownProps = {
  session: Session;
  onSignOut: () => void | Promise<void>;
};

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      className={`profile-trigger-chevron${open ? " is-open" : ""}`}
    >
      <path d="M5.5 7.5 10 12l4.5-4.5" />
    </svg>
  );
}

function ProfileIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20c1.4-3.7 4.4-5.5 7.5-5.5s6.1 1.8 7.5 5.5" />
    </svg>
  );
}

function WorkspaceIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.4" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.4" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.4" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.4" />
    </svg>
  );
}

function GavelIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="m14.5 5.5 4 4" />
      <path d="m9.5 10.5 4 4" />
      <path d="m11 6 3 3-5 5-3-3 5-5Z" />
      <path d="M4 20h10" />
      <path d="m13 11 6 6" />
    </svg>
  );
}

function BankIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M3.5 9.5 12 4.5l8.5 5H3.5Z" />
      <path d="M6.5 9.5v8M12 9.5v8M17.5 9.5v8M3.5 19.5h17" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
    </svg>
  );
}

function SignOutIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4" />
      <path d="M15 8l4 4-4 4" />
      <path d="M9 12h10" />
    </svg>
  );
}

export function ProfileDropdown({ session, onSignOut }: ProfileDropdownProps) {
  const [open, setOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState(session.user);
  const [summary, setSummary] = useState<UserProfileSummary | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCurrentUser(session.user);
  }, [session.user]);

  useEffect(() => {
    function handleSessionUpdated() {
      const latest = getSession();
      if (latest?.user) setCurrentUser(latest.user);
    }

    window.addEventListener("bidly-session-updated", handleSessionUpdated);
    return () => window.removeEventListener("bidly-session-updated", handleSessionUpdated);
  }, []);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    getProfileSummary()
      .then((data) => {
        if (!cancelled) setSummary(data);
      })
      .catch(() => {
        // Keep last cached summary or placeholders if request fails
      });

    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      cancelled = true;
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const initial = (currentUser.firstName?.trim()?.[0] || currentUser.email?.[0] || "U").toUpperCase();
  const fullName = `${currentUser.firstName ?? ""} ${currentUser.lastName ?? ""}`.trim() || currentUser.email;
  const listedCount = summary?.listedCount ?? "—";
  const bidsCount = summary?.bidsCount ?? "—";
  const ratingDisplay = summary?.rating != null ? `${summary.rating.toFixed(1)} ★` : "New";

  async function handleSignOut() {
    setSigningOut(true);
    setOpen(false);
    try {
      await logoutSession();
      await onSignOut();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="profile-menu-root" ref={containerRef}>
      <button
        type="button"
        className={`profile-trigger${open ? " is-open" : ""}`}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="profile-avatar-circle" aria-hidden="true">
          {initial}
        </span>
        <span className="profile-trigger-name">{currentUser.firstName}</span>
        <ChevronIcon open={open} />
      </button>

      {open && (
        <div className="profile-dropdown" role="menu" aria-label="Account menu">
          <div className="profile-header-card">
            <span className="profile-avatar-circle is-large" aria-hidden="true">
              {initial}
            </span>
            <div className="profile-header-info">
              <div className="profile-header-name-row">
                <strong>{fullName}</strong>
                <span
                  className={`profile-status-dot${
                    currentUser.status === "ACTIVE" ? " is-active" : ""
                  }`}
                  title={`Account status: ${currentUser.status}`}
                />
              </div>
              <span className="profile-header-email">{currentUser.email}</span>
            </div>
          </div>

          <div className="profile-stats-bar" aria-label="Account summary">
            <div className="profile-stat-cell">
              <strong>{listedCount}</strong>
              <span>LISTED</span>
            </div>
            <div className="profile-stat-cell is-accent">
              <strong>{bidsCount}</strong>
              <span>BIDS</span>
            </div>
            <div className="profile-stat-cell">
              <strong>{ratingDisplay}</strong>
              <span>RATING</span>
            </div>
          </div>

          <div className="profile-menu-list">
            <Link
              href="/profile"
              className="profile-menu-item"
              role="menuitem"
              onClick={() => setOpen(false)}
            >
              <ProfileIcon />
              <span>View profile</span>
            </Link>
            <Link
              href="/dashboard"
              className="profile-menu-item"
              role="menuitem"
              onClick={() => setOpen(false)}
            >
              <WorkspaceIcon />
              <span>Workspace</span>
            </Link>
            <Link
              href="/dashboard?tab=bids"
              className="profile-menu-item"
              role="menuitem"
              onClick={() => setOpen(false)}
            >
              <GavelIcon />
              <span>My bids</span>
              {summary && summary.activeBidsCount > 0 && (
                <span className="profile-badge">{summary.activeBidsCount}</span>
              )}
            </Link>
            <Link
              href="/dashboard?tab=orders"
              className="profile-menu-item"
              role="menuitem"
              onClick={() => setOpen(false)}
            >
              <BankIcon />
              <span>Payout &amp; escrow</span>
            </Link>
            <Link
              href="/profile?tab=settings"
              className="profile-menu-item"
              role="menuitem"
              onClick={() => setOpen(false)}
            >
              <SettingsIcon />
              <span>Account settings</span>
            </Link>
          </div>

          <div className="profile-menu-divider" />

          <button
            type="button"
            className="profile-menu-item is-signout"
            role="menuitem"
            disabled={signingOut}
            onClick={handleSignOut}
          >
            <SignOutIcon />
            <span>{signingOut ? "Signing out..." : "Sign out"}</span>
          </button>
        </div>
      )}
    </div>
  );
}
