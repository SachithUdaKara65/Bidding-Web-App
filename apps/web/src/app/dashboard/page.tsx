"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { BidlyFooter, BidlyHeader } from "@/components/bidly-chrome";
import { ImageUploader, type UploadedImageItem } from "@/components/ui/image-uploader";
import {
  apiRequest,
  cancelOrder,
  completeOrder,
  getSession,
  payOrder,
  saveSession,
  type AuctionOrder,
  type Bid,
  type Item,
  type ItemCategory,
  type ItemCondition,
  type ListingAssistResult,
  type OrderStatus,
  type Session,
} from "@/lib/api";

function getOrderStatusBadge(status: OrderStatus): {
  label: string;
  style: { background: string; color: string };
} {
  if (status === "COMPLETED") {
    return { label: "Completed", style: { background: "#b7d94c", color: "#182312" } };
  }
  if (status === "CANCELLED") {
    return { label: "Cancelled", style: { background: "#fee2e2", color: "#991b1b" } };
  }
  return { label: "Pending payment", style: { background: "#fff1d6", color: "#7a4a00" } };
}

type Tab = "selling" | "bids" | "orders" | "admin";
type ListingView = "active" | "drafts";

function formatTimeRemaining(endsAt: string) {
  const remainingMs = new Date(endsAt).getTime() - Date.now();
  if (remainingMs <= 0) return "Closed";

  const totalHours = Math.floor(remainingMs / (1000 * 60 * 60));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  return days > 0 ? `${days}d ${hours}h` : `${Math.max(1, totalHours)}h`;
}

function formatCategory(category: ItemCategory) {
  return category.toLowerCase().replaceAll("_", " ");
}

