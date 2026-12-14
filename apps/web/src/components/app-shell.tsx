"use client";

import { useState } from "react";
import styles from "./app-shell.module.css";

type Role = "buyer" | "vendor" | "admin";
type IconName =
  | "overview"
  | "tenders"
  | "organizations"
  | "bids"
  | "evaluations"
  | "awards"
  | "users"
  | "audit"
  | "settings"
  | "search"
  | "menu";

type NavigationItem = {
  label: string;
  icon: IconName;
};

const roles: { id: Role; label: string }[] = [
  { id: "buyer", label: "Buyer" },
  { id: "vendor", label: "Vendor" },
  { id: "admin", label: "Admin" },
];

const navigation: Record<Role, NavigationItem[]> = {
  buyer: [
    { label: "Overview", icon: "overview" },
    { label: "Tenders", icon: "tenders" },
    { label: "Organizations", icon: "organizations" },
    { label: "Received bids", icon: "bids" },
    { label: "Evaluations", icon: "evaluations" },
    { label: "Awards", icon: "awards" },
  ],
  vendor: [
    { label: "Overview", icon: "overview" },
    { label: "Browse tenders", icon: "tenders" },
    { label: "My bids", icon: "bids" },
    { label: "Recommendations", icon: "evaluations" },
    { label: "Organization", icon: "organizations" },
  ],
  admin: [
    { label: "Overview", icon: "overview" },
    { label: "Users", icon: "users" },
    { label: "Tenders", icon: "tenders" },
    { label: "Audit logs", icon: "audit" },
    { label: "Settings", icon: "settings" },
  ],
};

const overviewData: Record<
  Role,
  {
    description: string;
    metrics: { label: string; value: string; change: string; icon: IconName }[];
    activity: { title: string; detail: string; status: string; tone: "green" | "amber" | "blue" }[];
  }
> = {
  buyer: {
    description: "Track your procurement activity and keep tenders moving.",
    metrics: [
      { label: "Open tenders", value: "08", change: "2 closing soon", icon: "tenders" },
      { label: "Bids received", value: "24", change: "Across 5 tenders", icon: "bids" },
      { label: "To evaluate", value: "06", change: "Ready for review", icon: "evaluations" },
      { label: "Awards made", value: "03", change: "This quarter", icon: "awards" },
    ],
    activity: [
      { title: "Office equipment supply", detail: "Tender closes in 4 days", status: "Open", tone: "green" },
      { title: "Cloud services contract", detail: "8 bids received", status: "Review bids", tone: "amber" },
      { title: "Vehicle fleet renewal", detail: "Evaluation in progress", status: "Evaluating", tone: "blue" },
    ],
  },
  vendor: {
    description: "Discover opportunities and follow the progress of your bids.",
    metrics: [
      { label: "Open opportunities", value: "18", change: "Matching your profile", icon: "tenders" },
      { label: "Bids submitted", value: "07", change: "2 closing soon", icon: "bids" },
      { label: "Under evaluation", value: "03", change: "Awaiting buyer review", icon: "evaluations" },
      { label: "Awards won", value: "02", change: "This quarter", icon: "awards" },
    ],
    activity: [
      { title: "Renewable energy project", detail: "Bid submitted 2 days ago", status: "Under review", tone: "blue" },
      { title: "Office equipment supply", detail: "Submission closes in 3 days", status: "Closing soon", tone: "amber" },
      { title: "Road maintenance works", detail: "Award decision published", status: "Awarded", tone: "green" },
    ],
  },
  admin: {
    description: "Monitor platform activity and keep your workspace organized.",
    metrics: [
      { label: "Active users", value: "248", change: "Across all organizations", icon: "users" },
      { label: "Live tenders", value: "32", change: "6 closing this week", icon: "tenders" },
      { label: "Bids submitted", value: "126", change: "This month", icon: "bids" },
      { label: "Audit events", value: "54", change: "This week", icon: "audit" },
    ],
    activity: [
      { title: "New organization registered", detail: "Central Supply Co. · 12 min ago", status: "New", tone: "blue" },
      { title: "Tender published", detail: "Office equipment supply · 1 hour ago", status: "Published", tone: "green" },
      { title: "User access updated", detail: "Procurement team · 3 hours ago", status: "Updated", tone: "amber" },
    ],
  },
};

