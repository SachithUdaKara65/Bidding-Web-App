"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { apiRequest, getSession, saveSession, type Session } from "@/lib/api";
import { ProfileDropdown } from "@/components/profile-dropdown";

type Language = "en" | "si";
type AuthMode = "login" | "register";
type WorkflowCounts = {
  items: number;
  bids: number;
  activeAuctions: number;
  soldItems: number;
};

const heroImages = ["/hero-tender.png", "/hero-secure-bidding.png"];
const benefitImages = [
  "/benefit-better-opportunities.jpg",
  "/benefit-confident-bidding.jpg",
  "/benefit-less-paperwork.jpg",
  "/benefit-ai-support.jpg",
] as const;
const benefitIcons = [
  "M14.5 14.5 21 21M16.5 10.5a6 6 0 1 1-12 0 6 6 0 0 1 12 0Z",
  "M7 3h10v4h3v14H4V3h3Zm1 10 2.5 2.5L16 10",
  "M11 5h10v15H8v-3M5 8h10v13H3V8h2Z",
  "M12 2l1.8 7.2L21 11l-7.2 1.8L12 20l-1.8-7.2L3 11l7.2-1.8L12 2Z",
] as const;

const copy = {
  en: {
    auctions: "Auctions", sell: "Sell an item", signIn: "Sign in", browse: "Explore live bids", kicker: "BID ON MORE THAN JUST VEHICLES",
    title: "Bid on what matters to you.",
    workflowLabel: "Live auction activity",
    workflowSteps: [
      { key: "items", label: "List items" },
      { key: "bids", label: "Live bids placed" },
      { key: "activeAuctions", label: "Active auctions" },
      { key: "soldItems", label: "Items sold" },
    ],
    workflowUnavailable: "Live auction totals are temporarily unavailable.",
    capabilities: ["LIVE WEBSOCKET BIDDING", "INSTANT OUTBID UPDATES", "BUY NOW OPTION", "ANTI-SNIPE EXTENSION", "SELLER DASHBOARD", "VERIFIED ACCOUNTS"],
    featureTitle: "A better way to list, bid, and win goods.",
    benefitsTitle: "What you get here.",
    benefits: [
      { title: "Better finds", description: "Browse live auctions across vehicles, electronics, household goods, and more." },
      { title: "Real-time bidding", description: "Watch bids update live via WebSockets with automatic anti-snipe protection." },
      { title: "Buy or sell", description: "Use one account to both list your own items and bid on others." },
      { title: "Instant Buy Now", description: "Skip waiting and claim eligible items immediately at the Buy Now price." },
    ],
    featureSteps: [
      {
        index: "01 / DISCOVER",
        title: "Find the right item",
        description: "Search active auctions by title, category, or condition. Check the current highest bid and countdown before bidding.",
        link: "Explore auctions",
        href: "/auctions",
        details: [],
      },
    ],
    nextFeature: {
      index: "02 / BID OR SELL",
      title: "Place live bids or list goods",
      description: "Join any live auction room to place bids in real time, or publish your own item for buyers to bid on.",
      link: "Open your dashboard",
      href: "/dashboard",
      details: [],
    },
    intro: "Find vehicles, electronics, household essentials, lifestyle items, and land in one trusted marketplace. Discover it, bid on it, own it.",
    current: "Current bid", bids: "bids", ends: "Ends in", activity: "Recent activity", sold: "SOLD",
    closes: "Live auction", featured: "Featured auctions", view: "View all auctions", bidNow: "Bid now",
    language: "සිංහල", getStarted: "Get started", toWorkspace: "To Workspace", ctaTitle: "Ready to place your bid?", ctaDescription: "Explore live auctions and win the goods you want.", ctaAction: "Browse auctions", footerCtaTitle: "Find your next great deal", footerCtaAction: "Explore auctions", footerDescription: "A trusted marketplace for discovering, bidding, and owning what matters to you.", marketplace: "Marketplace",
    company: "Company", support: "Support", categories: "Categories", about: "About us", contact: "Contact us", help: "Help center",
    vehicles: "Vehicles", electronics: "Electronics", household: "Household", lifestyle: "Lifestyle", land: "Land", rights: "All rights reserved.",
    login: "Log in", register: "Register", welcomeBack: "Welcome back", createAccount: "Create your account", name: "Full name", email: "Email address", password: "Password", continueLogin: "Log in", continueRegister: "Create account", noAccount: "New to Bidly?", haveAccount: "Already have an account?", close: "Close",
  },
  si: {
    auctions: "වෙන්දේසි", sell: "භාණ්ඩයක් විකිණීම", signIn: "ඇතුළු වන්න", browse: "සජීවී ලංසු සොයන්න", kicker: "වාහනවලට පමණක් සීමා නොවූ ලංසු",
    title: "ඔබට වැදගත් දේ සඳහා ලංසු තබන්න.",
    workflowLabel: "සජීවී වෙන්දේසි ක්‍රියාවලිය",
    workflowSteps: [
      { key: "items", label: "භාණ්ඩ ලැයිස්තුගත කරන්න" },
      { key: "bids", label: "සජීවී ලංසු තබන්න" },
      { key: "activeAuctions", label: "සක්‍රීය වෙන්දේසි" },
      { key: "soldItems", label: "විකුණූ භාණ්ඩ" },
    ],
    workflowUnavailable: "සජීවී දත්ත තාවකාලිකව ලබාගත නොහැක.",
    capabilities: ["සජීවී ලංසු", "ක්ෂණික යාවත්කාලීන", "Buy Now පහසුකම", "කාලය දිගු කිරීමේ ආරක්ෂාව", "විකුණුම් පුවරුව", "තහවුරු කළ ගිණුම්"],
    featureTitle: "භාණ්ඩ විකිණීමට සහ ලංසු තැබීමට වඩා හොඳ මඟක්.",
    benefitsTitle: "ඔබට මෙහි ලැබෙන්නේ.",
    benefits: [
      { title: "වඩා හොඳ භාණ්ඩ", description: "වාහන, ඉලෙක්ට්‍රොනික, ගෘහ භාණ්ඩ සහ තවත් දේ සඳහා සජීවී වෙන්දේසි බලන්න." },
      { title: "සජීවී ලංසු තැබීම", description: "WebSockets හරහා ක්ෂණිකව ලංසු යාවත්කාලීන වන ආකාරය බලන්න." },
      { title: "විකිණීම සහ මිලදී ගැනීම", description: "එකම ගිණුමකින් භාණ්ඩ විකිණීමටත් ලංසු තැබීමටත් හැකිය." },
      { title: "ක්ෂණික මිලදී ගැනීම", description: "Buy Now මිලට භාණ්ඩ ක්ෂණිකව මිලදී ගන්න." },
    ],
    featureSteps: [
      {
        index: "01 / සොයන්න",
        title: "ඔබට ගැළපෙන භාණ්ඩය සොයාගන්න",
        description: "මාතෘකාව හෝ කාණ්ඩය අනුව සක්‍රීය වෙන්දේසි සොයන්න. වත්මන් ලංසුව සහ අවසන් වේලාව බලන්න.",
        link: "වෙන්දේසි ගවේෂණය කරන්න",
        href: "/auctions",
        details: [],
      },
    ],
    nextFeature: {
      index: "02 / ලංසු හෝ විකිණීම",
      title: "සජීවීව ලංසු තබන්න හෝ භාණ්ඩයක් විකුණන්න",
      description: "සජීවී වෙන්දේසියකට එක්වී ලංසු තබන්න, නැතහොත් ඔබේ භාණ්ඩයක් විකිණීමට පළ කරන්න.",
      link: "පුවරුව විවෘත කරන්න",
      href: "/dashboard",
      details: [],
    },
    intro: "වාහන, ඉලෙක්ට්‍රොනික භාණ්ඩ, ගෘහ උපකරණ, ජීවන රටා භාණ්ඩ සහ ඉඩම් එකම විශ්වාසදායක වෙළඳපොළකින් සොයාගන්න. සොයන්න, ලංසු තබන්න, හිමිකරගන්න.",
    current: "වත්මන් ලංසුව", bids: "ලංසු", ends: "අවසන් වීමට", activity: "මෑත ක්‍රියාකාරකම්", sold: "විකුණන ලදී",
    closes: "සජීවී වෙන්දේසිය", featured: "විශේෂ වෙන්දේසි", view: "සියලුම වෙන්දේසි බලන්න", bidNow: "දැන් ලංසු තබන්න",
    language: "English", getStarted: "ආරම්භ කරන්න", toWorkspace: "Workspace වෙත", ctaTitle: "ඔබේ ලංසුව ඉදිරිපත් කිරීමට සූදානම්ද?", ctaDescription: "සජීවී වෙන්දේසි ගවේෂණය කර ඔබ කැමති භාණ්ඩ දිනාගන්න.", ctaAction: "වෙන්දේසි සොයන්න", footerCtaTitle: "ඔබේ මීළඟ අවස්ථාව සොයාගන්න", footerCtaAction: "වෙන්දේසි ගවේෂණය කරන්න", footerDescription: "ඔබට වැදගත් දේ සොයාගැනීමට, ලංසු තැබීමට සහ හිමිකරගැනීමට විශ්වාසදායක වෙළඳපොළක්.", marketplace: "වෙළඳපොළ",
    company: "සමාගම", support: "සහාය", categories: "කාණ්ඩ", about: "අප ගැන", contact: "අප හා සම්බන්ධ වන්න", help: "උදවු මධ්‍යස්ථානය",
    vehicles: "වාහන", electronics: "ඉලෙක්ට්‍රොනික", household: "ගෘහ භාණ්ඩ", lifestyle: "ජීවන රටාව", land: "ඉඩම්", rights: "සියලුම හිමිකම් ඇවිරිණි.",
    login: "ඇතුළු වන්න", register: "ලියාපදිංචි වන්න", welcomeBack: "නැවත සාදරයෙන් පිළිගනිමු", createAccount: "ඔබේ ගිණුම සාදන්න", name: "සම්පූර්ණ නම", email: "විද්‍යුත් තැපෑල", password: "මුරපදය", continueLogin: "ඇතුළු වන්න", continueRegister: "ගිණුම සාදන්න", noAccount: "Bidly වෙත අලුත්ද?", haveAccount: "දැනටමත් ගිණුමක් තිබේද?", close: "වසන්න",
  },
} as const;

