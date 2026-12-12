"use client";

import { useCallback, useEffect, useRef, useState, type ComponentProps, type FormEvent, type ReactNode } from "react";
import {
  apiRequest,
  getOrganizationId,
  queryString,
  saveOrganizationId,
  type Bid,
  type Organization,
  type Tender,
  type User,
  type UserRole,
} from "@/lib/api";
import {
  WorkspaceEmptyState as EmptyState,
  WorkspaceErrorState,
  WorkspaceFormField as FormField,
  WorkspaceLoadingState,
  WorkspacePageHeader,
  WorkspacePanel as Panel,
  WorkspaceSubmitButton as SubmitButton,
  WorkspaceTable,
} from "@/components/workspace-ui";
import styles from "./workspace-content.module.css";

type Props = {
  section: string;
  role: UserRole;
  user: User;
  onBack: () => void;
  onSelectSection: (section: string) => void;
};

type ListResponse<T> = { total: number; tenders?: T[]; users?: T[]; logs?: T[] };
type Stats = Record<string, number>;
type Notice = { kind: "success" | "error"; text: string };

function messageFrom(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

function formatLocalDate(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

function localEndOfDay(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day, 23, 59, 59, 999);
}

function DateInput({
  calendarLabel,
  ...inputProps
}: { calendarLabel: string } & Omit<ComponentProps<"input">, "type">) {
  const inputRef = useRef<HTMLInputElement>(null);

  function openPicker() {
    const input = inputRef.current;
    if (!input) return;
    if (typeof input.showPicker === "function") {
      input.showPicker();
    } else {
      input.focus();
      input.click();
    }
  }

  return (
    <div className={styles.dateTimeInputWrap}>
      <input {...inputProps} ref={inputRef} type="date" />
      <button
        aria-label={`Choose ${calendarLabel}`}
        className={styles.dateTimePickerButton}
        onClick={openPicker}
        type="button"
      >
        <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
          <rect height="17" rx="2" stroke="currentColor" strokeWidth="1.8" width="18" x="3" y="4.5" />
          <path d="M8 2.5v4M16 2.5v4M3 9h18" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
          <path d="M7 12.5h2v2H7zM11 12.5h2v2h-2zM15 12.5h2v2h-2z" fill="currentColor" />
        </svg>
      </button>
    </div>
  );
}

function Records<T>({
  rows,
  empty,
  render,
  loading = false,
  loadingMessage = "Loading…",
}: {
  rows: T[] | undefined;
  empty: string;
  render: (row: T, index: number) => ReactNode;
  loading?: boolean;
  loadingMessage?: string;
}) {
  if (loading) return <WorkspaceLoadingState>{loadingMessage}</WorkspaceLoadingState>;
  if (!rows?.length) return <EmptyState>{empty}</EmptyState>;
  return <div className={styles.recordList}>{rows.map(render)}</div>;
}

function MetricGrid({ values }: { values: Record<string, number> }) {
  return (
    <div className={styles.statsGrid}>
      {Object.entries(values).map(([label, value]) => (
        <article className={styles.stat} key={label}>
          <span>{label.replace(/([A-Z])/g, " $1")}</span>
          <strong>{Number.isFinite(value) ? value.toLocaleString() : "—"}</strong>
        </article>
      ))}
    </div>
  );
}

function WorkflowFormLayout({
  id,
  eyebrow,
  title,
  description,
  pitch,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  pitch: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className={styles.workflowFormLayout}>
      <aside className={styles.workflowFormAside}>
        <div className={styles.workflowFormBrand}>
          <span aria-hidden="true" className={styles.workflowFormBrandMark}>T</span>
          <span>TenderLK</span>
        </div>
        <div className={styles.workflowFormPitch}>
          <span className={styles.workflowFormEyebrow}>PROCUREMENT WORKSPACE</span>
          <h2>{pitch}</h2>
          <p>Keep procurement decisions clear, secure, and moving forward.</p>
        </div>
        <span aria-hidden="true" className={styles.workflowFormOrb} />
      </aside>
      <div className={styles.workflowFormMain}>
        <div className={styles.workflowFormTopline}>
          <span>{eyebrow}</span>
          <span className={styles.workflowFormBadge}>SECURE</span>
        </div>
        <header className={styles.workflowFormHeader}>
          <h2 id={id}>{title}</h2>
          <p>{description}</p>
        </header>
        <div className={styles.workflowFormContent}>{children}</div>
      </div>
    </section>
  );
}

function TenderCard({ tender, action }: { tender: Tender; action?: ReactNode }) {
  return (
    <article className={styles.record} key={tender.id}>
      <div className={styles.recordMain}>
        <h3>{tender.title}</h3>
        <p>{tender.category} · {tender.buyerOrg?.name ?? tender.buyerOrgId}</p>
        <p className={styles.recordDescription}>{tender.description}</p>
      </div>
      <div className={styles.recordMeta}>
        <span className={styles.status}>{tender.status.replace(/_/g, " ")}</span>
        <span>Deadline {new Date(tender.submissionDeadline).toLocaleDateString()}</span>
        {tender.estimatedBudget != null && <span>Budget {Number(tender.estimatedBudget).toLocaleString()}</span>}
        {action}
      </div>
    </article>
  );
}

export default function WorkspaceContent({ section, role, user, onBack, onSelectSection }: Props) {
  const [organizationId, setOrganizationId] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [minimumSubmissionDeadline, setMinimumSubmissionDeadline] = useState("");
  const [submissionDeadline, setSubmissionDeadline] = useState("");
  const [openingDate, setOpeningDate] = useState("");
  const [data, setData] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [draftSuccessTitle, setDraftSuccessTitle] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [selectedTender, setSelectedTender] = useState<Tender | null>(null);

  useEffect(() => setOrganizationId(getOrganizationId(user.id)), [user.id]);
  useEffect(() => setMinimumSubmissionDeadline(formatLocalDate(new Date())), []);
  useEffect(() => {
    if (section === "Organization" && !organizationId && !registrationNumber) {
      setRegistrationNumber(`ORG-${window.crypto.randomUUID().toUpperCase()}`);
    }
  }, [organizationId, registrationNumber, section]);
  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  const loadData = useCallback(async () => {
    setNotice(null);
    setData(null);
    setLoading(true);
    try {
      if (section === "Overview" && role === "ADMIN") {
        setData(await apiRequest<Stats>("/admin/stats"));
      } else if (section === "Overview" && role === "BIDDER") {
        setData(await apiRequest<Bid[]>("/bids/my-bids"));
      } else if (section === "Tenders" || section === "Browse tenders") {
        setData(await apiRequest<ListResponse<Tender>>(`/tenders${queryString({ search: appliedSearch, limit: 50 })}`));
      } else if (section === "My tenders" && organizationId) {
        setData(await apiRequest<ListResponse<Tender>>(`/tenders/my-tenders${queryString({ buyerOrgId: organizationId, limit: 50 })}`));
      } else if (section === "My bids") {
        setData(await apiRequest<Bid[]>("/bids/my-bids"));
      } else if (section === "Users") {
        setData(await apiRequest<ListResponse<User>>("/admin/users?limit=50"));
      } else if (section === "Audit logs") {
        setData(await apiRequest<ListResponse<Record<string, unknown>>>("/admin/audit-logs?limit=50"));
      } else if (section === "Organization" && organizationId) {
        setData(await apiRequest<Organization>(`/organizations/${organizationId}`));
      }
    } catch (error) {
      setNotice({ kind: "error", text: messageFrom(error) });
    } finally {
      setLoading(false);
    }
  }, [appliedSearch, organizationId, role, section, reloadKey]);

  useEffect(() => {
    if (section === "Tenders" || section === "Browse tenders" || section === "My tenders" ||
        section === "My bids" || section === "Users" || section === "Audit logs" ||
        section === "Organization" || (section === "Overview" && role !== "BUYER")) {
      void loadData();
    }
  }, [loadData, section]);

  async function runAction<T>(
    event: FormEvent<HTMLFormElement>,
    action: (values: FormData) => Promise<T>,
    success: (value: T) => string,
    onSuccess?: (value: T) => void,
    showSuccessNotice = true,
  ) {
    event.preventDefault();
    setNotice(null);
    try {
      const result = await action(new FormData(event.currentTarget));
      setData(result);
      if (showSuccessNotice) setNotice({ kind: "success", text: success(result) });
      onSuccess?.(result);
      reload();
    } catch (error) {
      setNotice({ kind: "error", text: messageFrom(error) });
    }
  }

  async function withdrawBid(bidId: string) {
    try {
      await apiRequest<Bid>(`/bids/${bidId}/withdraw`, { method: "PATCH" });
      setNotice({ kind: "success", text: "Bid withdrawn." });
      reload();
    } catch (error) {
      setNotice({ kind: "error", text: messageFrom(error) });
    }
  }

  async function updateUserStatus(userId: string, status: string) {
    try {
      await apiRequest<User>(`/admin/users/${userId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setNotice({ kind: "success", text: "User status updated." });
      reload();
    } catch (error) {
      setNotice({ kind: "error", text: messageFrom(error) });
    }
  }

  function noticeBlock() {
    if (!notice) return null;
    if (notice.kind === "error") return <WorkspaceErrorState>{notice.text}</WorkspaceErrorState>;
    return <p className={`${styles.notice} ${styles.success}`} role="status">{notice.text}</p>;
  }

  function organizationIdField() {
    return (
      <FormField label="Organization ID">
        <input key={organizationId || "new"} defaultValue={organizationId} name="organizationId" placeholder="Optional: enter an existing organization UUID" required={Boolean(organizationId)} />
      </FormField>
    );
  }

  function sectionContent() {
    if (section === "Overview") {
      if (role === "BUYER") return null;
      if (role === "ADMIN" && data && !Array.isArray(data)) {
        return <Panel title="Platform overview" description="Live statistics from the administration API."><MetricGrid values={data as Stats} /></Panel>;
      }
      if (role === "BIDDER" && Array.isArray(data)) {
        const bids = data as Bid[];
        return (
          <Panel title="Your bids" description="Latest bid activity from your account.">
            {bids.length ? (
              <div className={styles.recordList}>
                {bids.map((bid) => (
                  <article className={styles.record} key={bid.id}>
                    <div><h3>Bid {bid.id.slice(0, 8)}</h3><p>Tender {bid.tenderId}</p></div>
                    <span className={styles.status}>{bid.status.replace(/_/g, " ")}</span>
                  </article>
                ))}
              </div>
            ) : <EmptyState>You have not submitted any bids yet.</EmptyState>}
          </Panel>
        );
      }
      return <Panel title="Welcome to your workspace" description="Use the navigation to manage your procurement activity."><p className={styles.helpText}>Your workspace is connected to the procurement API. Choose a section to load live records and perform actions.</p></Panel>;
    }

    if (section === "Tenders" || section === "Browse tenders" || section === "My tenders") {
      const rows = (data as ListResponse<Tender> | null)?.tenders;
      const isPublic = section !== "My tenders";
      if (section === "My tenders" && !organizationId) {
        return (
          <section aria-labelledby="my-tenders-title" className={`${styles.createTenderLayout} ${styles.myTendersLayout}`}>
            <aside className={styles.createTenderAside}>
              <div className={styles.createTenderBrand}>
                <span aria-hidden="true" className={styles.createTenderBrandMark}>T</span>
                <span>TenderLK</span>
              </div>
              <div className={styles.createTenderPitch}>
                <span className={styles.createTenderEyebrow}>PROCUREMENT WORKSPACE</span>
                <h2>Keep every tender organized.</h2>
                <p>Manage your opportunities and keep procurement moving from one secure workspace.</p>
              </div>
              <span aria-hidden="true" className={styles.createTenderOrb} />
            </aside>
            <div className={styles.createTenderFormSide}>
              <div className={styles.createTenderFormTopline}>
                <span>BUYER WORKSPACE</span>
                <span className={styles.createTenderDraftBadge}>SETUP REQUIRED</span>
              </div>
              <header className={styles.createTenderFormHeader}>
                <h2 id="my-tenders-title">My tenders</h2>
                <p>Tenders belonging to your buyer organization.</p>
              </header>
              <p className={styles.myTendersEmpty} role="status">
                Add a buyer organization in Organization to load tenders.
              </p>
            </div>
          </section>
        );
      }

      return (
        <Panel
          title={section}
          description={isPublic ? "Public opportunities loaded from the API." : "Tenders belonging to your buyer organization."}
        >
          {isPublic && <form className={styles.inlineForm} onSubmit={(event) => { event.preventDefault(); setAppliedSearch(search); }}><input aria-label="Search tenders" onChange={(event) => setSearch(event.target.value)} placeholder="Search title or description" value={search} /><button className={styles.secondaryButton} type="submit">Search</button></form>}
          <Records
            rows={rows}
            empty="No tenders found."
            loading={loading}
            loadingMessage="Loading tenders…"
            render={(tender) => {
              const action = role === "BIDDER" && tender.status === "OPEN_FOR_BIDDING"
                ? <button className={styles.secondaryButton} onClick={() => setSelectedTender(tender)} type="button">Submit bid</button>
                : section === "My tenders" && tender.status === "DRAFT"
                  ? <button className={styles.secondaryButton} onClick={() => void apiRequest<Tender>(`/tenders/${tender.id}/publish`, { method: "PATCH" }).then(() => { setNotice({ kind: "success", text: "Tender published for bidding." }); reload(); }).catch((error: unknown) => setNotice({ kind: "error", text: messageFrom(error) }))} type="button">Publish</button>
                  : section === "My tenders" && ["PUBLISHED", "OPEN_FOR_BIDDING"].includes(tender.status)
                    ? <button className={styles.secondaryButton} onClick={() => void apiRequest<Tender>(`/tenders/${tender.id}/cancel`, { method: "PATCH" }).then(() => { setNotice({ kind: "success", text: "Tender cancelled." }); reload(); }).catch((error: unknown) => setNotice({ kind: "error", text: messageFrom(error) }))} type="button">Cancel tender</button>
                    : undefined;
              return <TenderCard action={action} key={tender.id} tender={tender} />;
            }}
          />
          {selectedTender && <div className={styles.modalBackdrop} role="presentation"><form className={styles.modal} onSubmit={(event) => void runAction(event, (values) => apiRequest<Bid>(`/tenders/${selectedTender.id}/bids`, { method: "POST", body: JSON.stringify({ bidderOrgId: values.get("bidderOrgId"), technicalProposal: values.get("technicalProposal"), financialProposalAmount: Number(values.get("financialProposalAmount")) }) }), () => { setSelectedTender(null); return "Bid submitted successfully."; })}><button aria-label="Close" className={styles.closeButton} onClick={() => setSelectedTender(null)} type="button">×</button><h2>Submit a sealed bid</h2><p>{selectedTender.title}</p><FormField label="Vendor organization ID"><input defaultValue={organizationId} name="bidderOrgId" required /></FormField><FormField label="Technical proposal"><textarea minLength={20} name="technicalProposal" required rows={4} /></FormField><FormField label="Financial proposal amount"><input min="0.01" name="financialProposalAmount" required step="0.01" type="number" /></FormField><SubmitButton>Submit sealed bid</SubmitButton></form></div>}
        </Panel>
      );
    }

    if (section === "Create tender") {
      return (
        <section aria-labelledby="create-tender-title" className={styles.createTenderLayout}>
          <aside className={styles.createTenderAside}>
            <div className={styles.createTenderBrand}>
              <span aria-hidden="true" className={styles.createTenderBrandMark}>T</span>
              <span>TenderLK</span>
            </div>
            <div className={styles.createTenderPitch}>
              <span className={styles.createTenderEyebrow}>PROCUREMENT WORKSPACE</span>
              <h2>Bring the right opportunity to<span className={styles.createTenderAccent}> market.</span></h2>
              <p>Set clear expectations, invite stronger bids, and move your procurement forward with confidence.</p>
            </div>
            <span aria-hidden="true" className={styles.createTenderOrb} />
          </aside>
          <div className={styles.createTenderFormSide}>
            <div className={styles.createTenderFormTopline}>
              <span>NEW OPPORTUNITY</span>
              <span className={styles.createTenderDraftBadge}>DRAFT</span>
            </div>
            <header className={styles.createTenderFormHeader}>
              <h2 id="create-tender-title">Create a tender</h2>
              <p>Add the key details now. You can review and publish the draft later.</p>
            </header>
            <form className={`${styles.formGrid} ${styles.createTenderForm}`} onSubmit={(event) => {
              if (!organizationId) {
                event.preventDefault();
                return;
              }
              void runAction(event, (values) => {
                const submission = localEndOfDay(String(values.get("submissionDeadline")));
                const opening = localEndOfDay(String(values.get("openingDate")));
                if (!Number.isFinite(submission.getTime()) || !Number.isFinite(opening.getTime())) {
                  throw new Error("Enter valid submission and opening dates.");
                }
                if (submission <= new Date()) {
                  throw new Error("Submission deadline must be in the future.");
                }
                if (opening < submission) {
                  throw new Error("openingDate: Bid opening date must be on or after the submission deadline.");
                }
                return apiRequest<Tender>("/tenders", {
                  method: "POST",
                  body: JSON.stringify({
                    title: values.get("title"),
                    description: values.get("description"),
                    category: "General",
                    estimatedBudget: values.get("estimatedBudget") ? Number(values.get("estimatedBudget")) : undefined,
                    submissionDeadline: submission.toISOString(),
                    openingDate: opening.toISOString(),
                    buyerOrgId: organizationId,
                  }),
                });
              }, (tender) => `Draft created: ${tender.title}`, (tender) => setDraftSuccessTitle(tender.title), false);
            }}>
              {!organizationId && (
                <div className={styles.createTenderRequirement} role="status">
                  <span>Set up a buyer organization before creating a tender.</span>
                  <button className={styles.secondaryButton} onClick={() => onSelectSection("Organization")} type="button">
                    Go to Organization
                  </button>
                </div>
              )}
              <FormField label="Tender title"><input minLength={5} name="title" placeholder="e.g. Office supplies for 2027" required /></FormField>
              <FormField label="Estimated budget"><input min="1" name="estimatedBudget" placeholder="Optional" step="0.01" type="number" /></FormField>
              <FormField label="Submission deadline"><DateInput calendarLabel="submission deadline date" min={minimumSubmissionDeadline} name="submissionDeadline" onChange={(event) => {
                const value = event.target.value;
                setSubmissionDeadline(value);
                setOpeningDate((current) => current && value && current < value ? "" : current);
              }} required value={submissionDeadline} /></FormField>
              <FormField label="Bid opening date"><DateInput calendarLabel="bid opening date" min={submissionDeadline || minimumSubmissionDeadline} name="openingDate" onChange={(event) => setOpeningDate(event.target.value)} required value={openingDate} /></FormField>
              <FormField label="Description"><textarea minLength={20} name="description" placeholder="Describe the scope, requirements, and important details for bidders." required rows={4} /></FormField>
              <SubmitButton disabled={!organizationId}>Create draft</SubmitButton>
            </form>
            <p className={styles.createTenderFootnote}>Your tender is saved as a draft and won’t be visible to bidders until published.</p>
          </div>
        </section>
      );
    }

    if (section === "Organization") {
      const organization = data as Organization | null;
      return (
        <Panel className={styles.glassFormPanel} title="Organization profile" description="The API has no organization directory. Save the ID it returns to this browser after creation.">
          <form className={styles.formGrid} onSubmit={(event) => void runAction(event, async (values) => {
            const id = String(values.get("organizationId") || "");
            const result = id
              ? await apiRequest<Organization>(`/organizations/${id}`, { method: "PUT", body: JSON.stringify({ name: values.get("name"), address: values.get("address") }) })
              : await apiRequest<Organization>("/organizations", { method: "POST", body: JSON.stringify({ name: values.get("name"), description: values.get("description"), registrationNumber: values.get("registrationNumber"), type: values.get("type"), address: values.get("address") }) });
            saveOrganizationId(result.id, user.id);
            setOrganizationId(result.id);
            return result;
          }, (result) => `Organization saved. ID ${result.id} stored in this browser.`)}>
            {!organizationId && (
              <div className={styles.createTenderRequirement} role="status">
                Create an organization before creating a tender. Your organization ID will be saved to this account.
              </div>
            )}
            {organization && <p className={styles.helpText}>Current organization: <strong>{organization.name}</strong> · {organization.type} · ID {organization.id} · Registration {organization.registrationNumber}</p>}
            {organizationIdField()}
            <FormField label="Organization name"><input defaultValue={organization?.name} minLength={2} name="name" required /></FormField>
            {!organizationId && <><FormField label="Registration number"><input name="registrationNumber" onChange={(event) => setRegistrationNumber(event.target.value)} required value={registrationNumber} /></FormField><FormField label="Organization type"><select defaultValue={role === "BIDDER" ? "VENDOR" : "BUYER"} name="type"><option value="BUYER">Buyer</option><option value="VENDOR">Vendor</option></select></FormField><FormField label="Description"><textarea minLength={10} name="description" required rows={3} /></FormField></>}
            <FormField label="Address"><input defaultValue={organization?.address ?? ""} name="address" /></FormField>
            <SubmitButton disabled={!organizationId && !registrationNumber}>{organizationId ? "Update organization" : "Create organization"}</SubmitButton>
          </form>
        </Panel>
      );
    }

    if (section === "My bids") {
      return (
        <Panel title="My bids" description="Bid details remain sealed until the buyer officially opens bids.">
          <Records
            rows={data as Bid[] | undefined}
            empty="No bids submitted yet."
            loading={loading}
            loadingMessage="Loading bids…"
            render={(bid) => (
              <article className={styles.record} key={bid.id}>
                <div>
                  <h3>Bid for tender {bid.tenderId.slice(0, 8)}</h3>
                  <p>Submitted {new Date(bid.submittedAt).toLocaleString()}</p>
                </div>
                <div className={styles.recordMeta}>
                  <span className={styles.status}>{bid.status.replace(/_/g, " ")}</span>
                  {bid.status !== "WITHDRAWN" && (
                    <button className={styles.secondaryButton} onClick={() => void withdrawBid(bid.id)} type="button">
                      Withdraw
                    </button>
                  )}
                </div>
              </article>
            )}
          />
        </Panel>
      );
    }

    if (section === "Bid opening") {
      return (
        <WorkflowFormLayout
          description="Only open bids after the submission deadline."
          eyebrow="BID MANAGEMENT"
          id="bid-opening-title"
          pitch="Keep every bid secure until opening."
          title="Open and review bids"
        >
          <form
            className={styles.inlineForm}
            onSubmit={(event) => void runAction(
              event,
              (values) => apiRequest<Tender>(`/tenders/${String(values.get("tenderId"))}/open-bids`, { method: "POST" }),
              (result) => `Bids opened for ${result.title}.`,
            )}
          >
            <FormField label="Tender ID"><input name="tenderId" required /></FormField>
            <SubmitButton>Open bids</SubmitButton>
          </form>
          <form
            className={styles.inlineForm}
            onSubmit={(event) => void runAction(
              event,
              (values) => apiRequest<Bid[]>(`/tenders/${String(values.get("tenderId"))}/bids`),
              (bids) => `${bids.length} bids loaded.`,
            )}
          >
            <FormField label="Opened tender ID"><input name="tenderId" required /></FormField>
            <SubmitButton>Load opened bids</SubmitButton>
          </form>
          {Array.isArray(data) && (
            <Records
              rows={data as Bid[]}
              empty="No opened bids."
              render={(bid) => (
                <article className={styles.record} key={bid.id}>
                  <div><h3>{bid.bidderOrg?.name ?? bid.bidderOrgId}</h3><p>{bid.technicalProposal}</p></div>
                  <strong>{Number(bid.financialProposalAmount).toLocaleString()}</strong>
                </article>
              )}
            />
          )}
        </WorkflowFormLayout>
      );
    }

    if (section === "Evaluations") {
      return (
        <WorkflowFormLayout
          description="Scores use the API's 60% technical and 40% financial weighting."
          eyebrow="BID EVALUATION"
          id="bid-evaluation-title"
          pitch="Evaluate every proposal with confidence."
          title="Bid evaluations"
        >
          <form className={styles.inlineForm} onSubmit={(event) => void runAction(event, (values) => apiRequest<unknown>(`/tenders/${String(values.get("tenderId"))}/evaluations`), () => "Evaluation summary loaded.")}>
            <FormField label="Tender ID"><input name="tenderId" required /></FormField>
            <SubmitButton>Load summary</SubmitButton>
          </form>
          <form className={styles.formGrid} onSubmit={(event) => void runAction(event, (values) => apiRequest(`/bids/${String(values.get("bidId"))}/evaluations`, { method: "POST", body: JSON.stringify({ technicalScore: Number(values.get("technicalScore")), financialScore: Number(values.get("financialScore")), comments: values.get("comments") }) }), () => "Evaluation submitted.")}>
            <FormField label="Bid ID"><input name="bidId" required /></FormField>
            <FormField label="Technical score (0–100)"><input max="100" min="0" name="technicalScore" required type="number" /></FormField>
            <FormField label="Financial score (0–100)"><input max="100" min="0" name="financialScore" required type="number" /></FormField>
            <FormField label="Comments"><textarea maxLength={2000} name="comments" rows={3} /></FormField>
            <SubmitButton>Submit evaluation</SubmitButton>
          </form>
          {data !== null && <pre className={styles.jsonResult}>{JSON.stringify(data, null, 2)}</pre>}
        </WorkflowFormLayout>
      );
    }

    if (section === "Awards") {
      return <Panel title="Award tender" description="Choose the winning bid after evaluation is complete."><form className={styles.formGrid} onSubmit={(event) => void runAction(event, (values) => apiRequest(`/tenders/${String(values.get("tenderId"))}/award`, { method: "POST", body: JSON.stringify({ winningBidId: values.get("winningBidId"), awardNotes: values.get("awardNotes") }) }), () => "Award recorded.")}><FormField label="Tender ID"><input name="tenderId" required /></FormField><FormField label="Winning bid ID"><input name="winningBidId" required /></FormField><FormField label="Award notes"><textarea maxLength={2000} name="awardNotes" rows={3} /></FormField><SubmitButton>Confirm award</SubmitButton></form><form className={styles.inlineForm} onSubmit={(event) => void runAction(event, (values) => apiRequest(`/tenders/${String(values.get("tenderId"))}/award`), () => "Award details loaded.")}><FormField label="Awarded tender ID"><input name="tenderId" required /></FormField><SubmitButton>View award</SubmitButton></form>{data !== null && <pre className={styles.jsonResult}>{JSON.stringify(data, null, 2)}</pre>}</Panel>;
    }

    if (section === "Users") {
      const users = (data as ListResponse<User> | null)?.users;
      return (
        <Panel title="User management" description="Admin-only account status controls.">
          <WorkspaceTable
            label="Users"
            rows={users ?? []}
            rowKey={(item) => item.id}
            emptyMessage="No users found."
            loading={loading}
            columns={[
              {
                key: "user",
                header: "User",
                render: (item) => <><strong>{item.firstName} {item.lastName}</strong><span className={styles.tableMuted}>{item.email}</span></>,
              },
              { key: "role", header: "Role", render: (item) => item.role },
              { key: "status", header: "Status", render: (item) => <span className={styles.status}>{item.status}</span> },
              {
                key: "actions",
                header: "Update status",
                render: (item) => (
                  <select
                    aria-label={`Set status for ${item.email}`}
                    defaultValue={item.status}
                    onChange={(event) => void updateUserStatus(item.id, event.target.value)}
                  >
                    <option>ACTIVE</option>
                    <option>INACTIVE</option>
                    <option>SUSPENDED</option>
                  </select>
                ),
              },
            ]}
          />
        </Panel>
      );
    }

    if (section === "Audit logs") {
      const logs = (data as ListResponse<Record<string, unknown>> | null)?.logs;
      return (
        <Panel title="Audit logs" description="Immutable platform events from the admin API.">
          <WorkspaceTable
            label="Audit logs"
            rows={logs ?? []}
            rowKey={(log) => String(log.id ?? `${log.action ?? "event"}-${log.timestamp ?? ""}`)}
            emptyMessage="No audit entries found."
            loading={loading}
            columns={[
              { key: "action", header: "Action", render: (log) => String(log.action ?? "Event") },
              { key: "resource", header: "Resource", render: (log) => String(log.resource ?? "—") },
              { key: "actor", header: "Actor", render: (log) => String(log.userEmail ?? log.userId ?? "System") },
              { key: "time", header: "Time", render: (log) => String(log.timestamp ?? "—") },
              { key: "details", header: "Details", render: (log) => String(log.details ?? "—") },
            ]}
          />
        </Panel>
      );
    }

    if (section === "Recommendations") {
      return <Panel title="Tender recommendations" description="AI recommendations for your vendor organization."><form className={styles.inlineForm} onSubmit={(event) => void runAction(event, (values) => apiRequest(`/recommendations/organizations/${String(values.get("organizationId"))}`), () => "Recommendations loaded.")}>{organizationIdField()}<SubmitButton>Get recommendations</SubmitButton></form>{data !== null && <pre className={styles.jsonResult}>{JSON.stringify(data, null, 2)}</pre>}</Panel>;
    }

    if (section === "Documents") {
      return <Panel title="Document upload" description="Request a signed storage URL. Requires the storage configuration used by the API."><form className={styles.formGrid} onSubmit={(event) => void runAction(event, async (values) => {
        const file = values.get("file");
        if (!(file instanceof File) || file.size === 0) throw new Error("Choose a document to upload.");
        const bucket = String(values.get("bucket"));
        const signed = await apiRequest<{ uploadUrl: string; fileKey: string; documentId: string }>("/documents/upload-url", { method: "POST", body: JSON.stringify({ bucket, fileName: file.name, fileType: file.type || "application/octet-stream", fileSize: file.size, ...(bucket === "tender-documents" ? { tenderId: values.get("tenderId") } : { bidId: values.get("bidId") }), documentType: values.get("documentType") }) });
        const uploaded = await fetch(signed.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type || "application/octet-stream" }, body: file });
        if (!uploaded.ok) throw new Error(`Storage upload failed (${uploaded.status}). Check the API storage configuration.`);
        return signed;
      }, (result) => `Document uploaded. ID ${result.documentId}`)}><FormField label="Bucket"><select name="bucket"><option value="tender-documents">Tender documents</option><option value="bid-submissions">Bid submissions</option></select></FormField><FormField label="Tender ID"><input name="tenderId" /></FormField><FormField label="Bid ID"><input name="bidId" /></FormField><FormField label="Document type"><input name="documentType" /></FormField><FormField label="File"><input accept=".pdf,.doc,.docx,.png,.jpg" name="file" required type="file" /></FormField><SubmitButton>Upload document</SubmitButton></form><form className={styles.inlineForm} onSubmit={(event) => void runAction(event, async (values) => { const result = await apiRequest<{ downloadUrl: string; fileName: string }>(`/documents/${String(values.get("documentId"))}/download-url`); window.open(result.downloadUrl, "_blank", "noopener,noreferrer"); return result; }, (result) => `Download link opened for ${result.fileName}.`)}><FormField label="Document ID"><input name="documentId" required /></FormField><SubmitButton>Get download link</SubmitButton></form></Panel>;
    }

    if (section === "AI analyzer") {
      return <Panel title="Tender document analyzer" description="Upload a PDF or DOCX for analysis by the configured AI service."><form className={styles.formGrid} onSubmit={(event) => void runAction(event, async (values) => { const file = values.get("file"); if (!(file instanceof File) || file.size === 0) throw new Error("Choose a PDF or DOCX file."); const form = new FormData(); form.set("file", file); return apiRequest<unknown>("/tender-analyzer/analyze", { method: "POST", body: form }); }, () => "Analysis completed.")}><FormField label="Tender document"><input accept=".pdf,.docx" name="file" required type="file" /></FormField><SubmitButton>Analyze document</SubmitButton></form>{data !== null && <pre className={styles.jsonResult}>{JSON.stringify(data, null, 2)}</pre>}</Panel>;
    }

    if (section === "Bid AI review") {
      return <Panel title="AI bid review" description="Evaluate compliance and eligibility using the configured AI service."><form className={styles.formGrid} onSubmit={(event) => void runAction(event, (values) => apiRequest(`/bid-compliance/bids/${String(values.get("bidId"))}/check`, { method: "POST", body: JSON.stringify({ tenderRequirements: JSON.parse(String(values.get("requirements"))) as unknown, bidDocumentText: values.get("documentText") }) }), () => "Compliance check completed.")}><FormField label="Bid ID"><input name="bidId" required /></FormField><FormField label="Tender requirements (JSON array)"><textarea defaultValue={'[{"name":"Experience","description":"At least five years of relevant experience","mandatory":true}]'} name="requirements" required rows={4} /></FormField><FormField label="Bid document text"><textarea name="documentText" required rows={5} /></FormField><SubmitButton>Check compliance</SubmitButton></form><form className={styles.formGrid} onSubmit={(event) => void runAction(event, (values) => apiRequest(`/tender-eligibility/bids/${String(values.get("bidId"))}/assess`, { method: "POST", body: JSON.stringify({ eligibilityRequirements: JSON.parse(String(values.get("requirements"))) as unknown, bidderProfile: JSON.parse(String(values.get("profile"))) as unknown, bidDocumentText: values.get("documentText") }) }), () => "Eligibility assessment completed.")}><h3>Eligibility and risk</h3><FormField label="Bid ID"><input name="bidId" required /></FormField><FormField label="Eligibility requirements (JSON array)"><textarea defaultValue={'[{"name":"Registration","description":"Valid business registration","mandatory":true}]'} name="requirements" required rows={3} /></FormField><FormField label="Bidder profile (JSON object)"><textarea defaultValue="{}" name="profile" required rows={2} /></FormField><FormField label="Bid document text"><textarea name="documentText" required rows={4} /></FormField><SubmitButton>Assess eligibility</SubmitButton></form>{data !== null && <pre className={styles.jsonResult}>{JSON.stringify(data, null, 2)}</pre>}</Panel>;
    }

    return <Panel title={section}><EmptyState>This section is not available for your account role.</EmptyState></Panel>;
  }

  return (
    <div className={`${styles.content} ${section === "Overview" ? styles.overviewWithHero : ""} ${section === "Overview" && role === "BUYER" && !organizationId ? styles.organizationPrompt : ""}`}>
      <WorkspacePageHeader
        eyebrow={role === "BUYER" && section === "Overview" ? "" : `${role.replace("BIDDER", "VENDOR")} WORKSPACE`}
        title={section === "Overview" ? `Welcome, ${user.firstName}` : section}
        description={role === "BUYER" && section === "Overview" ? "" : "Manage your procurement activity from one place."}
        actions={<button className={`${styles.secondaryButton} ${section === "Create tender" ? styles.createTenderBackButton : ""}`} onClick={onBack} type="button">← Back</button>}
      />
      {noticeBlock()}
      {draftSuccessTitle && (
        <div aria-live="polite" className={styles.draftSuccessOverlay} role="status">
          <section aria-labelledby="draft-success-title" className={styles.draftSuccessCard}>
            <svg aria-hidden="true" className={styles.draftSuccessIcon} viewBox="0 0 96 96">
              <circle className={styles.draftSuccessCircle} cx="48" cy="48" r="42" />
              <path className={styles.draftSuccessCheck} d="M27 49l14 14 29-31" />
            </svg>
            <h2 id="draft-success-title">Draft created successfully</h2>
            <p><strong>{draftSuccessTitle}</strong> is ready for review.</p>
            <button className={styles.draftSuccessContinue} onClick={() => setDraftSuccessTitle(null)} type="button">
              Continue
            </button>
          </section>
        </div>
      )}
      {loading && !["Tenders", "Browse tenders", "My tenders", "My bids", "Users", "Audit logs"].includes(section) && (
        <WorkspaceLoadingState>Loading from API…</WorkspaceLoadingState>
      )}
      {sectionContent()}
      {role === "BUYER" && section === "Overview" && (
        <div className={styles.overviewActions}>
          <button
            className={styles.overviewAction}
            onClick={() => onSelectSection(organizationId ? "Create tender" : "Organization")}
            type="button"
          >
            <span>Create a tender</span>
            <span aria-hidden="true" className={styles.overviewActionArrow}>→</span>
          </button>
          <a className={styles.overviewAction} href="/tenders">
            <span>Search tenders</span>
            <span aria-hidden="true" className={styles.overviewActionArrow}>→</span>
          </a>
        </div>
      )}
    </div>
  );
}
