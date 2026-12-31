"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { io, type Socket } from "socket.io-client";
import { BidlyFooter, BidlyHeader } from "@/components/bidly-chrome";
import { AuctionBackgroundGraphics } from "@/components/auction-background-graphics";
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
import { formatLkr } from "@/lib/currency";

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
        const minInc = item?.minBidIncrement ?? 330;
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
          ? `Auction closed — won by ${event.winnerName} for ${event.finalPrice != null ? formatLkr(event.finalPrice) : "an unavailable final price"}`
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
  const myBid = session ? bids.find((bid) => bid.bidderId === session.user.id) : undefined;
  const hasActiveMyBid = Boolean(myBid) && !isEnded;
  const minNextBid =
    item.currentHighestBid !== null
      ? item.currentHighestBid + item.minBidIncrement
      : item.startingPrice;

  return (
    <main className="auction-room-main min-h-screen bg-[#f3f1ec] text-[#f3f5f2]">
      <AuctionBackgroundGraphics />
      <BidlyHeader
        kicker={`${item.category} · ${item.condition.replace("_", " ")}`}
        title={item.title}
        subtitle={`Listed by ${item.seller ? `${item.seller.firstName} ${item.seller.lastName}` : "Seller"}`}
        ctaLabel="All Auctions"
        ctaHref="/auctions"
        rightSlot={
          <span className="flex items-center gap-2 text-xs font-semibold text-[#f3f1ec]">
            <span className={`h-2 w-2 rounded-full ${connected ? "bg-[#b7d94c]" : "bg-[#ffb347]"}`} />
            {connected ? "Live WebSocket" : "Connecting..."}
          </span>
        }
      />

      {myBid && (
        <section
          className="mx-auto max-w-[1120px] px-5 pt-6 sm:px-8"
          aria-labelledby="outgoing-bids-heading"
        >
          <div className="rounded-3xl border border-[#dfe5dc] bg-white p-5 text-[#1b2922] sm:p-8">
            <div className="flex items-center justify-between gap-4">
              <h2 id="outgoing-bids-heading" className="text-2xl font-semibold">
                My outgoing bids
              </h2>
              <span className="text-sm text-[#758078]">
                {hasActiveMyBid ? "1 active offer" : "0 active offers"}
              </span>
            </div>
            <div className="mt-6 grid items-center gap-5 rounded-3xl border border-[#e1e6de] bg-[#f7f8f4] p-4 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:p-6">
              <div className="flex min-w-0 items-center gap-5">
                {item.images?.[0] ? (
                  <img
                    src={item.images[0].thumbnailUrl ?? item.images[0].imageUrl}
                    alt=""
                    className="h-20 w-20 shrink-0 rounded-2xl object-cover"
                  />
                ) : (
                  <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-[#e9eee2] text-3xl font-bold text-[#b98a42]">
                    {item.title.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <h3 className="truncate text-lg font-bold">{item.title}</h3>
                  <p className="mt-2 font-mono text-sm text-[#758078]">
                    Your bid: {formatLkr(myBid.amount)} · Closes in {formatCountdown(item.endsAt, nowMs)}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-2 justify-self-start rounded-full bg-[#ecefea] px-5 py-3 text-sm font-bold text-[#46534b] sm:justify-self-auto">
                <span className="h-2 w-2 rounded-full bg-white ring-1 ring-[#758078]" />
                {hasActiveMyBid ? "Live" : "Ended"}
              </span>
              {hasActiveMyBid && !isSeller && (
                <a
                  href="#bid-amount"
                  className="rounded-full bg-[#b98a42] px-7 py-4 text-center text-base font-extrabold text-[#17130d] transition hover:bg-[#c99c55]"
                >
                  Update bid
                </a>
              )}
            </div>
          </div>
        </section>
      )}

      <section className="mx-auto grid max-w-[1120px] gap-6 px-5 py-8 sm:px-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div
            className="overflow-hidden rounded-2xl border border-white/10"
            style={{ background: "#141e19" }}
          >
            {item.images && item.images.length > 0 ? (
              <div>
                <img
                  src={item.images[selectedImageIdx]?.imageUrl ?? item.images[0].imageUrl}
                  alt={item.title}
                  className="h-96 w-full object-cover"
                />
                {item.images.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto p-3" style={{ background: "#141e19" }}>
                    {item.images.map((img, idx) => (
                      <button
                        key={img.id}
                        type="button"
                        onClick={() => setSelectedImageIdx(idx)}
                        className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition"
                        style={{
                          borderColor: idx === selectedImageIdx ? "#d99127" : "transparent",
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
                style={{ background: "#fff", color: "#18352b" }}
              >
                {item.category}
              </div>
            )}
          </div>

          <div
            className="rounded-2xl border border-white/10 p-6"
            style={{ background: "#141e19" }}
          >
            <div className="mb-3 flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider">
              <span
                className="rounded-full px-3 py-1"
                style={{ background: "#253b30", color: "#c2cbc5" }}
              >
                {item.category}
              </span>
              <span
                className="rounded-full px-3 py-1"
                style={{ background: "#202a23", color: "#c2cbc5" }}
              >
                {item.condition.replace("_", " ")}
              </span>
              <span
                className="rounded-full px-3 py-1"
                style={{ background: "#fff", color: "#17130d" }}
              >
                {item.status}
              </span>
            </div>
            <h2 className="text-xl font-bold text-white">
              Item Description
            </h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[#aeb9b1]">
              {item.description}
            </p>
          </div>
        </div>

        <div className="space-y-6 lg:col-span-5">
          <div
            className="rounded-2xl border border-white/10 p-6 text-[#f3f5f2]"
            style={{
              background: "#141e19",
            }}
          >
            <div className="flex items-start justify-between border-b border-white/15 pb-4">
              <div>
                <p className="auction-card-kicker" style={{ marginBottom: "6px" }}>
                  {item.currentHighestBid !== null ? "CURRENT HIGHEST BID" : "STARTING PRICE"}
                </p>
                <div className="text-3xl font-extrabold tracking-tight text-white">
                  {formatLkr(item.currentHighestBid ?? item.startingPrice)}
                </div>
                <div className="mt-1 text-xs text-[#aeb9b1]">
                  {item.bidCount ?? bids.length} bids · Min increment {formatLkr(item.minBidIncrement)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#aeb9b1]">
                  Time left
                </div>
                <div className="mt-1 text-lg font-bold text-[#e7a12d]">
                  {formatCountdown(item.endsAt, nowMs)}
                </div>
                {extendedNotice && (
                  <div className="mt-1 rounded bg-[#e7a12d] px-2 py-0.5 text-[11px] font-bold text-[#241a0b]">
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
              <div className="mt-5 rounded-xl bg-[#202a23] p-4 text-center text-sm">
                <p className="mb-3 text-[#c2cbc5]">Sign in to place a live bid on this item.</p>
                <Link
                  href="/dashboard"
                  className="inline-block rounded-full px-5 py-2.5 text-xs font-bold"
                  style={{ background: "#e7a12d", color: "#241a0b" }}
                >
                  Sign in / Register
                </Link>
              </div>
            ) : isSeller ? (
              <div className="mt-5 rounded-xl bg-[#202a23] p-4 text-center text-xs text-[#c2cbc5]">
                This is your listing. Watch live bids arrive here in real time.
              </div>
            ) : isEnded ? (
              <div className="mt-5 rounded-xl bg-[#202a23] p-4 text-center text-sm font-semibold text-[#c2cbc5]">
                Bidding has closed ({item.status}).
              </div>
            ) : (
              <div className="mt-5 space-y-3">
                <form onSubmit={handlePlaceBid} className="space-y-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#c2cbc5]">
                      Your bid (minimum {formatLkr(minNextBid)})
                    </label>
                    <input
                      id="bid-amount"
                      type="number"
                      step="any"
                      min={minNextBid}
                      required
                      value={bidAmount}
                      onChange={(e) => setBidAmount(e.target.value)}
                      className="w-full rounded-lg border border-white/20 bg-[#0c0f0d] px-3 py-2.5 text-base font-bold text-white outline-none focus:border-[#e7a12d]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-full py-3 text-sm font-bold transition disabled:opacity-50"
                    style={{ background: "#d99127", color: "#17130d" }}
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
                    style={{ background: "#fff", color: "#17130d" }}
                  >
                    Buy Now for {formatLkr(item.buyNowPrice)}
                  </button>
                )}
              </div>
            )}
          </div>

          <div
            className="rounded-2xl border border-white/10 p-6"
            style={{ background: "#141e19" }}
          >
            <p className="eyebrow" style={{ marginBottom: "8px", color: "#fff" }}>
              REAL-TIME FEED
            </p>
            <h3 className="mb-4 text-lg font-bold text-white">
              Live Bid History
            </h3>
            {bids.length === 0 ? (
              <p className="text-sm text-[#aeb9b1]">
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
                        ? { background: "#253b30", color: "#f3f5f2", fontWeight: 700 }
                        : { background: "#1a2921", color: "#d5ddd7" }
                    }
                  >
                    <div>
                      <span>
                        {b.bidder ? `${b.bidder.firstName} ${b.bidder.lastName}` : "Bidder"}
                      </span>
                      {idx === 0 && (
                        <span
                          className="ml-2 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase"
                          style={{ background: "#d99127", color: "#17130d" }}
                        >
                          Highest
                        </span>
                      )}
                    </div>
                    <div className="text-right">
                      <div>{formatLkr(b.amount)}</div>
                      <div className="text-[11px] font-normal text-[#9ba79f]">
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
        <section className="mx-auto max-w-[1120px] px-5 pb-12 sm:px-8">
          <p className="eyebrow" style={{ marginBottom: "6px" }}>
            YOU MIGHT ALSO LIKE
          </p>
          <h2
            className="mb-5 text-2xl font-bold"
            style={{ color: "#f3f5f2" }}
          >
            Similar Auctions
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {similarItems.map((sim) => (
              <Link
                key={sim.itemId}
                href={`/auctions/${sim.itemId}`}
                className="flex flex-col justify-between rounded-2xl p-4 transition hover:-translate-y-0.5 hover:shadow-md"
                style={{ background: "#141e19", border: "1px solid #ffffff1a" }}
              >
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "#648139" }}>
                    {sim.category}
                  </div>
                  <div className="mt-1 line-clamp-1 font-bold text-white">
                    {sim.title}
                  </div>
                  <div className="mt-1 text-xs text-[#aeb9b1]">
                    {sim.reason}
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-xs">
                  <span className="font-extrabold text-white">
                    {formatLkr(sim.currentHighestBid ?? sim.startingPrice)}
                  </span>
                  <span className="text-[#9ba79f]">{sim.bidCount} bids</span>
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