export default function DashboardPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [tab, setTab] = useState<Tab>("selling");
  const [listingView, setListingView] = useState<ListingView>("active");
  const [createListingOpen, setCreateListingOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  const [myListings, setMyListings] = useState<Item[]>([]);
  const [myBids, setMyBids] = useState<Bid[]>([]);
  const [myOrders, setMyOrders] = useState<{ won: AuctionOrder[]; sold: AuctionOrder[] }>({
    won: [],
    sold: [],
  });
  const [orderBusyId, setOrderBusyId] = useState<string | null>(null);
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [adminStats, setAdminStats] = useState<Record<string, number> | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<ItemCategory>("ELECTRONICS");
  const [condition, setCondition] = useState<ItemCondition>("USED");
  const [startingPrice, setStartingPrice] = useState("100");
  const [minBidIncrement, setMinBidIncrement] = useState("10");
  const [buyNowPrice, setBuyNowPrice] = useState("");
  const [durationHours, setDurationHours] = useState("24");
  const [uploadedImages, setUploadedImages] = useState<UploadedImageItem[]>([]);
  const [creating, setCreating] = useState(false);
  const [assisting, setAssisting] = useState(false);
  const [assistHint, setAssistHint] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedTab = params.get("tab");
    if (
      requestedTab === "selling" ||
      requestedTab === "bids" ||
      requestedTab === "orders" ||
      requestedTab === "admin"
    ) {
      setTab(requestedTab);
    }
    setSession(getSession());
  }, []);

  async function loadDashboardData(activeSession: Session) {
    try {
      const [listings, bids, orders] = await Promise.all([
        apiRequest<Item[]>("/items/my/listings"),
        apiRequest<Bid[]>("/bids/my"),
        apiRequest<{ won: AuctionOrder[]; sold: AuctionOrder[] }>("/orders/my"),
      ]);
      setMyListings(listings);
      setMyBids(bids);
      setMyOrders(orders);

      if (activeSession.user.role === "ADMIN") {
        const stats = await apiRequest<Record<string, number>>("/admin/stats");
        setAdminStats(stats);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard data");
    }
  }

  useEffect(() => {
    if (session) {
      void loadDashboardData(session);
    }
  }, [session]);

  async function handleOrderAction(
    orderId: string,
    action: "pay" | "complete" | "cancel",
    reason?: string
  ) {
    setError("");
    setNotice("");
    setOrderBusyId(orderId);
    try {
      const updated =
        action === "pay"
          ? await payOrder(orderId)
          : action === "complete"
            ? await completeOrder(orderId)
            : await cancelOrder(orderId, reason);

      setMyOrders((prev) => ({
        won: prev.won.map((o) => (o.id === updated.id ? { ...o, ...updated } : o)),
        sold: prev.sold.map((o) => (o.id === updated.id ? { ...o, ...updated } : o)),
      }));

      if (action === "cancel") {
        setCancellingOrderId(null);
        setCancelReason("");
        setNotice("Order cancelled.");
      } else if (action === "pay") {
        setNotice("Payment confirmed — order marked as completed.");
      } else {
        setNotice("Order marked as completed.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update order");
    } finally {
      setOrderBusyId(null);
    }
  }

  async function handleAuth(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAuthError("");
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") || "");
    const password = String(form.get("password") || "");
    const fullName = String(form.get("fullName") || "").trim();
    const [firstName = "", ...lastNameParts] = fullName.split(/\s+/);
    const lastName = lastNameParts.join(" ");
    if (authMode === "register" && (!firstName || !lastName)) {
      setAuthError("Enter your first and last name.");
      return;
    }
    setAuthBusy(true);

    try {
      const res = await apiRequest<Session>(
        authMode === "register" ? "/auth/register" : "/auth/login",
        {
          method: "POST",
          body: JSON.stringify(
            authMode === "register"
              ? { email, password, firstName, lastName }
              : { email, password }
          ),
        }
      );
      saveSession(res);
      setSession(res);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleAiAssist() {
    if (!title.trim() && !description.trim()) {
      setError("Enter a title or description first so AI can suggest a category and price.");
      return;
    }
    setError("");
    setAssistHint("");
    setAssisting(true);
    try {
      const res = await apiRequest<ListingAssistResult>("/ai/listing-assist", {
        method: "POST",
        body: JSON.stringify({ title, description }),
      });
      setCategory(res.suggestedCategory);
      if (res.suggestedStartingPrice) {
        setStartingPrice(String(res.suggestedStartingPrice));
      }
      const rangeText = res.priceRange
        ? ` · Comparable range: $${res.priceRange.min.toLocaleString()}–$${res.priceRange.max.toLocaleString()}`
        : "";
      setAssistHint(
        `AI suggested ${res.suggestedCategory} (${res.confidence}% match)${rangeText}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not fetch AI suggestion");
    } finally {
      setAssisting(false);
    }
  }

  async function handleCreateItem(e: FormEvent) {
    e.preventDefault();
    if (!session) return;
    setError("");
    setNotice("");
    setCreating(true);
    const endsAt = new Date(Date.now() + Number(durationHours) * 3600 * 1000).toISOString();

    try {
      await apiRequest<Item>("/items", {
        method: "POST",
        body: JSON.stringify({
          title,
          description,
          category,
          condition,
          startingPrice: Number(startingPrice),
          minBidIncrement: Number(minBidIncrement || 1),
          buyNowPrice: buyNowPrice ? Number(buyNowPrice) : null,
          endsAt,
          imageKeys: uploadedImages.map((img) => img.fileKey),
          publishNow: true,
        }),
      });
      setTitle("");
      setDescription("");
      setBuyNowPrice("");
      setUploadedImages([]);
      setNotice("Listing published to the live marketplace!");
      setCreateListingOpen(false);
      await loadDashboardData(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create listing");
    } finally {
      setCreating(false);
    }
  }

  async function handleCancelItem(itemId: string) {
    if (!session) return;
    setError("");
    try {
      await apiRequest(`/items/${itemId}/cancel`, { method: "POST" });
      setNotice("Listing cancelled.");
      await loadDashboardData(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not cancel listing");
    }
  }

  function handleExportSummary() {
    const rows = [
      ["Title", "Status", "Category", "Current price", "Bids", "Ends at"],
      ...myListings.map((item) => [
        item.title,
        item.status,
        item.category,
        String(item.currentHighestBid ?? item.startingPrice),
        String(item.bidCount ?? 0),
        new Date(item.endsAt).toISOString(),
      ]),
    ];
    const csv = rows
      .map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "bidly-workspace-summary.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const activeListings = myListings.filter((item) => item.status === "ACTIVE");
  const draftListings = myListings.filter((item) => item.status === "DRAFT");
  const visibleListings = listingView === "active" ? activeListings : draftListings;
  const activeBids = myBids.filter((bid) => bid.item?.status === "ACTIVE");
  const activeLotValue = activeListings.reduce(
    (total, item) => total + (item.currentHighestBid ?? item.startingPrice),
    0
  );

  if (!session) {
    return (
      <main className="auth-page">
        <header className="auth-page-header">
          <Link className="auth-brand" href="/">Bidly</Link>
          {authMode === "login" ? (
            <Link className="auth-header-link" href="/auctions">← <span>Browse auctions</span></Link>
          ) : (
            <button
              type="button"
              className="auth-header-link"
              onClick={() => {
                setAuthError("");
                setAuthMode("login");
              }}
            >
              Sign in instead
            </button>
          )}
        </header>

        <section className="auth-page-content">
          <section className="auth-card" aria-labelledby="dashboard-auth-title">
            <p className="auth-card-kicker">{authMode === "login" ? "WELCOME BACK" : "JOIN BIDLY"}</p>
            <h1 id="dashboard-auth-title">
              {authMode === "login" ? "Sign in to Bidly" : "Create your account"}
            </h1>
            <p className="auth-card-description">
              {authMode === "login"
                ? "Access your bids, active listings, and auction orders."
                : "Start bidding on live auctions or list an item for sale."}
            </p>

            <form onSubmit={handleAuth} className="auth-card-form">
              {authMode === "register" && (
                <label>
                  Full name
                  <input type="text" name="fullName" autoComplete="name" placeholder="Your first and last name" required />
                </label>
              )}
              <label>
                Email address
                <input type="email" name="email" autoComplete="email" placeholder="you@domain.com" required />
              </label>
              <label>
                Password
                <input
                  type="password"
                  name="password"
                  autoComplete={authMode === "login" ? "current-password" : "new-password"}
                  minLength={authMode === "register" ? 8 : undefined}
                  placeholder={authMode === "register" ? "At least 8 characters" : "Enter your password"}
                  required
                />
              </label>
              {authError && <p className="auth-error" role="alert">{authError}</p>}
              <button className="auth-card-submit" type="submit" disabled={authBusy}>
                <span>{authBusy ? "Please wait..." : authMode === "login" ? "Sign in" : "Create account"}</span>
                <span className="auth-submit-arrow" aria-hidden="true">→</span>
              </button>
            </form>

            <div className="auth-card-divider"><span>SECURE ACCOUNT ACCESS</span></div>
            <p className="auth-card-switch">
              {authMode === "login" ? "New to Bidly?" : "Already have an account?"}
              <button
                type="button"
                onClick={() => {
                  setAuthError("");
                  setAuthMode(authMode === "login" ? "register" : "login");
                }}
              >
                {authMode === "login" ? "Create an account" : "Sign in"}
              </button>
            </p>
          </section>
        </section>
        <p className="auth-page-footer">Your account is protected with secure authentication.</p>
      </main>
    );
  }

  return (
    <main className="auction-page min-h-screen">
      <BidlyHeader
        kicker={`WELCOME, ${session.user.firstName.toUpperCase()}`}
        title="Your Bidding Workspace"
        subtitle="Manage your live item listings, track your active bids, and review won or sold items."
        ctaLabel="Explore Auctions"
        ctaHref="/auctions"
      />

      <section className={tab === "selling" ? "workspace-dashboard" : "container py-10"}>
        {tab === "selling" && (
          <div className="workspace-heading">
            <div>
              <h2>Workspace</h2>
            </div>
            <div className="workspace-heading-actions">
              <button type="button" className="workspace-export" onClick={handleExportSummary}>
                <span aria-hidden="true">↓</span> Export summary
              </button>
              <button
                type="button"
                className="workspace-new-listing"
                onClick={() => setCreateListingOpen(true)}
              >
                New listing <span aria-hidden="true">+</span>
              </button>
            </div>
          </div>
        )}

        {tab === "selling" && (
          <div className="workspace-stats" aria-label="Workspace summary">
            <article>
              <span>Listed items</span>
              <strong>{myListings.length}</strong>
            </article>
            <article>
              <span>Live bids placed</span>
              <strong>{activeBids.length}</strong>
            </article>
            <article>
              <span>Active auctions</span>
              <strong>{activeListings.length}</strong>
            </article>
            <article>
              <span>Current auction value</span>
              <strong>${activeLotValue.toLocaleString()}</strong>
            </article>
          </div>
        )}

        <div className={`mb-8 flex flex-wrap gap-2${tab === "selling" ? " workspace-primary-tabs" : ""}`}>
          {(
            [
              ["selling", `My Listings (${myListings.length})`],
              ["bids", `My Bids (${myBids.length})`],
              ["orders", `Won & Sold (${myOrders.won.length + myOrders.sold.length})`],
              ...(session.user.role === "ADMIN" ? [["admin", "Admin"]] : []),
            ] as [Tab, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className="rounded-full px-5 py-2.5 text-xs font-bold uppercase tracking-wider transition"
              style={
                tab === "selling"
                  ? tab === key
                    ? { background: "#2b3930", color: "#f4f4ef", border: "1px solid #39483e" }
                    : { background: "#111512", color: "#aeb8b0", border: "1px solid #29312b" }
                  : tab === key
                    ? { background: "#18352b", color: "#b7d94c" }
                    : { background: "#fff", color: "#42604e", border: "1px solid #d5ded2" }
              }
            >
              {label}
            </button>
          ))}
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}
        {notice && (
          <div
            className="mb-4 rounded-xl p-3 text-sm font-semibold"
            style={{ background: "#e9eee2", color: "#18352b", border: "1px solid #b7d94c" }}
          >
            {notice}
          </div>
        )}

        {tab === "selling" && (
          <>
            <section className="workspace-listings-panel">
              <div className="workspace-panel-heading">
                <h3>
                  My active listings <span>{listingView === "active" ? activeListings.length : draftListings.length}</span>
                </h3>
                <div className="workspace-filter" aria-label="Filter listings">
                  <button
                    type="button"
                    className={listingView === "active" ? "selected" : ""}
                    onClick={() => setListingView("active")}
                  >
                    Active ({activeListings.length})
                  </button>
                  <button
                    type="button"
                    className={listingView === "drafts" ? "selected" : ""}
                    onClick={() => setListingView("drafts")}
                  >
                    Drafts ({draftListings.length})
                  </button>
                </div>
              </div>

              <div className="workspace-table-head" aria-hidden="true">
                <span>Lot</span>
                <span>Activity</span>
                <span>Live bids</span>
                <span>Closes in</span>
                <span>Action</span>
              </div>
              {visibleListings.length === 0 ? (
                <div className="workspace-empty">
                  {listingView === "active"
                    ? "No active listings yet. Create a listing to start selling."
                    : "You don’t have any saved drafts."}
                </div>
              ) : (
                visibleListings.map((item) => {
                  const image = item.images?.[0]?.thumbnailUrl || item.images?.[0]?.imageUrl;
                  return (
                    <article className="workspace-listing-row" key={item.id}>
                      <div className="workspace-lot">
                        {image ? (
                          <img src={image} alt="" />
                        ) : (
                          <span className="workspace-lot-placeholder" aria-hidden="true">
                            {item.title.slice(0, 1).toUpperCase()}
                          </span>
                        )}
                        <div>
                          <Link href={`/auctions/${item.id}`} className="workspace-lot-title">
                            {item.title}
                          </Link>
                          <span className="workspace-lot-meta">
                            LOT #{item.id.slice(-4).toUpperCase()} &middot; {formatCategory(item.category)}
                          </span>
                        </div>
                      </div>
                      <div className="workspace-reserve">
                        <span className="workspace-status-dot" />
                        {(item.bidCount ?? 0) > 0 ? "Bidding live" : "No bids yet"}
                      </div>
                      <strong className="workspace-bid-count">{item.bidCount ?? 0} bids</strong>
                      <span className="workspace-closes">{formatTimeRemaining(item.endsAt)}</span>
                      <div className="workspace-lot-actions">
                        <Link href={`/auctions/${item.id}`}>Manage lot</Link>
                        {item.status === "ACTIVE" && (item.bidCount ?? 0) === 0 && (
                          <button type="button" onClick={() => handleCancelItem(item.id)}>
                            Cancel
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </section>

            <section className="workspace-outgoing-panel">
              <div className="workspace-outgoing-heading">
                <h3>My outgoing bids</h3>
                <span>{activeBids.length} active {activeBids.length === 1 ? "offer" : "offers"}</span>
              </div>
              {activeBids.length === 0 ? (
                <p className="workspace-empty-bids">You haven’t placed any live bids yet.</p>
              ) : (
                activeBids.slice(0, 4).map((bid) => {
                  const image = bid.item?.images?.[0]?.thumbnailUrl || bid.item?.images?.[0]?.imageUrl;
                  return (
                    <article className="workspace-outgoing-row" key={bid.id}>
                      {image ? (
                        <img src={image} alt="" />
                      ) : (
                        <span className="workspace-lot-placeholder" aria-hidden="true">
                          {(bid.item?.title || "A").slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <div className="workspace-outgoing-copy">
                        <Link href={`/auctions/${bid.itemId}`}>{bid.item?.title || "Auction item"}</Link>
                        <span>
                          Your bid: ${bid.amount.toLocaleString()} USD &middot; Closes in{" "}
                          {bid.item?.endsAt ? formatTimeRemaining(bid.item.endsAt) : "—"}
                        </span>
                      </div>
                      <span className="workspace-live-badge">
                        <span className="workspace-status-dot" /> Live
                      </span>
                      <Link className="workspace-update-bid" href={`/auctions/${bid.itemId}`}>
                        Update bid
                      </Link>
                    </article>
                  );
                })
              )}
            </section>

            {createListingOpen && (
              <div
                className="workspace-modal-backdrop"
                onMouseDown={(event) => {
                  if (event.target === event.currentTarget && !creating) {
                    setCreateListingOpen(false);
                  }
                }}
              >
                <form onSubmit={handleCreateItem} className="workspace-form">
                  <div className="workspace-form-heading">
                    <div>
                      <p className="workspace-kicker">NEW LISTING</p>
                      <h3>List an item for auction</h3>
                    </div>
                    <button
                      type="button"
                      className="workspace-close"
                      onClick={() => setCreateListingOpen(false)}
                      disabled={creating}
                      aria-label="Close new listing form"
                    >
                      ×
                    </button>
                  </div>
                  <input
                    required
                    minLength={3}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Item title (e.g. 2021 MacBook Pro 14)"
                  />
                  <textarea
                    required
                    minLength={10}
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe condition, specs, pickup/shipping details..."
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as ItemCategory)}
                    >
                      <option value="VEHICLES">Vehicles</option>
                      <option value="ELECTRONICS">Electronics</option>
                      <option value="HOUSEHOLD">Household</option>
                      <option value="LIFESTYLE">Lifestyle</option>
                      <option value="LAND">Land</option>
                      <option value="OTHER">Other</option>
                    </select>
                    <select
                      value={condition}
                      onChange={(e) => setCondition(e.target.value as ItemCondition)}
                    >
                      <option value="NEW">New</option>
                      <option value="LIKE_NEW">Like New</option>
                      <option value="USED">Used</option>
                      <option value="FOR_PARTS">For Parts</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <label>
                      Starting price ($)
                      <input
                        type="number"
                        min="1"
                        step="any"
                        required
                        value={startingPrice}
                        onChange={(e) => setStartingPrice(e.target.value)}
                      />
                    </label>
                    <label>
                      Min increment ($)
                      <input
                        type="number"
                        min="1"
                        step="any"
                        required
                        value={minBidIncrement}
                        onChange={(e) => setMinBidIncrement(e.target.value)}
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <label>
                      Buy now price (optional)
                      <input
                        type="number"
                        min="1"
                        step="any"
                        value={buyNowPrice}
                        onChange={(e) => setBuyNowPrice(e.target.value)}
                        placeholder="Optional"
                      />
                    </label>
                    <label>
                      Duration (hours)
                      <input
                        type="number"
                        min="1"
                        max="720"
                        required
                        value={durationHours}
                        onChange={(e) => setDurationHours(e.target.value)}
                      />
                    </label>
                  </div>
                  <ImageUploader
                    value={uploadedImages}
                    onChange={setUploadedImages}
                    disabled={creating}
                  />
                  <button type="submit" className="workspace-publish" disabled={creating}>
                    {creating ? "Publishing..." : "Publish auction"}
                  </button>
                </form>
              </div>
            )}
          </>
        )}

        {tab === "bids" && (
          <div className="space-y-3">
            <h2 className="text-xl font-bold" style={{ color: "#18352b" }}>
              Your Placed Bids
            </h2>
            {myBids.length === 0 ? (
              <div
                className="rounded-2xl p-8 text-center text-sm"
                style={{ background: "#fff", border: "1px solid #e6e9e3", color: "#5e6b65" }}
              >
                You haven&apos;t placed any bids yet.
              </div>
            ) : (
              myBids.map((bid) => {
                const isLeading =
                  bid.item?.currentHighestBid !== null &&
                  bid.item?.currentHighestBid === bid.amount;
                return (
                  <div
                    key={bid.id}
                    className="flex items-center justify-between rounded-2xl p-5"
                    style={{ background: "#fff", border: "1px solid #e6e9e3" }}
                  >
                    <div>
                      <Link
                        href={`/auctions/${bid.itemId}`}
                        className="text-base font-bold hover:underline"
                        style={{ color: "#18352b" }}
                      >
                        {bid.item?.title || "Auction Item"}
                      </Link>
                      <div className="mt-1 text-xs" style={{ color: "#5e6b65" }}>
                        Placed {new Date(bid.createdAt).toLocaleString()} · Status: {bid.item?.status}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-extrabold" style={{ color: "#18352b" }}>
                        ${bid.amount.toLocaleString()}
                      </div>
                      <span
                        className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                        style={
                          isLeading
                            ? { background: "#b7d94c", color: "#182312" }
                            : { background: "#fff1d6", color: "#7a4a00" }
                        }
                      >
                        {isLeading ? "Highest bid" : "Outbid"}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === "orders" && (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-3">
              <h2 className="text-xl font-bold" style={{ color: "#18352b" }}>
                Won Auctions ({myOrders.won.length})
              </h2>
              {myOrders.won.length === 0 ? (
                <div
                  className="rounded-2xl p-6 text-sm"
                  style={{ background: "#fff", border: "1px solid #e6e9e3", color: "#5e6b65" }}
                >
                  You haven&apos;t won any auctions yet.
                </div>
              ) : (
                myOrders.won.map((o) => {
                  const badge = getOrderStatusBadge(o.status);
                  const isBusy = orderBusyId === o.id;
                  const isCancelling = cancellingOrderId === o.id;
                  return (
                    <div
                      key={o.id}
                      className="rounded-2xl p-5"
                      style={{ background: "#fff", border: "1px solid #e6e9e3" }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <Link
                            href={`/auctions/${o.itemId}`}
                            className="font-bold hover:underline"
                            style={{ color: "#18352b" }}
                          >
                            {o.item?.title || o.itemId}
                          </Link>
                          <div className="mt-1 text-sm font-bold" style={{ color: "#648139" }}>
                            Final price: ${o.finalPrice.toLocaleString()}
                          </div>
                          <div className="mt-1 text-xs" style={{ color: "#5e6b65" }}>
                            Seller: {o.seller?.firstName} {o.seller?.lastName}
                          </div>
                        </div>
                        <span
                          className="shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                          style={badge.style}
                        >
                          {badge.label}
                        </span>
                      </div>

                      {o.status === "PENDING_PAYMENT" && (
                        <div className="mt-4 border-t pt-3" style={{ borderColor: "#e6e9e3" }}>
                          {isCancelling ? (
                            <div className="space-y-2">
                              <input
                                type="text"
                                maxLength={500}
                                value={cancelReason}
                                onChange={(e) => setCancelReason(e.target.value)}
                                placeholder="Optional cancellation reason"
                                className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                                style={{ borderColor: "#d5ded2", color: "#18352b" }}
                              />
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void handleOrderAction(o.id, "cancel", cancelReason)
                                  }
                                  className="rounded-full bg-red-600 px-4 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                                >
                                  {isBusy ? "Cancelling..." : "Confirm Cancel"}
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => {
                                    setCancellingOrderId(null);
                                    setCancelReason("");
                                  }}
                                  className="rounded-full border px-4 py-1.5 text-xs font-bold disabled:opacity-50"
                                  style={{ borderColor: "#d5ded2", color: "#42604e" }}
                                >
                                  Keep Order
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleOrderAction(o.id, "pay")}
                                className="rounded-full px-4 py-1.5 text-xs font-bold disabled:opacity-50"
                                style={{ background: "#18352b", color: "#fff" }}
                              >
                                {isBusy ? "Processing..." : "Pay Now"}
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setCancellingOrderId(o.id);
                                  setCancelReason("");
                                }}
                                className="rounded-full border border-red-200 bg-red-50 px-4 py-1.5 text-xs font-bold text-red-700 disabled:opacity-50"
                              >
                                Cancel Order
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
            <div className="space-y-3">
              <h2 className="text-xl font-bold" style={{ color: "#18352b" }}>
                Sold Items ({myOrders.sold.length})
              </h2>
              {myOrders.sold.length === 0 ? (
                <div
                  className="rounded-2xl p-6 text-sm"
                  style={{ background: "#fff", border: "1px solid #e6e9e3", color: "#5e6b65" }}
                >
                  You haven&apos;t sold any items yet.
                </div>
              ) : (
                myOrders.sold.map((o) => {
                  const badge = getOrderStatusBadge(o.status);
                  const isBusy = orderBusyId === o.id;
                  const isCancelling = cancellingOrderId === o.id;
                  return (
                    <div
                      key={o.id}
                      className="rounded-2xl p-5"
                      style={{ background: "#fff", border: "1px solid #e6e9e3" }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <Link
                            href={`/auctions/${o.itemId}`}
                            className="font-bold hover:underline"
                            style={{ color: "#18352b" }}
                          >
                            {o.item?.title || o.itemId}
                          </Link>
                          <div className="mt-1 text-sm font-bold" style={{ color: "#648139" }}>
                            Sold for: ${o.finalPrice.toLocaleString()}
                          </div>
                          <div className="mt-1 text-xs" style={{ color: "#5e6b65" }}>
                            Buyer: {o.buyer?.firstName} {o.buyer?.lastName}
                          </div>
                        </div>
                        <span
                          className="shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                          style={badge.style}
                        >
                          {badge.label}
                        </span>
                      </div>

                      {o.status === "PENDING_PAYMENT" && (
                        <div className="mt-4 border-t pt-3" style={{ borderColor: "#e6e9e3" }}>
                          {isCancelling ? (
                            <div className="space-y-2">
                              <input
                                type="text"
                                maxLength={500}
                                value={cancelReason}
                                onChange={(e) => setCancelReason(e.target.value)}
                                placeholder="Optional cancellation reason"
                                className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                                style={{ borderColor: "#d5ded2", color: "#18352b" }}
                              />
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void handleOrderAction(o.id, "cancel", cancelReason)
                                  }
                                  className="rounded-full bg-red-600 px-4 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                                >
                                  {isBusy ? "Cancelling..." : "Confirm Cancel"}
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => {
                                    setCancellingOrderId(null);
                                    setCancelReason("");
                                  }}
                                  className="rounded-full border px-4 py-1.5 text-xs font-bold disabled:opacity-50"
                                  style={{ borderColor: "#d5ded2", color: "#42604e" }}
                                >
                                  Keep Order
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleOrderAction(o.id, "complete")}
                                className="rounded-full px-4 py-1.5 text-xs font-bold disabled:opacity-50"
                                style={{ background: "#18352b", color: "#fff" }}
                              >
                                {isBusy ? "Updating..." : "Mark Completed"}
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setCancellingOrderId(o.id);
                                  setCancelReason("");
                                }}
                                className="rounded-full border border-red-200 bg-red-50 px-4 py-1.5 text-xs font-bold text-red-700 disabled:opacity-50"
                              >
                                Cancel Order
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {tab === "admin" && adminStats && (
          <div className="grid gap-4 sm:grid-cols-3">
            {Object.entries(adminStats).map(([key, value]) => (
              <div
                key={key}
                className="rounded-2xl p-6"
                style={{ background: "#080808", color: "#f3f1ec" }}
              >
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#ffb347]">
                  {key}
                </div>
                <div className="mt-2 text-3xl font-extrabold">{value.toLocaleString()}</div>
              </div>
            ))}
          </div>
        )}
      </section>

      <BidlyFooter />
    </main>
  );
}
