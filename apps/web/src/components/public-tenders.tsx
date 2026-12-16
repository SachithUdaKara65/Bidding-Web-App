"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiRequest, queryString, type Tender } from "@/lib/api";
import styles from "./public-tenders.module.css";

type TenderList = { tenders: Tender[]; total: number };
type TenderView = "active" | "closed";

function isActiveTender(tender: Tender) {
  return (
    (tender.status === "PUBLISHED" || tender.status === "OPEN_FOR_BIDDING") &&
    new Date(tender.submissionDeadline).getTime() > Date.now()
  );
}

function isWithinClosedTenderRetention(tender: Tender) {
  const deadline = new Date(tender.submissionDeadline).getTime();
  const now = Date.now();
  const closedRetentionStart = now - 7 * 24 * 60 * 60 * 1000;
  return deadline >= closedRetentionStart && deadline <= now;
}

export default function PublicTenders() {
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [selected, setSelected] = useState<Tender | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [tenderView, setTenderView] = useState<TenderView>("active");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const activeTenders = tenders.filter(isActiveTender);
  const closedTenders = tenders.filter(
    (tender) =>
      tender.status !== "DRAFT" &&
      !isActiveTender(tender) &&
      isWithinClosedTenderRetention(tender)
  );
  const visibleTenders = tenderView === "active" ? activeTenders : closedTenders;

  const load = useCallback(async (values?: { search?: string; category?: string }) => {
    setLoading(true);
    setError("");
    try {
      const result = await apiRequest<TenderList>(`/tenders${queryString({ ...values, limit: 50 })}`);
      setTenders(result.tenders);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load tenders.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function searchTenders(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await load({ search, category });
  }

  async function showDetails(id: string) {
    setError("");
    try {
      setSelected(await apiRequest<Tender>(`/tenders/${id}/public`));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load tender details.");
    }
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <a className={styles.brand} href="/">TenderLK</a>
        <nav><a href="/">Home</a><a className={styles.backToWorkspace} href="/dashboard">← Back to workspace</a></nav>
      </header>
      <section className={styles.hero}>
        <p>PUBLIC OPPORTUNITIES</p>
        <h1>Find your next opportunity.</h1>
        <span>Browse active tenders from the procurement marketplace.</span>
      </section>
      <section className={styles.content}>
        <form className={styles.filters} onSubmit={searchTenders}>
          <label>Search tenders<input onChange={(event) => setSearch(event.target.value)} placeholder="Title or description" value={search} /></label>
          <label>Category<input onChange={(event) => setCategory(event.target.value)} placeholder="e.g. Construction" value={category} /></label>
          <button type="submit">Search</button>
        </form>
        <div aria-label="Filter tenders by status" className={styles.statusTabs} role="group">
          <button aria-pressed={tenderView === "active"} className={tenderView === "active" ? styles.statusTabActive : ""} onClick={() => setTenderView("active")} type="button">
            Active tenders <span>{activeTenders.length}</span>
          </button>
          <button aria-pressed={tenderView === "closed"} className={tenderView === "closed" ? styles.statusTabActive : ""} onClick={() => setTenderView("closed")} type="button">
            Closed tenders <span>{closedTenders.length}</span>
          </button>
        </div>
        {error && <p className={styles.error} role="alert">{error}</p>}
        {loading ? <p className={styles.message}>Loading tenders…</p> : visibleTenders.length ? (
          <div className={styles.list}>
            {visibleTenders.map((tender) => (
              <article className={styles.card} key={tender.id}>
                <div className={styles.cardCopy}>
                  <span className={styles.category}>{tender.category}</span>
                  <h2>{tender.title}</h2>
                  <p>{tender.description}</p>
                  <small>{tender.buyerOrg?.name ?? "Public buyer"} · Closes {new Date(tender.submissionDeadline).toLocaleDateString()}</small>
                </div>
                <div className={styles.cardAside}>
                  <span className={styles.status}>{tender.status.replace(/_/g, " ")}</span>
                  {tender.estimatedBudget != null && <strong>{Number(tender.estimatedBudget).toLocaleString()}</strong>}
                  <button onClick={() => void showDetails(tender.id)} type="button">View details</button>
                </div>
              </article>
            ))}
          </div>
        ) : <p className={styles.message}>No {tenderView} tenders match your search.</p>}
      </section>
      {selected && (
        <div className={styles.backdrop} onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }} role="presentation">
          <section aria-labelledby="detail-title" aria-modal="true" className={styles.dialog} role="dialog">
            <button aria-label="Close tender details" className={styles.close} onClick={() => setSelected(null)} type="button">×</button>
            <span className={styles.category}>{selected.category}</span>
            <h2 id="detail-title">{selected.title}</h2>
            <p>{selected.description}</p>
            <dl><dt>Status</dt><dd>{selected.status.replace(/_/g, " ")}</dd><dt>Buyer</dt><dd>{selected.buyerOrg?.name ?? selected.buyerOrgId}</dd><dt>Submission deadline</dt><dd>{new Date(selected.submissionDeadline).toLocaleString()}</dd><dt>Opening date</dt><dd>{new Date(selected.openingDate).toLocaleString()}</dd></dl>
            <a
              className={styles.cta}
              href={`/tenders/${encodeURIComponent(selected.id)}/bid`}
            >
              Let's place a bid
            </a>
          </section>
        </div>
      )}
    </main>
  );
}
