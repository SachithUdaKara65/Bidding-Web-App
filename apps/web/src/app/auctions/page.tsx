"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BidlyFooter, BidlyHeader } from "@/components/bidly-chrome";
import { AuctionBackgroundGraphics } from "@/components/auction-background-graphics";
import {
  apiRequest,
  getSession,
  queryString,
  type Item,
  type ItemCategory,
  type ItemCondition,
  type RecommendedItem,
} from "@/lib/api";
import { formatLkr } from "@/lib/currency";

const CATEGORIES: { value: "" | ItemCategory; label: string }[] = [
  { value: "", label: "All categories" },
  { value: "VEHICLES", label: "Vehicles" },
  { value: "ELECTRONICS", label: "Electronics" },
  { value: "HOUSEHOLD", label: "Household" },
  { value: "LIFESTYLE", label: "Lifestyle" },
  { value: "LAND", label: "Land" },
  { value: "OTHER", label: "Other" },
];

const CONDITIONS: { value: "" | ItemCondition; label: string }[] = [
  { value: "", label: "Any condition" },
  { value: "NEW", label: "New" },
  { value: "LIKE_NEW", label: "Like new" },
  { value: "USED", label: "Used" },
  { value: "FOR_PARTS", label: "For parts" },
];

function formatCountdown(endsAt: string, nowMs: number) {
  const diff = new Date(endsAt).getTime() - nowMs;
  if (diff <= 0) return "Ended";
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m ${secs}s`;
}

export default function AuctionsMarketplacePage() {
  const [items, setItems] = useState<Item[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<"" | ItemCategory>("");
  const [condition, setCondition] = useState<"" | ItemCondition>("");
  const [sort, setSort] = useState<"ending_soon" | "newest" | "price_asc" | "price_desc">("ending_soon");
  const [recommended, setRecommended] = useState<RecommendedItem[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const session = getSession();
    if (!session) return;
    apiRequest<{ items: RecommendedItem[] }>("/ai/recommendations/me?topK=3")
      .then((res) => setRecommended(res.items ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const qs = queryString({
      search: search || undefined,
      category: category || undefined,
      condition: condition || undefined,
      status: "ACTIVE",
      sort,
      limit: 24,
    });

    apiRequest<{ items: Item[]; total: number }>(`/items${qs}`)
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setTotal(res.total);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load auctions");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [search, category, condition, sort]);

  return (
    <main className="auction-page auction-room-main min-h-screen">
      <AuctionBackgroundGraphics />
      <BidlyHeader
        kicker="LIVE GOODS MARKETPLACE"
        title="Bid on what matters to you."
        subtitle="Real-time auctions across vehicles, electronics, household items, lifestyle goods, and land."
        ctaLabel="Sell an item"
        ctaHref="/dashboard"
      />

      <section className="container py-12">
        <div className="mb-6 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="eyebrow" style={{ marginBottom: "6px" }}>
              DISCOVER ACTIVE LISTINGS
            </p>
            <h2
              style={{
                color: "#18352b",
                fontFamily: '"Arial Black", Arial, Helvetica, sans-serif',
                fontSize: "clamp(26px, 3.5vw, 38px)",
                letterSpacing: "-0.04em",
                margin: 0,
              }}
            >
              Live Auctions
            </h2>
          </div>
          <span className="text-sm font-semibold" style={{ color: "#42604e" }}>
            {total} active {total === 1 ? "listing" : "listings"}
          </span>
        </div>

        <div
          className="mb-8 grid gap-3 rounded-2xl p-4 md:grid-cols-4"
          style={{
            background: "#fff",
            border: "1px solid #e6e9e3",
            boxShadow: "0 10px 28px rgba(24, 53, 43, 0.05)",
          }}
        >
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search items..."
            className="rounded-lg px-3 py-2.5 text-sm outline-none"
            style={{ border: "1px solid #d5ded2", color: "#172620", background: "#f7f7f3" }}
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as "" | ItemCategory)}
            className="rounded-lg px-3 py-2.5 text-sm outline-none"
            style={{ border: "1px solid #d5ded2", color: "#172620", background: "#f7f7f3" }}
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
          <select
            value={condition}
            onChange={(e) => setCondition(e.target.value as "" | ItemCondition)}
            className="rounded-lg px-3 py-2.5 text-sm outline-none"
            style={{ border: "1px solid #d5ded2", color: "#172620", background: "#f7f7f3" }}
          >
            {CONDITIONS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
            className="rounded-lg px-3 py-2.5 text-sm outline-none"
            style={{ border: "1px solid #d5ded2", color: "#172620", background: "#f7f7f3" }}
          >
            <option value="ending_soon">Ending soonest</option>
            <option value="newest">Newest listed</option>
            <option value="price_asc">Lowest starting price</option>
            <option value="price_desc">Highest starting price</option>
          </select>
        </div>

        {recommended.length > 0 && (
          <div className="mb-10">
            <p className="eyebrow" style={{ marginBottom: "6px" }}>
              AI PICKS FOR YOU
            </p>
            <h3
              className="mb-4 text-xl font-bold"
              style={{ color: "#18352b" }}
            >
              Recommended Auctions
            </h3>
            <div className="grid gap-4 sm:grid-cols-3">
              {recommended.map((rec) => (
                <Link
                  key={rec.itemId}
                  href={`/auctions/${rec.itemId}`}
                  className="flex flex-col justify-between rounded-2xl p-4 transition hover:-translate-y-0.5 hover:shadow-md"
                  style={{ background: "#15182b", color: "#f3f1ec", border: "1px solid #ffffff24" }}
                >
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#b7d94c]">
                      {rec.category} · {rec.reason}
                    </div>
                    <div className="mt-1 line-clamp-1 text-base font-bold text-white">
                      {rec.title}
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span className="font-bold text-[#ffb347]">
                      {formatLkr(rec.currentHighestBid ?? rec.startingPrice)}
                    </span>
                    <span className="text-[#8e9ab5]">{rec.bidCount} bids</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-72 animate-pulse rounded-2xl"
                style={{ background: "#fff", border: "1px solid #e6e9e3" }}
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div
            className="rounded-2xl p-12 text-center"
            style={{ background: "#fff", border: "1px solid #e6e9e3" }}
          >
            <h3 className="text-lg font-bold" style={{ color: "#18352b" }}>
              No active auctions found
            </h3>
            <p className="mt-1 text-sm" style={{ color: "#5e6b65" }}>
              Try clearing your filters or list the first item from your workspace.
            </p>
            <Link
              href="/dashboard"
              className="mt-5 inline-flex items-center rounded-full px-6 py-3 text-sm font-bold"
              style={{ background: "#ffb347", color: "#241a0b" }}
            >
              List an item
            </Link>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => {
              const displayPrice = item.currentHighestBid ?? item.startingPrice;
              const cover = item.images?.[0]?.thumbnailUrl ?? item.images?.[0]?.imageUrl;
              return (
                <Link
                  key={item.id}
                  href={`/auctions/${item.id}`}
                  className="group flex flex-col overflow-hidden rounded-2xl transition hover:-translate-y-0.5 hover:shadow-lg"
                  style={{ background: "#fff", border: "1px solid #e6e9e3" }}
                >
                  <div className="relative h-48 w-full" style={{ background: "#e9eee2" }}>
                    {cover ? (
                      <img
                        src={cover}
                        alt={item.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div
                        className="flex h-full items-center justify-center text-xs font-extrabold uppercase tracking-widest"
                        style={{ color: "#42604e" }}
                      >
                        {item.category}
                      </div>
                    )}
                    <span
                      className="absolute right-3 top-3 rounded-full px-3 py-1 text-xs font-bold"
                      style={{ background: "#15182bd9", color: "#ffb347" }}
                    >
                      {formatCountdown(item.endsAt, nowMs)}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
                        <span style={{ color: "#648139" }}>{item.category}</span>
                        <span style={{ color: "#748078" }}>
                          {item.condition.replace("_", " ")}
                        </span>
                      </div>
                      <h3
                        className="line-clamp-1 text-lg font-bold group-hover:underline"
                        style={{ color: "#18352b" }}
                      >
                        {item.title}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs" style={{ color: "#5e6b65" }}>
                        {item.description}
                      </p>
                    </div>
                    <div
                      className="mt-4 flex items-end justify-between pt-3"
                      style={{ borderTop: "1px solid #edf0eb" }}
                    >
                      <div>
                        <div
                          className="text-[10px] font-bold uppercase tracking-wider"
                          style={{ color: "#748078" }}
                        >
                          {item.currentHighestBid !== null ? "Current bid" : "Starting bid"}
                        </div>
                        <div className="text-xl font-extrabold" style={{ color: "#18352b" }}>
                          {formatLkr(displayPrice)}
                        </div>
                      </div>
                      <div className="text-right text-xs">
                        <div style={{ color: "#5e6b65" }}>{item.bidCount ?? 0} bids</div>
                        {item.buyNowPrice && (
                          <div className="font-bold" style={{ color: "#648139" }}>
                            Buy Now {formatLkr(item.buyNowPrice)}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <BidlyFooter />
    </main>
  );
}
