"use client";

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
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
  onLogout: () => void;
  onSelectSection: (section: string) => void;
};

type ListResponse<T> = { total: number; tenders?: T[]; users?: T[]; logs?: T[] };
type Stats = Record<string, number>;
type Notice = { kind: "success" | "error"; text: string };

function messageFrom(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

function formatLocalDateTime(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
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

export default function WorkspaceContent({ section, role, user, onLogout, onSelectSection }: Props) {
  const [organizationId, setOrganizationId] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [minimumSubmissionDeadline, setMinimumSubmissionDeadline] = useState("");
  const [submissionDeadline, setSubmissionDeadline] = useState("");
  const [openingDate, setOpeningDate] = useState("");
  const [data, setData] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [selectedTender, setSelectedTender] = useState<Tender | null>(null);

  useEffect(() => setOrganizationId(getOrganizationId(user.id)), [user.id]);
  useEffect(() => setMinimumSubmissionDeadline(formatLocalDateTime(new Date())), []);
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
      } else if (section === "Overview" && role === "BUYER" && organizationId) {
        setData(await apiRequest<ListResponse<Tender>>(`/tenders/my-tenders${queryString({ buyerOrgId: organizationId, limit: 50 })}`));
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
        section === "Organization" || section === "Overview") {
      void loadData();
    }
  }, [loadData, section]);

  async function runAction<T>(event: FormEvent<HTMLFormElement>, action: (values: FormData) => Promise<T>, success: (value: T) => string) {
    event.preventDefault();
    setNotice(null);
    try {
      const result = await action(new FormData(event.currentTarget));
      setData(result);
      setNotice({ kind: "success", text: success(result) });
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
      if (role === "ADMIN" && data && !Array.isArray(data)) {
        return <Panel title="Platform overview" description="Live statistics from the administration API."><MetricGrid values={data as Stats} /></Panel>;
      }
      if (role === "BUYER" && !organizationId) {
        return <EmptyState variant="plain">Create or add your buyer organization in Organization to see its tenders here.</EmptyState>;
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
      if (role === "BUYER" && data) {
        const tenders = (data as ListResponse<Tender>).tenders;
        return (
          <Panel title="Your tenders" description={`${(data as ListResponse<Tender>).total ?? tenders?.length ?? 0} tenders`}>
            {tenders?.length ? (
              <div className={styles.recordList}>
                {tenders.map((tender) => <TenderCard tender={tender} key={tender.id} />)}
              </div>
            ) : <EmptyState>No tenders yet. Create your first tender.</EmptyState>}
          </Panel>
        );
      }
      return <Panel title="Welcome to your workspace" description="Use the navigation to manage your procurement activity."><p className={styles.helpText}>Your workspace is connected to the procurement API. Choose a section to load live records and perform actions.</p></Panel>;
    }

    if (section === "Tenders" || section === "Browse tenders" || section === "My tenders") {
      const rows = (data as ListResponse<Tender> | null)?.tenders;
      const isPublic = section !== "My tenders";
      return (
        <Panel title={section} description={isPublic ? "Public opportunities loaded from the API." : "Tenders belonging to your buyer organization."}>
          {isPublic && <form className={styles.inlineForm} onSubmit={(event) => { event.preventDefault(); setAppliedSearch(search); }}><input aria-label="Search tenders" onChange={(event) => setSearch(event.target.value)} placeholder="Search title or description" value={search} /><button className={styles.secondaryButton} type="submit">Search</button></form>}
          {section === "My tenders" && !organizationId ? (
            <EmptyState>Add a buyer organization in Organization to load tenders.</EmptyState>
          ) : (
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
          )}
          {selectedTender && <div className={styles.modalBackdrop} role="presentation"><form className={styles.modal} onSubmit={(event) => void runAction(event, (values) => apiRequest<Bid>(`/tenders/${selectedTender.id}/bids`, { method: "POST", body: JSON.stringify({ bidderOrgId: values.get("bidderOrgId"), technicalProposal: values.get("technicalProposal"), financialProposalAmount: Number(values.get("financialProposalAmount")) }) }), () => { setSelectedTender(null); return "Bid submitted successfully."; })}><button aria-label="Close" className={styles.closeButton} onClick={() => setSelectedTender(null)} type="button">×</button><h2>Submit a sealed bid</h2><p>{selectedTender.title}</p><FormField label="Vendor organization ID"><input defaultValue={organizationId} name="bidderOrgId" required /></FormField><FormField label="Technical proposal"><textarea minLength={20} name="technicalProposal" required rows={4} /></FormField><FormField label="Financial proposal amount"><input min="0.01" name="financialProposalAmount" required step="0.01" type="number" /></FormField><SubmitButton>Submit sealed bid</SubmitButton></form></div>}
        </Panel>
      );
    }

    if (section === "Create tender") {
      return (
        <Panel className={styles.glassFormPanel} title="Create a tender" description="Creates a draft; publish it after reviewing the details.">
          <form className={styles.formGrid} onSubmit={(event) => {
            if (!organizationId) {
              event.preventDefault();
              return;
            }
            void runAction(event, (values) => {
              const submission = new Date(String(values.get("submissionDeadline")));
              const opening = new Date(String(values.get("openingDate")));
              if (!Number.isFinite(submission.getTime()) || !Number.isFinite(opening.getTime())) {
                throw new Error("Enter valid submission and opening dates.");
              }
              if (submission <= new Date()) {
                throw new Error("Submission deadline must be in the future.");
              }
              if (opening < submission) {
                throw new Error("Opening date must be on or after the submission deadline.");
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
            }, (tender) => `Draft created: ${tender.title}`);
          }}>
            {!organizationId && (
              <div className={styles.createTenderRequirement} role="status">
                <span>Set up a buyer organization before creating a tender.</span>
                <button className={styles.secondaryButton} onClick={() => onSelectSection("Organization")} type="button">
                  Go to Organization
                </button>
              </div>
            )}
            <FormField label="Tender title"><input minLength={5} name="title" required /></FormField>
            <FormField label="Estimated budget"><input min="1" name="estimatedBudget" step="0.01" type="number" /></FormField>
            <FormField label="Submission deadline"><input min={minimumSubmissionDeadline} name="submissionDeadline" onChange={(event) => {
              const value = event.target.value;
              setSubmissionDeadline(value);
              setOpeningDate((current) => current && current < value ? "" : current);
            }} required type="datetime-local" value={submissionDeadline} /></FormField>
            <FormField label="Opening date"><input min={submissionDeadline || minimumSubmissionDeadline} name="openingDate" onChange={(event) => setOpeningDate(event.target.value)} required type="datetime-local" value={openingDate} /></FormField>
            <FormField label="Description"><textarea minLength={20} name="description" required rows={5} /></FormField>
            <SubmitButton disabled={!organizationId}>Create draft</SubmitButton>
          </form>
        </Panel>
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
        <Panel title="Open and review bids" description="Only open bids after the submission deadline.">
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
        </Panel>
      );
    }

    if (section === "Evaluations") {
      return <Panel title="Bid evaluations" description="Evaluation scores use the API's 60% technical and 40% financial weighting."><form className={styles.inlineForm} onSubmit={(event) => void runAction(event, (values) => apiRequest<unknown>(`/tenders/${String(values.get("tenderId"))}/evaluations`), () => "Evaluation summary loaded.")}><FormField label="Tender ID"><input name="tenderId" required /></FormField><SubmitButton>Load summary</SubmitButton></form><form className={styles.formGrid} onSubmit={(event) => void runAction(event, (values) => apiRequest(`/bids/${String(values.get("bidId"))}/evaluations`, { method: "POST", body: JSON.stringify({ technicalScore: Number(values.get("technicalScore")), financialScore: Number(values.get("financialScore")), comments: values.get("comments") }) }), () => "Evaluation submitted.")}><FormField label="Bid ID"><input name="bidId" required /></FormField><FormField label="Technical score (0–100)"><input max="100" min="0" name="technicalScore" required type="number" /></FormField><FormField label="Financial score (0–100)"><input max="100" min="0" name="financialScore" required type="number" /></FormField><FormField label="Comments"><textarea maxLength={2000} name="comments" rows={3} /></FormField><SubmitButton>Submit evaluation</SubmitButton></form>{data !== null && <pre className={styles.jsonResult}>{JSON.stringify(data, null, 2)}</pre>}</Panel>;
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
    <div className={`${styles.content} ${section === "Overview" && role === "BUYER" && !organizationId ? styles.organizationPrompt : ""}`}>
      <WorkspacePageHeader
        eyebrow={role === "BUYER" && section === "Overview" ? "" : `${role.replace("BIDDER", "VENDOR")} WORKSPACE`}
        title={section === "Overview" ? `Welcome, ${user.firstName}` : section}
        description={role === "BUYER" && section === "Overview" ? "" : "Manage your procurement activity from one place."}
        actions={
          <>
            <span>{user.email}</span>
            <button className={styles.secondaryButton} onClick={onLogout} type="button">Sign out</button>
          </>
        }
      />
      {noticeBlock()}
      {loading && !["Tenders", "Browse tenders", "My tenders", "My bids", "Users", "Audit logs"].includes(section) && (
        <WorkspaceLoadingState>Loading from API…</WorkspaceLoadingState>
      )}
      {sectionContent()}
      {role === "BUYER" && section === "Overview" && (
        <div className={styles.overviewActions}>
          <button className={styles.overviewAction} onClick={() => onSelectSection("Create tender")} type="button">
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