const iconPaths: Record<IconName, string> = {
  overview: "M3 3h8v8H3zM13 3h8v5h-8zM13 10h8v11h-8zM3 13h8v8H3z",
  tenders: "M7 3h10l4 4v14H7zM17 3v5h5M10 12h8M10 16h8M3 7v14h12",
  organizations: "M3 21h18M5 21V7l7-4 7 4v14M9 10h.01M15 10h.01M9 14h.01M15 14h.01M10 21v-4h4v4",
  bids: "M4 5h16M4 10h16M4 15h10M4 20h8M18 15v6M15 18h6",
  evaluations: "m5 12 4 4L19 6M4 4h6M4 20h16",
  awards: "m8 21 4-2 4 2v-7H8zM6 3h12v7a6 6 0 0 1-12 0zM6 6H3v2a4 4 0 0 0 4 4M18 6h3v2a4 4 0 0 1-4 4",
  users: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M20 8v6M23 11h-6",
  audit: "M3 12a9 9 0 1 0 2.6-6.4L3 8M3 3v5h5M12 7v5l3 2",
  settings: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.6 2.8-.2-.1a1.7 1.7 0 0 0-1.9.3l-.1.1h-3.2l-.1-.2a1.7 1.7 0 0 0-1.5-1.1 1.7 1.7 0 0 0-1.5 1.1l-.1.2H6.4l-.1-.1a1.7 1.7 0 0 0-1.9-.3l-.2.1-1.6-2.8.1-.1A1.7 1.7 0 0 0 3 15l-.1-.2v-3.2L3 11.5a1.7 1.7 0 0 0-.3-1.9l-.1-.1 1.6-2.8.2.1a1.7 1.7 0 0 0 1.9-.3l.1-.1h3.2l.1.2a1.7 1.7 0 0 0 1.5 1.1 1.7 1.7 0 0 0 1.5-1.1l.1-.2h3.2l.1.1a1.7 1.7 0 0 0 1.9.3l.2-.1 1.6 2.8-.1.1a1.7 1.7 0 0 0-.3 1.9l.1.2v3.2z",
  search: "m20 20-4-4M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0z",
  menu: "M4 6h16M4 12h16M4 18h16",
};

function Icon({ name }: { name: IconName }) {
  return (
    <svg aria-hidden="true" className={styles.icon} viewBox="0 0 24 24" fill="none">
      <path d={iconPaths[name]} />
    </svg>
  );
}

