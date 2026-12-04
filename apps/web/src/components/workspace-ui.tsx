import type { ReactNode } from "react";
import styles from "./workspace-content.module.css";

export function WorkspacePageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <header className={styles.toolbar}>
      <div className={styles.userWelcome}>
        {eyebrow && <span className={styles.kicker}>{eyebrow}</span>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className={styles.account}>{actions}</div>}
    </header>
  );
}

export function WorkspacePanel({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`${styles.panel} ${className ?? ""}`}>
      <header className={styles.panelHeader}>
        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}

export function WorkspaceFormField({ label, children }: { label: string; children: ReactNode }) {
  return <label className={styles.field}>{label}{children}</label>;
}

export function WorkspaceSubmitButton({
  children = "Submit",
  disabled = false,
}: {
  children?: ReactNode;
  disabled?: boolean;
}) {
  return <button className={styles.primaryButton} disabled={disabled} type="submit">{children}</button>;
}

export function WorkspaceEmptyState({
  children,
  variant = "default",
}: {
  children: ReactNode;
  variant?: "default" | "plain";
}) {
  return <p className={`${styles.empty} ${variant === "plain" ? styles.emptyPlain : ""}`}>{children}</p>;
}

export function WorkspaceLoadingState({
  children = "Loading…",
  variant = "inline",
}: {
  children?: ReactNode;
  variant?: "inline" | "page";
}) {
  if (variant === "page") {
    return (
      <div aria-live="polite" className={styles.loadingPage} role="status">
        <span aria-hidden="true" className={styles.loadingSpinner} />
        <span>{children}</span>
      </div>
    );
  }

  return <p aria-live="polite" className={styles.loading} role="status">{children}</p>;
}

export function WorkspaceErrorState({ children }: { children: ReactNode }) {
  return <p className={`${styles.notice} ${styles.error}`} role="alert">{children}</p>;
}

export type WorkspaceTableColumn<Row> = {
  key: string;
  header: string;
  render: (row: Row) => ReactNode;
};

export function WorkspaceTable<Row>({
  label,
  rows,
  columns,
  rowKey,
  emptyMessage,
  loading = false,
}: {
  label: string;
  rows: Row[];
  columns: WorkspaceTableColumn<Row>[];
  rowKey: (row: Row) => string;
  emptyMessage: string;
  loading?: boolean;
}) {
  if (loading) return <WorkspaceLoadingState>Loading {label.toLowerCase()}…</WorkspaceLoadingState>;
  if (!rows.length) return <WorkspaceEmptyState>{emptyMessage}</WorkspaceEmptyState>;

  return (
    <div className={styles.tableWrap} role="region" aria-label={label} tabIndex={0}>
      <table className={styles.dataTable}>
        <thead>
          <tr>{columns.map((column) => <th key={column.key} scope="col">{column.header}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((column) => <td key={column.key}>{column.render(row)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
