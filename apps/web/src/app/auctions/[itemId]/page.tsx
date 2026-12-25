"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { io, type Socket } from "socket.io-client";
import { BidlyFooter, BidlyHeader } from "@/components/bidly-chrome";
import {
  apiRequest,
  getSession,
  getSocketBaseUrl,
  type ApiError,
  type AuctionBidPlacedEvent,
  type AuctionClosedEvent,
  type Bid,
  type Item,
  type RecommendedItem,
  type Session,
} from "@/lib/api";

function formatCountdown(endsAt: string, nowMs: number) {
  const diff = new Date(endsAt).getTime() - nowMs;
  if (diff <= 0) return "Auction ended";
  const totalSec = Math.floor(diff / 1000);
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (d > 0) return `${d}d ${h}h ${m}m ${s}s`;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  return `${m}m ${s}s`;
}

export default function AuctionRoomPage() {
  const params = useParams<{ itemId: string }>();
  const itemId = params?.itemId;
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    setSession(getSession());
  }, []);

  const [item, setItem] = useState<Item | null>(null);
  const [bids, setBids] = useState<Bid[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [bidAmount, setBidAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [connected, setConnected] = useState(false);
  const [extendedNotice, setExtendedNotice] = useState(false);
  const [similarItems, setSimilarItems] = useState<RecommendedItem[]>([]);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!itemId) return;
    let active = true;
    setLoading(true);
    apiRequest<{ item: Item; bids: Bid[] }>(`/items/${itemId}`)
      .then((res) => {
        if (!active) return;
        setItem(res.item);
        setBids(res.bids);
        const minNext =
          res.item.currentHighestBid !== null
            ? res.item.currentHighestBid + res.item.minBidIncrement
            : res.item.startingPrice;
        setBidAmount(String(minNext));
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load auction");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [itemId]);

  useEffect(() => {
    if (!itemId) return;
    apiRequest<{ items: RecommendedItem[] }>(`/ai/recommendations/items/${itemId}?topK=4`)
      .then((res) => setSimilarItems(res.items ?? []))
      .catch(() => {});
  }, [itemId]);

  useEffect(() => {
    if (!itemId) return;
    const socket: Socket = io(`${getSocketBaseUrl()}/auctions`, {
      transports: ["websocket", "polling"],
      withCredentials: true,
    });

    socket.on("connect", () => {
      setConnected(true);
      socket.emit("auction:join", { itemId });
    });

    socket.on("disconnect", () => {
      setConnected(false);
    });

    socket.on("bid:placed", (event: AuctionBidPlacedEvent) => {
      if (event.itemId !== itemId) return;
      setItem((prev) =>
        prev
          ? {
              ...prev,
              currentHighestBid: event.currentHighestBid,
              bidCount: event.bidCount,
              endsAt: event.endsAt,
            }
          : prev
      );
      setBids((prev) => [event.bid, ...prev.filter((b) => b.id !== event.bid.id)]);
      if (event.extended) {
        setExtendedNotice(true);
        window.setTimeout(() => setExtendedNotice(false), 5000);
      }
      setBidAmount((prevVal) => {
        const minInc = item?.minBidIncrement ?? 1;
        const nextMin = event.currentHighestBid + minInc;
        const parsed = Number(prevVal);
        return !parsed || parsed < nextMin ? String(nextMin) : prevVal;
      });
    });

    socket.on("auction:closed", (event: AuctionClosedEvent) => {
      if (event.itemId !== itemId) return;
      setItem((prev) =>
        prev
          ? {
              ...prev,
              status: event.status,
              currentHighestBid: event.finalPrice ?? prev.currentHighestBid,
            }
          : prev
      );
      setActionMessage(
        event.winnerName
          ? `Auction closed — won by ${event.winnerName} for $${event.finalPrice?.toLocaleString()}`
          : "Auction ended with no bids."
      );
    });

    return () => {
      socket.emit("auction:leave", { itemId });
      socket.disconnect();
    };
  }, [itemId, item?.minBidIncrement]);

  async function refreshItem() {
    if (!itemId) return;
    try {
      const res = await apiRequest<{ item: Item; bids: Bid[] }>(`/items/${itemId}`);
      setItem(res.item);
      setBids(res.bids);
      const minNext =
        res.item.currentHighestBid !== null
          ? res.item.currentHighestBid + res.item.minBidIncrement
          : res.item.startingPrice;
      setBidAmount(String(minNext));
    } catch {
      // Preserve existing state if background refresh fails
    }
  }

  async function handlePlaceBid(e: FormEvent) {
    e.preventDefault();
    if (!itemId) return;
    setActionError("");
    setActionMessage("");
    setSubmitting(true);
    try {
      await apiRequest(`/items/${itemId}/bids`, {
        method: "POST",
        body: JSON.stringify({ amount: Number(bidAmount) }),
      });
      setActionMessage("Your bid was placed!");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not place bid");
      if ((err as ApiError)?.status === 400) {
        await refreshItem();
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleBuyNow() {
    if (!itemId) return;
    setActionError("");
    setActionMessage("");
    setSubmitting(true);
    try {
      await apiRequest(`/items/${itemId}/buy-now`, { method: "POST" });
      setActionMessage("Item purchased via Buy Now!");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not complete Buy Now");
      if ((err as ApiError)?.status === 400) {
        await refreshItem();
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="auction-page min-h-screen">
        <BidlyHeader kicker="LIVE AUCTION ROOM" title="Loading auction..." />
        <div className="container py-16 text-center text-sm" style={{ color: "#5e6b65" }}>
          Connecting to live auction room...
        </div>
        <BidlyFooter />
      </main>
    );
  }

  if (error || !item) {
    return (
      <main className="auction-page min-h-screen">
        <BidlyHeader kicker="LIVE AUCTION ROOM" title="Auction unavailable" />
        <div className="container py-16 text-center">
          <p className="mb-4 text-red-700">{error || "Auction not found"}</p>
          <Link
            href="/auctions"
            className="inline-block rounded-full px-6 py-3 text-sm font-bold"
            style={{ background: "#18352b", color: "#fff" }}
          >
            Back to auctions
          </Link>
        </div>
        <BidlyFooter />
      </main>
    );
  }

  const isSeller = session?.user.id === item.sellerId;
  const isEnded = item.status !== "ACTIVE" || new Date(item.endsAt).getTime() <= nowMs;
  const minNextBid =
    item.currentHighestBid !== null
      ? item.currentHighestBid + item.minBidIncrement
      : item.startingPrice;

  return (
    <main className="auction-page min-h-screen">
      <BidlyHeader
        kicker={`${item.category} · ${item.condition.replace("_", " ")}`}
        title={item.title}
        subtitle={`Listed by ${item.seller ? `${item.seller.firstName} ${item.seller.lastName}` : "Seller"}`}
        ctaLabel="All Auctions"
        ctaHref="/auctions"
        rightSlot={
          <span className="flex items-center gap-2 text-xs font-semibold text-[#f3f1ec]">
            <span
              className={`h-2 w-2 rounded-full ${
                connected ? "bg-[#b7d94c]" : "bg-[#ffb347]"
              }`}
            />
            {connected ? "Live WebSocket" : "Connecting..."}
          </span>
        }
      />

      <section className="container grid gap-8 py-10 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div
            className="overflow-hidden rounded-2xl"
            style={{ background: "#fff", border: "1px solid #e6e9e3" }}
          >
            {item.images && item.images.length > 0 ? (
              <div>
                <img
                  src={item.images[selectedImageIdx]?.imageUrl ?? item.images[0].imageUrl}
                  alt={item.title}
                  className="h-96 w-full object-cover"
                />
                {item.images.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto p-3" style={{ background: "#f7f7f3" }}>
                    {item.images.map((img, idx) => (
                      <button
                        key={img.id}
                        type="button"
                        onClick={() => setSelectedImageIdx(idx)}
                        className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition"
                        style={{
                          borderColor: idx === selectedImageIdx ? "#42604e" : "transparent",
                        }}
                      >
                        <img
                          src={img.thumbnailUrl ?? img.imageUrl}
                          alt={`${item.title} ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div
                className="flex h-80 items-center justify-center text-sm font-extrabold uppercase tracking-widest"
                style={{ background: "#e9eee2", color: "#42604e" }}
              >
                {item.category}
              </div>
            )}
          </div>

          <div
            className="rounded-2xl p-6"
            style={{ background: "#fff", border: "1px solid #e6e9e3" }}
          >
            <div className="mb-3 flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider">
              <span
                className="rounded-full px-3 py-1"
                style={{ background: "#e9eee2", color: "#42604e" }}
              >
                {item.category}
              </span>
              <span
                className="rounded-full px-3 py-1"
                style={{ background: "#f7f7f3", color: "#5e6b65" }}
              >
                {item.condition.replace("_", " ")}
              </span>
              <span
                className="rounded-full px-3 py-1"
                style={{ background: "#18352b", color: "#b7d94c" }}
              >
                {item.status}
              </span>
            </div>
            <h2 className="text-xl font-bold" style={{ color: "#18352b" }}>
              Item Description
            </h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed" style={{ color: "#52605a" }}>
              {item.description}
            </p>
          </div>
        </div>

        <div className="space-y-6 lg:col-span-5">
          {/* Dark glass bid card matching page.tsx hero bid card */}
          <div
            className="rounded-2xl p-6 text-[#f3f1ec]"
            style={{
              background: "#15182b",
              border: "1px solid #ffffff24",
              boxShadow: "0 15px 40px #10122533",
            }}
          >
            <div className="flex items-start justify-between border-b border-white/15 pb-4">
              <div>
                <p className="auction-card-kicker" style={{ marginBottom: "6px" }}>
                  {item.currentHighestBid !== null ? "CURRENT HIGHEST BID" : "STARTING PRICE"}
                </p>
                <div className="text-3xl font-extrabold tracking-tight text-white">
                  ${(item.currentHighestBid ?? item.startingPrice).toLocaleString()}
                </div>
                <div className="mt-1 text-xs text-[#8e9ab5]">
                  {item.bidCount ?? bids.length} bids · Min increment ${item.minBidIncrement}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#8e9ab5]">
                  Time left
                </div>
                <div className="mt-1 text-lg font-bold text-[#ffb347]">
                  {formatCountdown(item.endsAt, nowMs)}
                </div>
                {extendedNotice && (
                  <div className="mt-1 rounded bg-[#ffb347] px-2 py-0.5 text-[11px] font-bold text-[#241a0b]">
                    Auto-extended +30s!
                  </div>
                )}
              </div>
            </div>

            {actionError && (
              <div className="mt-4 rounded-lg border border-red-400/40 bg-red-500/15 p-3 text-xs text-red-200">
                {actionError}
              </div>
            )}
            {actionMessage && (
              <div className="mt-4 rounded-lg border border-[#b7d94c]/40 bg-[#b7d94c]/15 p-3 text-xs text-[#e2f5a6]">
                {actionMessage}
              </div>
            )}

            {!session ? (
              <div className="mt-5 rounded-xl bg-white/10 p-4 text-center text-sm">
                <p className="mb-3 text-[#d6d9e6]">Sign in to place a live bid on this item.</p>
                <Link
                  href="/dashboard"
                  className="inline-block rounded-full px-5 py-2.5 text-xs font-bold"
                  style={{ background: "#ffb347", color: "#241a0b" }}
                >
                  Sign in / Register
                </Link>
              </div>
            ) : isSeller ? (
              <div className="mt-5 rounded-xl bg-white/10 p-4 text-center text-xs text-[#d6d9e6]">
                This is your listing. Watch live bids arrive here in real time.
              </div>
            ) : isEnded ? (
              <div className="mt-5 rounded-xl bg-white/10 p-4 text-center text-sm font-semibold text-[#d6d9e6]">
                Bidding has closed ({item.status}).
              </div>
            ) : (
              <div className="mt-5 space-y-3">
                <form onSubmit={handlePlaceBid} className="space-y-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#d6d9e6]">
                      Your bid (minimum ${minNextBid.toLocaleString()})
                    </label>
                    <input
                      type="number"
                      step="any"
                      min={minNextBid}
                      required
                      value={bidAmount}
                      onChange={(e) => setBidAmount(e.target.value)}
                      className="w-full rounded-lg border border-white/25 bg-white/10 px-3 py-2.5 text-base font-bold text-white outline-none focus:border-[#ffb347]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-full py-3 text-sm font-bold transition disabled:opacity-50"
                    style={{ background: "#ffb347", color: "#241a0b" }}
                  >
                    {submitting ? "Placing bid..." : "Place Live Bid"}
                  </button>
                </form>

                {item.buyNowPrice && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleBuyNow}
                    className="w-full rounded-full py-3 text-sm font-bold transition disabled:opacity-50"
                    style={{ background: "#b7d94c", color: "#182312" }}
                  >
                    Buy Now for ${item.buyNowPrice.toLocaleString()}
                  </button>
                )}
              </div>
            )}
          </div>

          <div
            className="rounded-2xl p-6"
            style={{ background: "#fff", border: "1px solid #e6e9e3" }}
          >
            <p className="eyebrow" style={{ marginBottom: "8px" }}>
              REAL-TIME FEED
            </p>
            <h3 className="mb-4 text-lg font-bold" style={{ color: "#18352b" }}>
              Live Bid History
            </h3>
            {bids.length === 0 ? (
              <p className="text-sm" style={{ color: "#5e6b65" }}>
                No bids yet. Be the first to bid!
              </p>
            ) : (
              <ul className="max-h-80 space-y-2.5 overflow-y-auto">
                {bids.map((b, idx) => (
                  <li
                    key={b.id}
                    className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm"
                    style={
                      idx === 0
                        ? { background: "#e9eee2", color: "#18352b", fontWeight: 700 }
                        : { background: "#f7f7f3", color: "#172620" }
                    }
                  >
                    <div>
                      <span>
                        {b.bidder ? `${b.bidder.firstName} ${b.bidder.lastName}` : "Bidder"}
                      </span>
                      {idx === 0 && (
                        <span
                          className="ml-2 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase"
                          style={{ background: "#b7d94c", color: "#182312" }}
                        >
                          Highest
                        </span>
                      )}
                    </div>
                    <div className="text-right">
                      <div>${b.amount.toLocaleString()}</div>
                      <div className="text-[11px] font-normal" style={{ color: "#748078" }}>
                        {new Date(b.createdAt).toLocaleTimeString()}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {similarItems.length > 0 && (
        <section className="container pb-12">
          <p className="eyebrow" style={{ marginBottom: "6px" }}>
            YOU MIGHT ALSO LIKE
          </p>
          <h2
            className="mb-5 text-2xl font-bold"
            style={{ color: "#18352b" }}
          >
            Similar Auctions
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {similarItems.map((sim) => (
              <Link
                key={sim.itemId}
                href={`/auctions/${sim.itemId}`}
                className="flex flex-col justify-between rounded-2xl p-4 transition hover:-translate-y-0.5 hover:shadow-md"
                style={{ background: "#fff", border: "1px solid #e6e9e3" }}
              >
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "#648139" }}>
                    {sim.category}
                  </div>
                  <div className="mt-1 line-clamp-1 font-bold" style={{ color: "#18352b" }}>
                    {sim.title}
                  </div>
                  <div className="mt-1 text-xs" style={{ color: "#5e6b65" }}>
                    {sim.reason}
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-black/5 pt-2.5 text-xs">
                  <span className="font-extrabold" style={{ color: "#18352b" }}>
                    ${(sim.currentHighestBid ?? sim.startingPrice).toLocaleString()}
                  </span>
                  <span style={{ color: "#748078" }}>{sim.bidCount} bids</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <BidlyFooter />
    </main>
  );
}