export default function AppShell() {
  const [role, setRole] = useState<Role>("buyer");
  const [activeSection, setActiveSection] = useState("Overview");
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
  const activeItem = navigation[role].find((item) => item.label === activeSection) ?? navigation[role][0];
  const data = overviewData[role];

  function selectRole(nextRole: Role) {
    setRole(nextRole);
    setActiveSection("Overview");
    setMobileNavigationOpen(false);
  }

  return (
    <div className={styles.workspace}>
      <header className={styles.header}>
        <button
          aria-expanded={mobileNavigationOpen}
          aria-label={mobileNavigationOpen ? "Close navigation" : "Open navigation"}
          className={styles.mobileMenu}
          onClick={() => setMobileNavigationOpen((isOpen) => !isOpen)}
          type="button"
        >
          <Icon name="menu" />
        </button>
        <a aria-label="TenderLK workspace home" className={styles.brand} href="/dashboard">
          <span className={styles.brandMark}>TL</span>
          <span className={styles.brandName}>TenderLK</span>
          <span className={styles.brandDivider} />
          <span className={styles.brandContext}>Workspace</span>
        </a>
        <label className={styles.search}>
          <Icon name="search" />
          <input aria-label="Search workspace" placeholder="Search anything..." type="search" />
          <kbd>⌘ K</kbd>
        </label>
        <div className={styles.headerActions}>
          <span className={styles.demoBadge}>Preview</span>
          <span aria-label="Workspace profile" className={styles.avatar} title="Workspace profile">WU</span>
        </div>
      </header>

      <div className={styles.body}>
        {mobileNavigationOpen && (
          <button
            aria-label="Close navigation"
            className={styles.backdrop}
            onClick={() => setMobileNavigationOpen(false)}
            type="button"
          />
        )}
        <aside className={`${styles.sidebar} ${mobileNavigationOpen ? styles.sidebarOpen : ""}`}>
          <div className={styles.sidebarTop}>
            <p className={styles.sectionLabel}>Workspace</p>
            <div aria-label="Choose workspace role" className={styles.rolePicker} role="group">
              {roles.map((item) => (
                <button
                  aria-pressed={role === item.id}
                  className={role === item.id ? styles.roleActive : ""}
                  key={item.id}
                  onClick={() => selectRole(item.id)}
                  type="button"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <nav aria-label={`${role} navigation`} className={styles.navigation}>
            <p className={styles.sectionLabel}>{role} menu</p>
            {navigation[role].map((item) => (
              <button
                aria-current={activeSection === item.label ? "page" : undefined}
                className={`${styles.navItem} ${activeSection === item.label ? styles.navItemActive : ""}`}
                key={item.label}
                onClick={() => {
                  setActiveSection(item.label);
                  setMobileNavigationOpen(false);
                }}
                type="button"
              >
                <Icon name={item.icon} />
                <span>{item.label}</span>
                {item.label === "Received bids" && <span className={styles.navCount}>6</span>}
              </button>
            ))}
          </nav>

          <div className={styles.sidebarFooter}>
            <span className={styles.helpMark}>?</span>
            <div>
              <strong>Need a hand?</strong>
              <span>Visit the help center</span>
            </div>
          </div>
        </aside>

        <main className={styles.main}>
          <div className={styles.pageHeading}>
            <div>
              <p className={styles.eyebrow}>{role} workspace</p>
              <h1>{activeSection === "Overview" ? "Good morning" : activeSection}</h1>
              <p className={styles.pageDescription}>
                {activeSection === "Overview" ? data.description : `Your ${activeSection.toLowerCase()} workspace.`}
              </p>
            </div>
          </div>

          <section aria-label="Workspace summary" className={styles.metrics}>
            {data.metrics.map((metric, index) => (
              <article className={styles.metricCard} key={metric.label}>
                <div className={styles.metricTop}>
                  <span>{metric.label}</span>
                  <span className={`${styles.metricIcon} ${styles[`metricIcon${index + 1}`]}`}>
                    <Icon name={metric.icon} />
                  </span>
                </div>
                <strong className={styles.metricValue}>{metric.value}</strong>
                <span className={styles.metricChange}>{metric.change}</span>
              </article>
            ))}
          </section>

          <section aria-labelledby="activity-heading" className={styles.activityCard}>
            <div className={styles.activityHeader}>
              <div>
                <h2 id="activity-heading">{activeSection === "Overview" ? "Recent activity" : `${activeSection} overview`}</h2>
                <p>A quick look at what needs your attention.</p>
              </div>
              <span className={styles.previewLabel}>Sample data</span>
            </div>
            <div className={styles.activityList}>
              {data.activity.map((activity) => (
                <article className={styles.activityRow} key={activity.title}>
                  <span aria-hidden="true" className={`${styles.activityDot} ${styles[`dot${activity.tone}`]}`} />
                  <div className={styles.activityText}>
                    <strong>{activity.title}</strong>
                    <span>{activity.detail}</span>
                  </div>
                  <span className={`${styles.status} ${styles[`status${activity.tone}`]}`}>{activity.status}</span>
                </article>
              ))}
            </div>
          </section>

          <p className={styles.footerNote}>A clearer way to procure, bid, and build trust.</p>
        </main>
      </div>
    </div>
  );
}
