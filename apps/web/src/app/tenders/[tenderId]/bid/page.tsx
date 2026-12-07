"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { apiRequest, getOrganizationId, getSession, type Bid, type Session, type Tender } from "@/lib/api";
import styles from "./page.module.css";

export default function BidSubmissionPage() {
  const { tenderId } = useParams<{ tenderId: string }>();
  const [tender, setTender] = useState<Tender | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [organizationId, setOrganizationIdValue] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    setSession(getSession());
    let active = true;

    async function loadTender() {
      try {
        const result = await apiRequest<Tender>(`/tenders/${encodeURIComponent(tenderId)}/public`);
        if (active) setTender(result);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load tender details.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadTender();
    return () => { active = false; };
  }, [tenderId]);

  useEffect(() => {
    if (session) setOrganizationIdValue(getOrganizationId(session.user.id));
  }, [session]);

  async function submitBid(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!tender) return;
    setError("");
    setSubmitting(true);

    const values = new FormData(event.currentTarget);
    try {
      await apiRequest<Bid>(`/tenders/${encodeURIComponent(tender.id)}/bids`, {
        method: "POST",
        body: JSON.stringify({
          bidderOrgId: values.get("bidderOrgId"),
          technicalProposal: values.get("technicalProposal"),
          financialProposalAmount: Number(values.get("financialProposalAmount")),
        }),
      });
      setSuccess(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not submit your bid.");
    } finally {
      setSubmitting(false);
    }
  }

  function continueToSignIn() {
    window.localStorage.setItem("bidly-pending-bid-url", window.location.pathname);
  }

  const canBid = session?.user.role === "BIDDER";
  const isOpen = tender?.status === "OPEN_FOR_BIDDING";

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <a className={styles.brand} href="/tenders">TenderLK</a>
        <nav>
          <a href="/tenders">Browse tenders</a>
          <a className={styles.workspaceLink} href="/dashboard">Workspace</a>
        </nav>
      </header>
      <section className={styles.content}>
        <a className={styles.backLink} href="/tenders">← Back to tenders</a>
        <div className={styles.layout}>
          <aside className={styles.intro}>
            <span className={styles.eyebrow}>SECURE BID SUBMISSION</span>
            <h1>Make your proposal count.</h1>
            <p>Submit your technical and financial proposal securely for this tender.</p>
          </aside>
          <section aria-labelledby="bid-title" className={styles.formPanel}>
            <span className={styles.eyebrow}>PLACE A BID</span>
            <h2 id="bid-title">{loading ? "Loading tender…" : tender?.title ?? "Tender unavailable"}</h2>
            {tender && (
              <>
                <p className={styles.description}>{tender.description}</p>
                <dl className={styles.details}>
                  <dt>Status</dt><dd>{tender.status.replace(/_/g, " ")}</dd>
                  <dt>Buyer</dt><dd>{tender.buyerOrg?.name ?? tender.buyerOrgId}</dd>
                  <dt>Submission deadline</dt><dd>{new Date(tender.submissionDeadline).toLocaleString()}</dd>
                </dl>
              </>
            )}
            {error && <p className={styles.error} role="alert">{error}</p>}
            {!loading && tender && !session && (
              <div className={styles.notice}>
                <p>Sign in with a vendor account to submit a bid.</p>
                <a className={styles.submitButton} href="/" onClick={continueToSignIn}>Sign in to continue</a>
              </div>
            )}
            {!loading && session && !canBid && (
              <p className={styles.notice} role="alert">A vendor account is required to submit a bid.</p>
            )}
            {!loading && canBid && tender && !isOpen && (
              <p className={styles.notice} role="status">This tender is not currently accepting bids.</p>
            )}
            {success ? (
              <div className={styles.success} role="status">
                <p>Your bid was submitted successfully.</p>
                <a href="/dashboard?section=My%20bids">View my bids</a>
              </div>
            ) : canBid && isOpen && (
              <form className={styles.form} onSubmit={(event) => void submitBid(event)}>
                <label>
                  Vendor organization ID
                  <input
                    name="bidderOrgId"
                    onChange={(event) => setOrganizationIdValue(event.target.value)}
                    required
                    value={organizationId}
                  />
                </label>
                <label>
                  Technical proposal
                  <textarea minLength={20} name="technicalProposal" required rows={5} />
                </label>
                <label>
                  Financial proposal amount
                  <input min="0.01" name="financialProposalAmount" required step="0.01" type="number" />
                </label>
                <button className={styles.submitButton} disabled={submitting} type="submit">
                  {submitting ? "Submitting…" : "Submit sealed bid"}
                </button>
              </form>
            )}
          </section>
        </div>
      </section>
    </main>
  );
}