function ArrowIcon() {
  return <svg aria-hidden="true" viewBox="0 0 20 20"><path d="M4 10h11M10.5 5.5 15 10l-4.5 4.5" /></svg>;
}

function CarIllustration() {
  return (
    <svg className="auction-car" viewBox="0 0 440 150" role="img" aria-label="Land Rover Defender driving at dusk">
      <ellipse cx="220" cy="140" rx="200" ry="7" fill="#000" opacity=".35" />
      <path d="M16 104V30Q16 22 22 22h270l12 38h114q6 0 6 6v38H16Z" fill="#526d58" />
      <path d="M16 32V28q0-6 6-6h270l4 10Z" fill="#e8e6df" />
      <path d="M16 64h408M16 98h408" stroke="#33493a" strokeWidth="3" />
      <path d="M28 38h114v22H28zM152 38h62v22h-62zM224 38h58l12 22h-70z" fill="#1b2340" />
      <path d="M146 34v64M218 34v64" stroke="#2b3f33" strokeWidth="3" />
      <circle cx="104" cy="108" r="37" fill="#141a16" /><circle cx="346" cy="108" r="37" fill="#141a16" />
      <circle cx="104" cy="108" r="18" fill="#aab3c9" /><circle cx="346" cy="108" r="18" fill="#aab3c9" />
      <path d="M104 91v34M87 108h34M92 96l24 24M116 96l-24 24M346 91v34M329 108h34M334 96l24 24M358 96l-24 24" stroke="#0d0f1d" strokeWidth="3" />
      <circle cx="104" cy="108" r="5" fill="#0d0f1d" /><circle cx="346" cy="108" r="5" fill="#0d0f1d" />
      <ellipse cx="421" cy="76" rx="4" ry="8" fill="#fff4d6" /><rect x="14" y="70" width="6" height="20" rx="2" fill="#e5484d" />
    </svg>
  );
}

