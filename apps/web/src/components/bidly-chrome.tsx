"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { getSession, logoutSession, type Session } from "@/lib/api";

function ArrowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20">
      <path d="M4 10h11M10.5 5.5 15 10l-4.5 4.5" />
    </svg>
  );
}

type BidlyHeaderProps = {
  kicker: string;
  title: string;
  subtitle?: string;
  ctaLabel?: string;
  ctaHref?: string;
  rightSlot?: ReactNode;
};

export function BidlyHeader({
  kicker,
  title,
  subtitle,
  ctaLabel = "Browse Auctions",
  ctaHref = "/auctions",
  rightSlot,
}: BidlyHeaderProps) {
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    setSession(getSession());
  }, []);

  async function handleSignOut() {
    await logoutSession();
    setSession(null);
    window.location.assign("/");
  }

  return (
    <section
      className="auction-hero"
      style={{ minHeight: "340px", paddingBottom: "48px" }}
    >
      <nav className="auction-utility-nav" aria-label="Utility navigation">
        <div className="auction-utility-inner">
          <div className="auction-utility-links">
            <Link className="auction-utility-brand" href="/">
              Bidly
            </Link>
            <Link href="/auctions">Auctions</Link>
            <Link href="/dashboard">Workspace</Link>
          </div>
          <div className="auction-utility-actions">
            {rightSlot}
            {session ? (
              <>
                <Link
                  href="/dashboard"
                  style={{ color: "#f3f1ec", fontSize: "13px", opacity: 0.9 }}
                >
                  {session.user.firstName}
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="auction-language"
                >
                  Sign out
                </button>
              </>
            ) : (
              <Link
                href="/dashboard"
                style={{ color: "#f3f1ec", fontSize: "13px", opacity: 0.9 }}
              >
                Sign in
              </Link>
            )}
          </div>
        </div>
      </nav>

      <nav className="auction-nav container" aria-label="Main navigation">
        <Link className="auction-logo" href="/">
          Bidly
        </Link>
        <div className="auction-nav-links">
          <Link href="/auctions">Auctions</Link>
          <Link href="/dashboard">Sell an item</Link>
          <Link className="auction-nav-cta" href={ctaHref}>
            {ctaLabel} <ArrowIcon />
          </Link>
        </div>
      </nav>

      <div className="auction-copy container" style={{ paddingTop: "36px" }}>
        <div className="auction-headline">
          <p className="auction-kicker">{kicker}</p>
          <h1
            style={{
              fontSize: "clamp(34px, 5vw, 56px)",
              lineHeight: 0.96,
              marginBottom: "14px",
            }}
          >
            {title}
          </h1>
          {subtitle && (
            <p style={{ color: "#d6d9e6", fontSize: "16px", maxWidth: "560px", margin: 0 }}>
              {subtitle}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

export function BidlyFooter() {
  return (
    <footer className="auction-footer">
      <div className="footer-panel">
        <div className="container footer-newsletter">
          <h2>Find your next great deal</h2>
          <Link className="footer-action" href="/auctions">
            Explore auctions
            <span>
              <ArrowIcon />
            </span>
          </Link>
        </div>
        <div className="container footer-main">
          <div className="footer-column">
            <h3>Marketplace</h3>
            <Link href="/auctions?category=VEHICLES">Vehicles</Link>
            <Link href="/auctions?category=ELECTRONICS">Electronics</Link>
            <Link href="/auctions?category=HOUSEHOLD">Household</Link>
            <Link href="/auctions?category=LIFESTYLE">Lifestyle</Link>
            <Link href="/auctions?category=LAND">Land</Link>
          </div>
          <div className="footer-column">
            <h3>Platform</h3>
            <Link href="/">Home</Link>
            <Link href="/auctions">Live Auctions</Link>
            <Link href="/dashboard">Sell an item</Link>
          </div>
          <div className="footer-column">
            <h3>Account</h3>
            <Link href="/dashboard">Dashboard</Link>
            <Link href="/dashboard">My Bids</Link>
            <Link href="/dashboard">Won &amp; Sold</Link>
          </div>
          <div className="footer-globe" aria-hidden="true">
            <div className="footer-bid-sign">
              <span>BID</span>
              <strong>01</strong>
            </div>
          </div>
        </div>
        <div className="container footer-brand-row">
          <div className="footer-brand">
            <Link className="auction-logo" href="/">
              Bidly
            </Link>
            <p>
              A trusted marketplace for discovering, bidding, and owning what matters to you.
            </p>
          </div>
          <div className="footer-trust-list">
            <span>LIVE WEBSOCKET BIDDING</span>
            <span>BUY NOW</span>
            <span>GOODS AUCTIONS</span>
          </div>
        </div>
        <div className="container footer-bottom">
          <span>© 2026 Bidly. All rights reserved.</span>
          <span>English · සිංහල</span>
        </div>
      </div>
    </footer>
  );
}
