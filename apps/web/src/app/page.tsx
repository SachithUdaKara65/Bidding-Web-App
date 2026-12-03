"use client";

import { useEffect, useState, type FormEvent } from "react";
import { apiRequest, clearSession, getSession, saveSession, type Session, type User, type UserRole } from "@/lib/api";

type Language = "en" | "si";
type AuthMode = "login" | "register";
type WorkflowStats = {
  totalTenders: number;
  totalBids: number;
  evaluatedOffers: number;
  awardedContracts: number;
};

const heroImages = ["/hero-tender.png", "/hero-secure-bidding.png"];

const copy = {
  en: {
    auctions: "Auctions", sell: "Sell an item", signIn: "Sign in", browse: "Explore live bids", kicker: "BID ON MORE THAN JUST VEHICLES",
    title: "Bid on what matters to you.",
    workflowLabel: "Tender workflow",
    workflowSteps: [
      { number: "01", label: "Publish tenders" },
      { number: "02", label: "Submit bids" },
      { number: "03", label: "Evaluate offers" },
      { number: "04", label: "Award contracts" },
    ],
    capabilities: ["TENDER PUBLISHING", "SECURE BID SUBMISSION", "DOCUMENT MANAGEMENT", "BID EVALUATION", "AWARD DECISIONS", "AI ASSISTANCE"],
    intro: "Find vehicles, electronics, household essentials, lifestyle items, and land in one trusted marketplace. Discover it, bid on it, own it.",
    current: "Current bid", bids: "bids", ends: "Ends in", activity: "Recent activity", sold: "SOLD",
    closes: "Live auction", featured: "Featured auctions", view: "View all auctions", bidNow: "Bid now",
    language: "සිංහල", getStarted: "Get started", footerDescription: "A trusted marketplace for discovering, bidding, and owning what matters to you.", marketplace: "Marketplace",
    company: "Company", support: "Support", categories: "Categories", about: "About us", contact: "Contact us", help: "Help center",
    vehicles: "Vehicles", electronics: "Electronics", household: "Household", lifestyle: "Lifestyle", land: "Land", rights: "All rights reserved.",
    dashboard: "Go to dashboard", signOut: "Sign out",
    login: "Log in", register: "Register", welcomeBack: "Welcome back", createAccount: "Create your account", name: "Full name", email: "Email address", password: "Password", continueLogin: "Log in", continueRegister: "Create account", noAccount: "New to TenderLK?", haveAccount: "Already have an account?", close: "Close",
  },
  si: {
    auctions: "වෙන්දේසි", sell: "භාණ්ඩයක් විකිණීම", signIn: "ඇතුළු වන්න", browse: "සජීවී ලංසු සොයන්න", kicker: "වාහනවලට පමණක් සීමා නොවූ ලංසු",
    title: "ඔබට වැදගත් දේ සඳහා ලංසු තබන්න.",
    workflowLabel: "ටෙන්ඩර් ක්‍රියාවලිය",
    workflowSteps: [
      { number: "01", label: "ටෙන්ඩර් ප්‍රකාශ කරන්න" },
      { number: "02", label: "ලංසු ඉදිරිපත් කරන්න" },
      { number: "03", label: "යෝජනා ඇගයීම" },
      { number: "04", label: "කොන්ත්‍රාත් ප්‍රදානය" },
    ],
    capabilities: ["ටෙන්ඩර් ප්‍රකාශනය", "ආරක්ෂිත ලංසු", "ලේඛන කළමනාකරණය", "ලංසු ඇගයීම", "කොන්ත්‍රාත් ප්‍රදාන", "AI සහාය"],
    intro: "වාහන, ඉලෙක්ට්‍රොනික භාණ්ඩ, ගෘහ උපකරණ, ජීවන රටා භාණ්ඩ සහ ඉඩම් එකම විශ්වාසදායක වෙළඳපොළකින් සොයාගන්න. සොයන්න, ලංසු තබන්න, හිමිකරගන්න.",
    current: "වත්මන් ලංසුව", bids: "ලංසු", ends: "අවසන් වීමට", activity: "මෑත ක්‍රියාකාරකම්", sold: "විකුණන ලදී",
    closes: "සජීවී වෙන්දේසිය", featured: "විශේෂ වෙන්දේසි", view: "සියලුම වෙන්දේසි බලන්න", bidNow: "දැන් ලංසු තබන්න",
    language: "English", getStarted: "ආරම්භ කරන්න", footerDescription: "ඔබට වැදගත් දේ සොයාගැනීමට, ලංසු තැබීමට සහ හිමිකරගැනීමට විශ්වාසදායක වෙළඳපොළක්.", marketplace: "වෙළඳපොළ",
    company: "සමාගම", support: "සහාය", categories: "කාණ්ඩ", about: "අප ගැන", contact: "අප හා සම්බන්ධ වන්න", help: "උදවු මධ්‍යස්ථානය",
    vehicles: "වාහන", electronics: "ඉලෙක්ට්‍රොනික", household: "ගෘහ භාණ්ඩ", lifestyle: "ජීවන රටාව", land: "ඉඩම්", rights: "සියලුම හිමිකම් ඇවිරිණි.",
    dashboard: "පුවරුවට යන්න", signOut: "පිටවන්න",
    login: "ඇතුළු වන්න", register: "ලියාපදිංචි වන්න", welcomeBack: "නැවත සාදරයෙන් පිළිගනිමු", createAccount: "ඔබේ ගිණුම සාදන්න", name: "සම්පූර්ණ නම", email: "විද්‍යුත් තැපෑල", password: "මුරපදය", continueLogin: "ඇතුළු වන්න", continueRegister: "ගිණුම සාදන්න", noAccount: "TenderLK වෙත අලුත්ද?", haveAccount: "දැනටමත් ගිණුමක් තිබේද?", close: "වසන්න",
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
  const [session, setSession] = useState<Session | null>(null);
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const [authError, setAuthError] = useState("");
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [activeHeroImage, setActiveHeroImage] = useState(0);
  const [workflowTargets, setWorkflowTargets] = useState<number[] | null>(null);
  const [workflowCounts, setWorkflowCounts] = useState<number[]>([0, 0, 0, 0]);
  const [workflowError, setWorkflowError] = useState("");
  const t = copy[language];

  useEffect(() => {
    const saved = window.localStorage.getItem("bidly-language");
    if (saved === "en" || saved === "si") setLanguage(saved);

    const existing = getSession();
    if (existing) {
      setSession(existing);
      apiRequest<User>("/auth/me")
        .then((user) => {
          const latest = getSession();
          if (!latest) {
            setSession(null);
            return;
          }
          const updated = { ...latest, user };
          saveSession(updated);
          setSession(updated);
        })
        .catch(() => {
          if (!getSession()) setSession(null);
        });
    }

    apiRequest<WorkflowStats>("/stats/workflow")
      .then((stats) => {
        setWorkflowError("");
        setWorkflowTargets([
          stats.totalTenders,
          stats.totalBids,
          stats.evaluatedOffers,
          stats.awardedContracts,
        ]);
      })
      .catch((error: unknown) => {
        setWorkflowError(
          error instanceof Error
            ? `Live workflow totals are temporarily unavailable. ${error.message}`
            : "Live workflow totals are temporarily unavailable.",
        );
      });

    const intervalId = window.setInterval(() => {
      setActiveHeroImage((current) => (current + 1) % heroImages.length);
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (!workflowTargets) return;

    const section = document.querySelector(".platform-highlights");
    if (!section) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      setWorkflowCounts(workflowTargets);
      return;
    }

    let intervalId: number | undefined;
    const animateCounts = () => {
      const maxTarget = Math.max(...workflowTargets, 0);
      if (maxTarget === 0) {
        setWorkflowCounts([0, 0, 0, 0]);
        return;
      }
      const step = Math.max(1, Math.ceil(maxTarget / 12));
      let current = 0;
      intervalId = window.setInterval(() => {
        current = Math.min(maxTarget, current + step);
        setWorkflowCounts(workflowTargets.map((target) => Math.min(current, target)));
        if (current >= maxTarget && intervalId !== undefined) {
          window.clearInterval(intervalId);
        }
      }, 80);
    };

    const rect = section.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) {
      animateCounts();
      return () => {
        if (intervalId !== undefined) window.clearInterval(intervalId);
      };
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      animateCounts();
    }, { threshold: 0.35 });

    observer.observe(section);
    return () => {
      observer.disconnect();
      if (intervalId !== undefined) window.clearInterval(intervalId);
    };
  }, [workflowTargets]);

  const switchLanguage = () => {
    const next = language === "en" ? "si" : "en";
    setLanguage(next);
    window.localStorage.setItem("bidly-language", next);
  };

  async function handleSignOut() {
    await apiRequest<{ message: string }>("/auth/logout", { method: "POST" }).catch(() => undefined);
    clearSession();
    setSession(null);
  }

  function openAuthenticatedOr(mode: AuthMode) {
    if (session) {
      window.location.assign("/dashboard");
      return;
    }
    setAuthError("");
    setAuthMode(mode);
  }

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError("");
    setAuthSubmitting(true);
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());

    try {
      const session = await apiRequest<Session>(`/auth/${authMode === "register" ? "register" : "login"}`, {
        method: "POST",
        body: JSON.stringify(
          authMode === "register"
            ? {
                ...payload,
                role: payload.role as UserRole,
              }
            : { email: payload.email, password: payload.password },
        ),
      });
      saveSession(session);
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
              <a className="auction-utility-brand" href="/">TenderLK</a>
              <a href="/tenders">{t.auctions}</a>
              <a href="/dashboard">Workspace</a>
            </div>
            <div className="auction-utility-actions">
              {session ? (
                <>
                  <a href="/dashboard">{t.dashboard}</a>
                  <button type="button" onClick={() => void handleSignOut()}>{t.signOut}</button>
                </>
              ) : (
                <button type="button" onClick={() => { setAuthError(""); setAuthMode("login"); }}>{t.signIn}</button>
              )}
              <button className="auction-language" type="button" onClick={switchLanguage}>EN / සිං</button>
            </div>
          </div>
        </nav>
        <nav className="auction-nav container" aria-label="Main navigation">
          <a className="auction-logo" href="/">TenderLK</a>
          <div className="auction-nav-links">
            <a href="/tenders">{t.auctions}</a>
            <button type="button" onClick={() => openAuthenticatedOr("register")}>{t.sell}</button>
            <button className="auction-nav-cta" type="button" onClick={() => openAuthenticatedOr("register")}>
              {session ? t.dashboard : t.getStarted} <ArrowIcon />
            </button>
          </div>
        </nav>
        <div className="auction-copy container">
          <div className="auction-headline">
            <p className="auction-kicker">{t.kicker}</p>
            <h1>{t.title}</h1>
            <button className="auction-hero-cta" type="button" onClick={() => openAuthenticatedOr("register")}>
              {session ? t.dashboard : t.getStarted}
              <ArrowIcon />
            </button>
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
          {t.workflowSteps.map((step, index) => (
            <article className="platform-highlight-item" key={step.number}>
              <p className="platform-highlight-number">
                {workflowTargets
                  ? String(workflowCounts[index]).padStart(2, "0")
                  : "—"}
              </p>
              <h2>{step.label}</h2>
            </article>
          ))}
        </div>
        {workflowError && (
          <p className="auth-error" role="status" style={{ textAlign: "center", marginTop: "1rem" }}>
            {workflowError}
          </p>
        )}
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
      <footer className="auction-footer">
        <div className="container footer-main">
          <div className="footer-brand">
            <a className="auction-logo" href="/">TenderLK</a>
            <p>{t.footerDescription}</p>
          </div>
          <div className="footer-column"><h3>{t.marketplace}</h3><a href="#vehicles">{t.vehicles}</a><a href="#electronics">{t.electronics}</a><a href="#household">{t.household}</a><a href="#lifestyle">{t.lifestyle}</a><a href="#land">{t.land}</a></div>
          <div className="footer-column"><h3>{t.company}</h3><a href="#about">{t.about}</a><a href="#contact">{t.contact}</a><button type="button" onClick={() => openAuthenticatedOr("register")}>{t.sell}</button></div>
          <div className="footer-column"><h3>{t.support}</h3><a href="#help">{t.help}</a><a href="#contact">{t.contact}</a>{session ? <button type="button" onClick={() => void handleSignOut()}>{t.signOut}</button> : <button type="button" onClick={() => { setAuthError(""); setAuthMode("login"); }}>{t.signIn}</button>}</div>
        </div>
        <div className="container footer-bottom"><span>© 2026 TenderLK. {t.rights}</span><span>English · සිංහල</span></div>
      </footer>
      {authMode && (
        <div className="auth-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setAuthMode(null); }}>
          <section className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
            <button className="auth-close" type="button" onClick={() => { setAuthError(""); setAuthMode(null); }} aria-label={t.close}>×</button>
            <div className="auth-tabs"><button className={authMode === "login" ? "active" : ""} type="button" onClick={() => { setAuthError(""); setAuthMode("login"); }}>{t.login}</button><button className={authMode === "register" ? "active" : ""} type="button" onClick={() => { setAuthError(""); setAuthMode("register"); }}>{t.register}</button></div>
            <p className="auction-kicker">{authMode === "login" ? t.login : t.register}</p>
            <h2 id="auth-title">{authMode === "login" ? t.welcomeBack : t.createAccount}</h2>
            <form onSubmit={submitAuth}>
              {authMode === "register" && (
                <>
                  <label>First name<input type="text" name="firstName" autoComplete="given-name" required /></label>
                  <label>Last name<input type="text" name="lastName" autoComplete="family-name" required /></label>
                  <label>Account type
                    <select name="role" defaultValue="BUYER" required>
                      <option value="BUYER">Buyer</option>
                      <option value="BIDDER">Vendor</option>
                    </select>
                  </label>
                </>
              )}
              <label>{t.email}<input type="email" name="email" autoComplete="email" required /></label>
              <label>{t.password}<input type="password" name="password" autoComplete={authMode === "login" ? "current-password" : "new-password"} minLength={authMode === "register" ? 8 : undefined} required /></label>
              {authError && <p className="auth-error" role="alert">{authError}</p>}
              <button className="auth-submit" type="submit" disabled={authSubmitting}>{authSubmitting ? "Please wait..." : authMode === "login" ? t.continueLogin : t.continueRegister}</button>
            </form>
            <p className="auth-switch">{authMode === "login" ? t.noAccount : t.haveAccount} <button type="button" onClick={() => { setAuthError(""); setAuthMode(authMode === "login" ? "register" : "login"); }}>{authMode === "login" ? t.register : t.login}</button></p>
          </section>
        </div>
      )}
    </main>
  );
}