export default function HomePage() {
  const [language, setLanguage] = useState<Language>("en");
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const [authError, setAuthError] = useState("");
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [activeHeroImage, setActiveHeroImage] = useState(0);
  const [session, setSession] = useState<Session | null>(null);
  const [workflowCounts, setWorkflowCounts] = useState<WorkflowCounts | null>(null);
  const [workflowError, setWorkflowError] = useState("");
  const [showNextFeature, setShowNextFeature] = useState(false);
  const [activeBenefit, setActiveBenefit] = useState<number | null>(null);
  const featureJourneyRef = useRef<HTMLDivElement>(null);
  const t = copy[language];

  useEffect(() => {
    setSession(getSession());
    const syncSession = () => setSession(getSession());
    window.addEventListener("bidly-session-updated", syncSession);
    const saved = window.localStorage.getItem("bidly-language");
    if (saved === "en" || saved === "si") setLanguage(saved);
    if (window.localStorage.getItem("bidly-pending-bid-url")) setAuthMode("login");

    const intervalId = window.setInterval(() => {
      setActiveHeroImage((current) => (current + 1) % heroImages.length);
    }, 5000);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("bidly-session-updated", syncSession);
    };
  }, []);

  useEffect(() => {
    let frameId = 0;
    const updateNextFeature = () => {
      frameId = 0;
      const journey = featureJourneyRef.current;
      if (!journey) return;

      const journeyTop = journey.getBoundingClientRect().top + window.scrollY;
      const distanceScrolled = Math.max(0, window.scrollY - journeyTop);
      const shouldShow = distanceScrolled >= Math.max(window.innerHeight, 1) * 0.2;
      setShowNextFeature((current) => current === shouldShow ? current : shouldShow);
    };
    const scheduleUpdate = () => {
      if (frameId === 0) frameId = window.requestAnimationFrame(updateNextFeature);
    };

    updateNextFeature();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);

    return () => {
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      if (frameId !== 0) window.cancelAnimationFrame(frameId);
    };
  }, []);

  useEffect(() => {
    let active = true;
    let requestInFlight = false;

    async function refreshWorkflowCounts() {
      if (requestInFlight || document.visibilityState !== "visible") return;
      requestInFlight = true;
      try {
        const counts = await apiRequest<WorkflowCounts>("/stats/workflow");
        if (active) {
          setWorkflowCounts(counts);
          setWorkflowError("");
        }
      } catch (error) {
        if (active) {
          const detail = error instanceof Error ? error.message : "";
          setWorkflowError(detail ? `${t.workflowUnavailable} ${detail}` : t.workflowUnavailable);
        }
      } finally {
        requestInFlight = false;
      }
    }

    void refreshWorkflowCounts();
    const intervalId = window.setInterval(() => void refreshWorkflowCounts(), 15_000);
    document.addEventListener("visibilitychange", refreshWorkflowCounts);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", refreshWorkflowCounts);
    };
  }, [t.workflowUnavailable]);

  const switchLanguage = () => {
    const next = language === "en" ? "si" : "en";
    setLanguage(next);
    window.localStorage.setItem("bidly-language", next);
  };

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError("");
    setAuthSubmitting(true);
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());
    const fullName = String(payload.fullName ?? "").trim();
    const [firstName = "", ...lastNameParts] = fullName.split(/\s+/);
    const lastName = lastNameParts.join(" ");
    if (authMode === "register" && (!firstName || !lastName)) {
      setAuthError("Enter your first and last name.");
      setAuthSubmitting(false);
      return;
    }

    try {
      const session = await apiRequest<Session>(`/auth/${authMode === "register" ? "register" : "login"}`, {
        method: "POST",
        body: JSON.stringify(
          authMode === "register"
            ? {
                email: payload.email,
                password: payload.password,
                firstName,
                lastName,
              }
            : { email: payload.email, password: payload.password },
        ),
      });
      saveSession(session);
      const pendingBidUrl = window.localStorage.getItem("bidly-pending-bid-url");
      if (pendingBidUrl?.startsWith("/auctions/")) {
        window.localStorage.removeItem("bidly-pending-bid-url");
        window.location.assign(pendingBidUrl);
        return;
      }
      window.location.assign("/dashboard");
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Could not authenticate. Please try again.");
    } finally {
      setAuthSubmitting(false);
    }
  }

  return (
    <main className="auction-page" lang={language === "si" ? "si" : "en"}>
      <section className="auction-hero">
        <nav className="auction-utility-nav" aria-label="Utility navigation">
          <div className="auction-utility-inner">
            <div className="auction-utility-links">
              <a className="auction-utility-brand" href="/">Bidly</a>
              <a href="/auctions">{t.auctions}</a>
              <a href="/dashboard">Workspace</a>
            </div>
            <div className="auction-utility-actions">
              <button className="auction-language" type="button" onClick={switchLanguage}>EN / සිං</button>
              {session ? (
                <ProfileDropdown
                  session={session}
                  onSignOut={() => setSession(null)}
                />
              ) : (
                <button type="button" onClick={() => { setAuthError(""); setAuthMode("login"); }}>{t.signIn}</button>
              )}
            </div>
          </div>
        </nav>
        <nav className="auction-nav container" aria-label="Main navigation">
          <a className="auction-logo" href="/">Bidly</a>
          <div className="auction-nav-links">
            <a href="/auctions">{t.auctions}</a>
            <button type="button" onClick={() => { setAuthError(""); setAuthMode("register"); }}>{t.sell}</button>
            <button className="auction-nav-cta" type="button" onClick={() => { setAuthError(""); setAuthMode("register"); }}>{t.getStarted} <ArrowIcon /></button>
          </div>
        </nav>
        <div className="auction-copy container">
          <div className="auction-headline">
            <p className="auction-kicker">{t.kicker}</p>
            <h1>{t.title}</h1>
            {session ? (
              <a className="auction-hero-cta" href="/dashboard">
                {t.toWorkspace}
                <ArrowIcon />
              </a>
            ) : (
              <button className="auction-hero-cta" type="button" onClick={() => { setAuthError(""); setAuthMode("register"); }}>
                {t.getStarted}
                <ArrowIcon />
              </button>
            )}
          </div>
        </div>
        <div className="auction-skyline" aria-hidden="true"><span>▥</span><span>▦</span><span>▥</span><span>▦</span><span>▥</span></div>
        <div className="auction-sign sign-left">ගාලු පාර<small>Galle Road</small></div>
        <div className="auction-sign sign-right">කොළඹ<small>Colombo 5 km</small></div>
        <div className="auction-road" aria-hidden="true"><div className="road-lines" /></div>
        <div className="auction-car-wrap" aria-hidden="true">
          {heroImages.map((image, index) => (
            <img
              key={image}
              className={`auction-hero-image${activeHeroImage === index ? " is-active" : ""}`}
              src={image}
              alt=""
            />
          ))}
        </div>
      </section>
      <section className="platform-highlights" aria-label={t.workflowLabel}>
        <div className="platform-highlight-grid">
          {t.workflowSteps.map((step) => (
            <article className="platform-highlight-item" key={step.key}>
              <p className="platform-highlight-number">
                {workflowCounts ? workflowCounts[step.key].toLocaleString() : "—"}
              </p>
              <h2>{step.label}</h2>
            </article>
          ))}
        </div>
        {workflowError && <p className="workflow-stats-error" role="status">{workflowError}</p>}
        <div className="workflow-ticker" role="group" aria-label={t.capabilities.join(", ")}>
          <div className="workflow-ticker-track">
            {[false, true].map((duplicate) => (
              <div className="workflow-ticker-group" aria-hidden={duplicate || undefined} key={String(duplicate)}>
                {t.capabilities.map((capability) => (
                  <span className="workflow-ticker-item" key={capability}>
                    <span className="workflow-ticker-dot" aria-hidden="true" />
                    {capability}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="marketplace-feature" aria-labelledby="marketplace-feature-title">
        <div className="marketplace-feature-inner">
          <header className="marketplace-feature-heading">
            <h2 id="marketplace-feature-title">{t.featureTitle}</h2>
          </header>
          <section
            className={`marketplace-benefits${activeBenefit !== null && activeBenefit < 2 ? " is-left-pair-active" : ""}${activeBenefit !== null ? " has-active-benefit" : ""}`}
            aria-labelledby="marketplace-benefits-title"
            onMouseLeave={(event) => {
              if (!event.currentTarget.matches(":focus-within")) setActiveBenefit(null);
            }}
          >
            <h2 id="marketplace-benefits-title">{t.benefitsTitle}</h2>
            {activeBenefit !== null && (
              <div
                id="marketplace-benefit-expansion"
                className={`marketplace-benefit-expansion${activeBenefit < 2 ? " is-pair-left" : " is-pair-right"}${activeBenefit % 2 === 1 ? " is-text-first" : ""}`}
                aria-labelledby={`marketplace-benefit-expanded-title-${activeBenefit}`}
                role="region"
              >
                <div className={`marketplace-benefit-visual marketplace-benefit-visual-${activeBenefit}`} aria-hidden="true">
                  {benefitImages[activeBenefit]
                    ? <img src={benefitImages[activeBenefit]} alt="" />
                    : (
                      <svg viewBox="0 0 300 500">
                        <rect x="44" y="52" width="184" height="292" rx="18" />
                        <path d="M80 112h110M80 148h88M80 190h110M80 226h82M80 268h110" />
                        <rect x="104" y="286" width="152" height="156" rx="18" />
                        <path d="m145 362 27 27 48-57" />
                      </svg>
                    )}
                </div>
                <div className="marketplace-benefit-expanded-copy">
                  <h3 id={`marketplace-benefit-expanded-title-${activeBenefit}`}>{t.benefits[activeBenefit].title}</h3>
                  <p id={`marketplace-benefit-expanded-description-${activeBenefit}`}>{t.benefits[activeBenefit].description}</p>
                </div>
              </div>
            )}
            <div className="marketplace-benefit-grid">
              {t.benefits.map((benefit, index) => {
                const isActive = activeBenefit === index;

                return (
                  <article
                    aria-expanded={isActive}
                    aria-controls={isActive ? "marketplace-benefit-expansion" : undefined}
                    aria-describedby={isActive ? `marketplace-benefit-expanded-description-${index}` : undefined}
                    className={`marketplace-benefit-card${isActive ? " is-active" : ""}`}
                    key={benefit.title}
                    onBlur={(event) => {
                      if (!event.currentTarget.matches(":hover")) setActiveBenefit(null);
                    }}
                    onClick={() => {
                      if (window.matchMedia("(hover: none)").matches) {
                        setActiveBenefit((current) => current === index ? null : index);
                      }
                    }}
                    onFocus={(event) => {
                      if (event.currentTarget.matches(":focus-visible")) setActiveBenefit(index);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setActiveBenefit(index);
                      }
                    }}
                    onMouseEnter={() => {
                      if (window.matchMedia("(hover: hover)").matches) setActiveBenefit(index);
                    }}
                    onMouseLeave={(event) => {
                      if (!event.currentTarget.matches(":focus")) setActiveBenefit(null);
                    }}
                    role="button"
                    tabIndex={0}
                  >
                    <div className="marketplace-benefit-collapsed" aria-hidden={isActive}>
                      <svg aria-hidden="true" viewBox="0 0 24 24">
                        <path d={benefitIcons[index]} />
                      </svg>
                      <h3>{benefit.title}</h3>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
          <div className="marketplace-feature-journey" ref={featureJourneyRef}>
            {t.featureSteps.map((step) => (
              <article className="marketplace-feature-scene" key={step.index}>
                <div className={`marketplace-feature-scene-inner${showNextFeature ? " has-next-feature" : ""}`}>
                  <div className="marketplace-feature-art" aria-hidden="true">
                    <span className="marketplace-feature-orbit marketplace-feature-orbit-outer" />
                    <span className="marketplace-feature-orbit marketplace-feature-orbit-inner" />
                    <svg viewBox="0 0 220 220">
                      <path d="M66 48h69l28 28v91H66z" />
                      <path d="M135 48v29h28M85 101h59M85 119h59M85 137h38" />
                      <circle cx="151" cy="151" r="31" />
                      <path d="m137 151 10 10 19-21" />
                    </svg>
                    <span className="marketplace-feature-art-label">{step.index.slice(0, 2)}</span>
                  </div>
                  <span className="marketplace-feature-connector" aria-hidden="true">
                    <svg viewBox="0 0 48 20">
                      <path className="marketplace-feature-connector-line" d="M2 10h39" />
                      <path className="marketplace-feature-connector-head" d="M35.4 3.5a2.5 2.5 0 0 1 3.8-.8l6.3 5.2a2.7 2.7 0 0 1 0 4.2l-6.3 5.2a2.5 2.5 0 0 1-3.8-2V5.5a2.5 2.5 0 0 1 0-2Z" />
                    </svg>
                  </span>
                  <div className="marketplace-feature-flow">
                    <article className="marketplace-feature-card">
                      <span className="marketplace-feature-card-index">{step.index}</span>
                      <h3>{step.title}</h3>
                      <p>{step.description}</p>
                      {step.details.length > 0 && (
                        <ul className="marketplace-feature-detail-list">
                          {step.details.map((detail) => <li key={detail}>{detail}</li>)}
                        </ul>
                      )}
                      <a href={step.href}>{step.link}<ArrowIcon /></a>
                    </article>
                  </div>
                  <article
                    className={`marketplace-feature-card marketplace-feature-overlay-card marketplace-feature-next-card${showNextFeature ? " is-visible" : ""}`}
                    aria-hidden={!showNextFeature}
                  >
                    <span className="marketplace-feature-card-index">{t.nextFeature.index}</span>
                    <h3>{t.nextFeature.title}</h3>
                    <p>{t.nextFeature.description}</p>
                    <ul className="marketplace-feature-detail-list">
                      {t.nextFeature.details.map((detail) => <li key={detail}>{detail}</li>)}
                    </ul>
                    <a href={t.nextFeature.href}>{t.nextFeature.link}<ArrowIcon /></a>
                  </article>
                  <span
                    className={`marketplace-feature-next-connector${showNextFeature ? " is-visible" : ""}`}
                    aria-hidden="true"
                  >
                    <svg viewBox="0 0 20 48">
                      <g transform="translate(0 48) rotate(-90)">
                        <path className="marketplace-feature-connector-line" d="M2 10h39" />
                        <path className="marketplace-feature-connector-head" d="M35.4 3.5a2.5 2.5 0 0 1 3.8-.8l6.3 5.2a2.7 2.7 0 0 1 0 4.2l-6.3 5.2a2.5 2.5 0 0 1-3.8-2V5.5a2.5 2.5 0 0 1 0-2Z" />
                      </g>
                    </svg>
                  </span>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="marketplace-bottom-cta" aria-labelledby="marketplace-bottom-cta-title">
        <div>
          <h2 id="marketplace-bottom-cta-title">{t.ctaTitle}</h2>
          <p>{t.ctaDescription}</p>
        </div>
        <a href="/auctions">{t.ctaAction}<ArrowIcon /></a>
      </section>
      <footer className="auction-footer">
        <div className="footer-panel">
          <div className="container footer-newsletter">
            <h2>{t.footerCtaTitle}</h2>
            <a className="footer-action" href="/auctions">{t.footerCtaAction}<span><ArrowIcon /></span></a>
          </div>
          <div className="container footer-main">
            <div className="footer-column"><h3>{t.marketplace}</h3><a href="#vehicles">{t.vehicles}</a><a href="#electronics">{t.electronics}</a><a href="#household">{t.household}</a><a href="#lifestyle">{t.lifestyle}</a><a href="#land">{t.land}</a></div>
            <div className="footer-column"><h3>{t.company}</h3><a href="#about">{t.about}</a><a href="#contact">{t.contact}</a><button type="button" onClick={() => { setAuthError(""); setAuthMode("register"); }}>{t.sell}</button></div>
            <div className="footer-column"><h3>{t.support}</h3><a href="#help">{t.help}</a><a href="#contact">{t.contact}</a><button type="button" onClick={() => { setAuthError(""); setAuthMode("login"); }}>{t.signIn}</button></div>
            <div className="footer-globe" aria-hidden="true">
              <div className="footer-bid-sign"><span>BID</span><strong>01</strong></div>
            </div>
          </div>
          <div className="container footer-brand-row">
            <div className="footer-brand">
              <a className="auction-logo" href="/">Bidly</a>
              <p>{t.footerDescription}</p>
            </div>
            <div className="footer-trust-list"><span>LIVE WEBSOCKET BIDDING</span><span>BUY NOW</span><span>GOODS AUCTIONS</span></div>
          </div>
          <div className="container footer-bottom"><span>© 2026 Bidly. {t.rights}</span><span>English · සිංහල</span></div>
        </div>
      </footer>
      {authMode && (
        <div className="auth-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setAuthMode(null); }}>
          <section className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
            <button className="auth-close" type="button" onClick={() => { setAuthError(""); setAuthMode(null); }} aria-label={t.close}>×</button>
            <div className="auth-tabs"><button className={authMode === "login" ? "active" : ""} type="button" onClick={() => { setAuthError(""); setAuthMode("login"); }}>{t.login}</button><button className={authMode === "register" ? "active" : ""} type="button" onClick={() => { setAuthError(""); setAuthMode("register"); }}>{t.register}</button></div>
            <p className="auction-kicker">{authMode === "login" ? t.login : t.register}</p>
            <h2 id="auth-title">{authMode === "login" ? t.welcomeBack : t.createAccount}</h2>
            <p className="auth-card-description">
              {authMode === "login"
                ? "Access your bids, active listings, and auction orders."
                : "Start bidding on live auctions or list an item for sale."}
            </p>
            <form onSubmit={submitAuth} className="auth-card-form">
              {authMode === "register" && (
                <label>Full name<input type="text" name="fullName" autoComplete="name" placeholder="Your first and last name" required /></label>
              )}
              <label>{t.email}<input type="email" name="email" autoComplete="email" placeholder="you@domain.com" required /></label>
              <label>{t.password}<input type="password" name="password" autoComplete={authMode === "login" ? "current-password" : "new-password"} minLength={authMode === "register" ? 8 : undefined} placeholder={authMode === "register" ? "At least 8 characters" : "Enter your password"} required /></label>
              {authError && <p className="auth-error" role="alert">{authError}</p>}
              <button className="auth-card-submit" type="submit" disabled={authSubmitting}>
                <span>{authSubmitting ? "Please wait..." : authMode === "login" ? "Sign in" : "Create account"}</span>
                <span className="auth-submit-arrow" aria-hidden="true">→</span>
              </button>
            </form>
            <div className="auth-card-divider"><span>SECURE ACCOUNT ACCESS</span></div>
            <p className="auth-card-switch">{authMode === "login" ? t.noAccount : t.haveAccount} <button type="button" onClick={() => { setAuthError(""); setAuthMode(authMode === "login" ? "register" : "login"); }}>{authMode === "login" ? "Create an account" : "Sign in"}</button></p>
          </section>
        </div>
      )}
    </main>
  );
}
