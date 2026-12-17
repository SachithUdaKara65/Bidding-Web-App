"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { BidlyFooter, BidlyHeader } from "@/components/bidly-chrome";
import {
  apiRequest,
  logoutSession,
  getSession,
  saveSession,
  type AuctionOrder,
  type Bid,
  type Item,
  type ItemCategory,
  type ItemCondition,
  type ListingAssistResult,
  type Session,
} from "@/lib/api";

type Tab = "selling" | "bids" | "orders" | "admin";

export default function DashboardPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [tab, setTab] = useState<Tab>("selling");
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  const [myListings, setMyListings] = useState<Item[]>([]);
  const [myBids, setMyBids] = useState<Bid[]>([]);
  const [myOrders, setMyOrders] = useState<{ won: AuctionOrder[]; sold: AuctionOrder[] }>({
    won: [],
    sold: [],
  });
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
  const [imageUrl, setImageUrl] = useState("");
  const [creating, setCreating] = useState(false);
  const [assisting, setAssisting] = useState(false);
  const [assistHint, setAssistHint] = useState("");

  useEffect(() => {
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

  async function handleAuth(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAuthError("");
    setAuthBusy(true);
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") || "");
    const password = String(form.get("password") || "");
    const firstName = String(form.get("firstName") || "");
    const lastName = String(form.get("lastName") || "");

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
          imageUrls: imageUrl.trim() ? [imageUrl.trim()] : [],
          publishNow: true,
        }),
      });
      setTitle("");
      setDescription("");
      setBuyNowPrice("");
      setImageUrl("");
      setNotice("Listing published to the live marketplace!");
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

  if (!session) {
    return (
      <main className="auction-page min-h-screen">
        <BidlyHeader
          kicker="BIDLY WORKSPACE"
          title="Sell goods & bid live."
          subtitle="One account lets you list items for auction and place real-time bids."
        />

        <section className="container flex justify-center py-14">
          <section className="auth-modal" aria-labelledby="dashboard-auth-title">
            <div className="auth-tabs">
              <button
                className={authMode === "login" ? "active" : ""}
                type="button"
                onClick={() => {
                  setAuthError("");
                  setAuthMode("login");
                }}
              >
                Log in
              </button>
              <button
                className={authMode === "register" ? "active" : ""}
                type="button"
                onClick={() => {
                  setAuthError("");
                  setAuthMode("register");
                }}
              >
                Register
              </button>
            </div>

            <p className="auction-kicker">{authMode === "login" ? "Log in" : "Register"}</p>
            <h2 id="dashboard-auth-title">
              {authMode === "login" ? "Welcome back" : "Create your account"}
            </h2>

            <form onSubmit={handleAuth}>
              {authMode === "register" && (
                <>
                  <label>
                    First name
                    <input type="text" name="firstName" autoComplete="given-name" required />
                  </label>
                  <label>
                    Last name
                    <input type="text" name="lastName" autoComplete="family-name" required />
                  </label>
                </>
              )}
              <label>
                Email address
                <input type="email" name="email" autoComplete="email" required />
              </label>
              <label>
                Password
                <input
                  type="password"
                  name="password"
                  autoComplete={authMode === "login" ? "current-password" : "new-password"}
                  minLength={authMode === "register" ? 8 : undefined}
                  required
                />
              </label>
              {authError && (
                <p className="auth-error" role="alert">
                  {authError}
                </p>
              )}
              <button className="auth-submit" type="submit" disabled={authBusy}>
                {authBusy ? "Please wait..." : authMode === "login" ? "Log in" : "Create account"}
              </button>
            </form>

            <p className="auth-switch">
              {authMode === "login" ? "New to Bidly? " : "Already have an account? "}
              <button
                type="button"
                onClick={() => {
                  setAuthError("");
                  setAuthMode(authMode === "login" ? "register" : "login");
                }}
              >
                {authMode === "login" ? "Register" : "Log in"}
              </button>
            </p>
          </section>
        </section>

        <BidlyFooter />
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
        rightSlot={
          <button
            type="button"
            onClick={async () => {
              await logoutSession();
              setSession(null);
            }}
            className="auction-language"
          >
            Sign out
          </button>
        }
      />

      <section className="container py-10">
        <div className="mb-8 flex flex-wrap gap-2">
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
                tab === key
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
          <div className="grid gap-8 lg:grid-cols-12">
            <form
              onSubmit={handleCreateItem}
              className="space-y-4 rounded-2xl p-6 lg:col-span-5"
              style={{ background: "#fff", border: "1px solid #e6e9e3" }}
            >
              <p className="eyebrow" style={{ marginBottom: "4px" }}>
                NEW LISTING
              </p>
              <h2 className="text-xl font-bold" style={{ color: "#18352b" }}>
                List an Item for Auction
              </h2>
              <input
                required
                minLength={3}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Item title (e.g. 2021 MacBook Pro 14)"
                className="w-full rounded-lg px-3 py-2.5 text-sm outline-none"
                style={{ border: "1px solid #d5ded2", background: "#f7f7f3" }}
              />
              <textarea
                required
                minLength={10}
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe condition, specs, pickup/shipping details..."
                className="w-full rounded-lg px-3 py-2.5 text-sm outline-none"
                style={{ border: "1px solid #d5ded2", background: "#f7f7f3" }}
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ItemCategory)}
                  className="rounded-lg px-3 py-2.5 text-sm outline-none"
                  style={{ border: "1px solid #d5ded2", background: "#f7f7f3" }}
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
                  className="rounded-lg px-3 py-2.5 text-sm outline-none"
                  style={{ border: "1px solid #d5ded2", background: "#f7f7f3" }}
                >
                  <option value="NEW">New</option>
                  <option value="LIKE_NEW">Like New</option>
                  <option value="USED">Used</option>
                  <option value="FOR_PARTS">For Parts</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold" style={{ color: "#5e6b65" }}>
                    Starting price ($)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    required
                    value={startingPrice}
                    onChange={(e) => setStartingPrice(e.target.value)}
                    className="w-full rounded-lg px-3 py-2 text-sm outline-none"
                    style={{ border: "1px solid #d5ded2", background: "#f7f7f3" }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold" style={{ color: "#5e6b65" }}>
                    Min increment ($)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    required
                    value={minBidIncrement}
                    onChange={(e) => setMinBidIncrement(e.target.value)}
                    className="w-full rounded-lg px-3 py-2 text-sm outline-none"
                    style={{ border: "1px solid #d5ded2", background: "#f7f7f3" }}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold" style={{ color: "#5e6b65" }}>
                    Buy Now price (optional)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    value={buyNowPrice}
                    onChange={(e) => setBuyNowPrice(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-lg px-3 py-2 text-sm outline-none"
                    style={{ border: "1px solid #d5ded2", background: "#f7f7f3" }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold" style={{ color: "#5e6b65" }}>
                    Duration (hours)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="720"
                    required
                    value={durationHours}
                    onChange={(e) => setDurationHours(e.target.value)}
                    className="w-full rounded-lg px-3 py-2 text-sm outline-none"
                    style={{ border: "1px solid #d5ded2", background: "#f7f7f3" }}
                  />
                </div>
              </div>
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Image URL (optional)"
                className="w-full rounded-lg px-3 py-2.5 text-sm outline-none"
                style={{ border: "1px solid #d5ded2", background: "#f7f7f3" }}
              />
              <button
                type="submit"
                disabled={creating}
                className="w-full rounded-full py-3 text-sm font-bold transition"
                style={{ background: "#ffb347", color: "#241a0b" }}
              >
                {creating ? "Publishing..." : "Publish Auction"}
              </button>
            </form>

            <div className="space-y-3 lg:col-span-7">
              <h2 className="text-xl font-bold" style={{ color: "#18352b" }}>
                Your Listings
              </h2>
              {myListings.length === 0 ? (
                <div
                  className="rounded-2xl p-8 text-center text-sm"
                  style={{ background: "#fff", border: "1px solid #e6e9e3", color: "#5e6b65" }}
                >
                  You haven&apos;t listed any items yet.
                </div>
              ) : (
                myListings.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl p-5 sm:flex-row sm:items-center"
                    style={{ background: "#fff", border: "1px solid #e6e9e3" }}
                  >
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "#648139" }}>
                        {item.status} ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· {item.category}
                      </div>
                      <Link
                        href={`/auctions/${item.id}`}
                        className="text-base font-bold hover:underline"
                        style={{ color: "#18352b" }}
                      >
                        {item.title}
                      </Link>
                      <div className="mt-1 text-xs" style={{ color: "#5e6b65" }}>
                        Current: ${(item.currentHighestBid ?? item.startingPrice).toLocaleString()} ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â·{" "}
                        {item.bidCount ?? 0} bids ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· Ends {new Date(item.endsAt).toLocaleString()}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Link
                        href={`/auctions/${item.id}`}
                        className="rounded-full px-4 py-2 text-xs font-bold"
                        style={{ background: "#18352b", color: "#fff" }}
                      >
                        View
                      </Link>
                      {item.status === "ACTIVE" && (item.bidCount ?? 0) === 0 && (
                        <button
                          type="button"
                          onClick={() => handleCancelItem(item.id)}
                          className="rounded-full border border-red-200 px-4 py-2 text-xs font-bold text-red-600 hover:bg-red-50"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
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
                        Placed {new Date(bid.createdAt).toLocaleString()} ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· Status: {bid.item?.status}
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
              {myOrders.won.map((o) => (
                <div
                  key={o.id}
                  className="rounded-2xl p-5"
                  style={{ background: "#fff", border: "1px solid #e6e9e3" }}
                >
                  <div className="font-bold" style={{ color: "#18352b" }}>
                    {o.item?.title || o.itemId}
                  </div>
                  <div className="mt-1 text-sm font-bold" style={{ color: "#648139" }}>
                    Final price: ${o.finalPrice.toLocaleString()}
                  </div>
                  <div className="mt-1 text-xs" style={{ color: "#5e6b65" }}>
                    Seller: {o.seller?.firstName} {o.seller?.lastName} ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· {o.status}
                  </div>
                </div>
              ))}
            </div>
            <div className="space-y-3">
              <h2 className="text-xl font-bold" style={{ color: "#18352b" }}>
                Sold Items ({myOrders.sold.length})
              </h2>
              {myOrders.sold.map((o) => (
                <div
                  key={o.id}
                  className="rounded-2xl p-5"
                  style={{ background: "#fff", border: "1px solid #e6e9e3" }}
                >
                  <div className="font-bold" style={{ color: "#18352b" }}>
                    {o.item?.title || o.itemId}
                  </div>
                  <div className="mt-1 text-sm font-bold" style={{ color: "#648139" }}>
                    Sold for: ${o.finalPrice.toLocaleString()}
                  </div>
                  <div className="mt-1 text-xs" style={{ color: "#5e6b65" }}>
                    Buyer: {o.buyer?.firstName} {o.buyer?.lastName} ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· {o.status}
                  </div>
                </div>
              ))}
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
