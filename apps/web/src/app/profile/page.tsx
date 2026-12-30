"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  apiRequest,
  logoutSession,
  changePassword,
  getCurrentProfile,
  getProfileSummary,
  getSession,
  updateProfile,
  updateSessionUser,
  type Session,
  type Bid,
  type User,
  type UserProfileSummary,
} from "@/lib/api";
import { formatLkr } from "@/lib/currency";

type ProfileTab = "profile" | "settings";

type ProfileFormState = {
  firstName: string;
  lastName: string;
  phone: string;
  address: string;
  city: string;
  country: string;
  postalCode: string;
  bio: string;
};

function toFormState(user: User): ProfileFormState {
  return {
    firstName: user.firstName ?? "",
    lastName: user.lastName ?? "",
    phone: user.phone ?? "",
    address: user.address ?? "",
    city: user.city ?? "",
    country: user.country ?? "",
    postalCode: user.postalCode ?? "",
    bio: user.bio ?? "",
  };
}

function formatDate(iso?: string) {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function ProfilePage() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<ProfileTab>("profile");
  const [profile, setProfile] = useState<User | null>(null);
  const [summary, setSummary] = useState<UserProfileSummary | null>(null);
  const [recentBids, setRecentBids] = useState<Bid[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<ProfileFormState>({
    firstName: "",
    lastName: "",
    phone: "",
    address: "",
    city: "",
    country: "",
    postalCode: "",
    bio: "",
  });

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordNotice, setPasswordNotice] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("tab") === "settings") {
      setTab("settings");
    }
    const current = getSession();
    setSession(current);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!session) return;

    let cancelled = false;
    setLoading(true);
    setError("");

    Promise.all([
      getCurrentProfile(),
      getProfileSummary(),
      apiRequest<Bid[]>("/bids/my"),
    ])
      .then(([userData, summaryData, bids]) => {
        if (cancelled) return;
        setProfile(userData);
        setForm(toFormState(userData));
        setSummary(summaryData);
        setRecentBids(bids);
        updateSessionUser(userData);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load profile");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [session?.user.id]);

  function switchTab(nextTab: ProfileTab) {
    setTab(nextTab);
    setError("");
    setNotice("");
    const url = new URL(window.location.href);
    if (nextTab === "settings") {
      url.searchParams.set("tab", "settings");
    } else {
      url.searchParams.delete("tab");
    }
    window.history.replaceState({}, "", url.toString());
  }

  function startEditing() {
    if (profile) {
      setForm(toFormState(profile));
    }
    setError("");
    setNotice("");
    setIsEditing(true);
  }

  function cancelEditing() {
    if (profile) {
      setForm(toFormState(profile));
    }
    setError("");
    setIsEditing(false);
  }

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");

    const firstName = form.firstName.trim();
    const lastName = form.lastName.trim();
    if (!firstName || !lastName) {
      setError("First name and last name are required.");
      return;
    }

    setSaving(true);
    try {
      const updated = await updateProfile({
        firstName,
        lastName,
        phone: form.phone.trim() || null,
        address: form.address.trim() || null,
        city: form.city.trim() || null,
        country: form.country.trim() || null,
        postalCode: form.postalCode.trim() || null,
        bio: form.bio.trim() || null,
      });
      setProfile(updated);
      setForm(toFormState(updated));
      updateSessionUser(updated);
      setSession((prev) => (prev ? { ...prev, user: { ...prev.user, ...updated } } : prev));
      setIsEditing(false);
      setNotice("Profile details updated successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save profile changes");
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError("");
    setPasswordNotice("");

    if (!currentPassword) {
      setPasswordError("Please enter your current password.");
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters long.");
      return;
    }
    if (!/[A-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setPasswordError("New password must contain at least one uppercase letter and one number.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirmation do not match.");
      return;
    }

    setPasswordBusy(true);
    try {
      const res = await changePassword({
        currentPassword,
        newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordNotice(res.message || "Password updated successfully.");
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : "Failed to change password");
    } finally {
      setPasswordBusy(false);
    }
  }

  const displayUser = profile ?? session?.user ?? null;
  const initial = (
    displayUser?.firstName?.trim()?.[0] ||
    displayUser?.email?.[0] ||
    "U"
  ).toUpperCase();
  const fullName = displayUser
    ? `${displayUser.firstName ?? ""} ${displayUser.lastName ?? ""}`.trim() || displayUser.email
    : "";
  const memberLocation = [displayUser?.city, displayUser?.country].filter(Boolean).join(", ");
  const latestBids = [...recentBids]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 3);

  async function handleSignOut() {
    await logoutSession();
    setSession(null);
    window.location.assign("/");
  }

  return (
    <main className="min-h-screen bg-[#0c120f] text-[#f3f5f2]">
      <nav className="mx-auto flex max-w-[1240px] items-center justify-between gap-4 px-5 pt-5 sm:px-8" aria-label="Main navigation">
        <div className="flex items-center gap-8 rounded-full border border-white/10 bg-[#121b16] px-5 py-3">
          <Link className="text-lg font-black tracking-tight text-white" href="/">Bidly</Link>
          <div className="hidden items-center gap-6 text-xs font-semibold text-[#aeb9b1] sm:flex">
            <Link className="transition hover:text-white" href="/auctions">Auctions</Link>
            <Link className="transition hover:text-white" href="/dashboard">Workspace</Link>
          </div>
        </div>
        {session && (
          <div className="flex items-center gap-3 rounded-full border border-white/10 bg-[#121b16] px-3 py-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#3158c9] text-xs font-bold text-white" aria-hidden="true">
              {initial}
            </span>
            <span className="hidden text-xs font-semibold text-white sm:inline">{displayUser?.firstName}</span>
            <button type="button" onClick={() => void handleSignOut()} className="px-2 text-xs font-semibold text-[#c2cbc5] transition hover:text-white">
              Sign out
            </button>
            <Link href="/dashboard" className="rounded-full bg-white px-4 py-2 text-xs font-bold text-[#162019] transition hover:bg-[#e6ebe7]">
              Sell an item
            </Link>
          </div>
        )}
      </nav>

      <section className="mx-auto max-w-[1120px] px-5 pb-16 pt-8 sm:px-8 sm:pt-10">
        {!ready ? (
          <div className="rounded-2xl border border-white/10 bg-[#141e19] p-8 text-sm text-[#c2cbc5]">
            Loading account...
          </div>
        ) : !session ? (
          <div className="rounded-3xl border border-white/10 bg-[#141e19] p-8 text-center">
            <h2 className="text-xl font-bold text-white">Sign in to view your profile</h2>
            <p className="mt-2 text-sm text-[#aeb9b1]">
              You need an active Bidly session to manage your profile details and account settings.
            </p>
            <Link
              href="/dashboard"
              className="mt-6 inline-flex items-center rounded-full bg-white px-6 py-3 text-sm font-bold text-[#162019] transition hover:bg-[#e6ebe7]"
            >
              Go to sign in
            </Link>
          </div>
        ) : (
          <>
            <section className="rounded-3xl border border-white/10 bg-[#141e19] p-6 sm:p-8">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-[#3158c9] text-3xl font-bold text-white" aria-hidden="true">
                  {initial}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">{fullName}</h1>
                    {displayUser?.status === "ACTIVE" && (
                      <span className="rounded-full bg-[#253b30] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#95d5ae]">
                        <span className="mr-1.5">●</span>Active account
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-xs text-[#aeb9b1]">
                    {displayUser?.email}
                    <span className="mx-2">·</span>
                    Member since {formatDate(profile?.createdAt)}
                    {memberLocation && <><span className="mx-2">·</span>{memberLocation}</>}
                  </p>
                  {displayUser?.bio && <p className="mt-3 max-w-2xl text-sm text-[#c2cbc5]">{displayUser.bio}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    switchTab("profile");
                    startEditing();
                  }}
                  className="shrink-0 rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-white/10"
                >
                  Edit profile
                </button>
              </div>
            </section>

            <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Profile statistics">
              {[
                { label: "Listed items", value: summary?.listedCount ?? "—" },
                { label: "Live bids placed", value: summary?.bidsCount ?? "—" },
                { label: "Active bids", value: summary?.activeBidsCount ?? "—" },
                { label: "Seller rating", value: summary?.rating != null ? summary.rating.toFixed(1) : "New", accent: true },
              ].map((stat) => (
                <div key={stat.label} className="rounded-2xl border border-white/10 bg-[#141e19] p-4 sm:p-5">
                  <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-[#9ba79f]">{stat.label}</p>
                  <p className={`mt-2 text-3xl font-extrabold ${stat.accent ? "text-[#e7a12d]" : "text-white"}`}>{stat.value}</p>
                </div>
              ))}
            </section>

            <section className="mt-6 grid gap-5 lg:grid-cols-[1.35fr_1fr]">
              <div className="rounded-3xl border border-white/10 bg-[#141e19] p-5 sm:p-6">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h2 className="text-lg font-bold text-white">Recent bids</h2>
                  <Link href="/dashboard?tab=bids" className="text-xs font-semibold text-[#e7a12d] hover:text-[#ffc15b]">
                    Browse all →
                  </Link>
                </div>
                <div className="space-y-3">
                  {latestBids.length > 0 ? latestBids.map((bid) => (
                    <Link
                      key={bid.id}
                      href={`/auctions/${bid.itemId}`}
                      className="flex items-center gap-3 rounded-2xl border border-white/[0.06] bg-[#1a2921] p-3 transition hover:border-white/15"
                    >
                      {bid.item?.images?.[0] ? (
                        <img src={bid.item.images[0].thumbnailUrl ?? bid.item.images[0].imageUrl} alt="" className="h-12 w-14 rounded-lg bg-[#28362e] object-cover" />
                      ) : (
                        <span className="flex h-12 w-14 shrink-0 items-center justify-center rounded-lg bg-[#293831] text-[10px] text-[#aeb9b1]">Item</span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-bold text-white">{bid.item?.title ?? "Auction item"}</span>
                        <span className="mt-1 block text-[10px] text-[#9ba79f]">
                          Bid: {formatLkr(bid.amount)} · {bid.item?.status === "ACTIVE" ? "Live auction" : bid.item?.status ?? "Status unavailable"}
                        </span>
                      </span>
                      <span className="text-xs font-bold text-[#e7a12d]">View →</span>
                    </Link>
                  )) : (
                    <p className="rounded-2xl border border-white/[0.06] bg-[#1a2921] p-5 text-sm text-[#aeb9b1]">
                      No bids yet. Explore live auctions to place your first bid.
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-3xl border border-white/10 bg-[#141e19] p-5 sm:p-6">
                <h2 className="mb-4 text-lg font-bold text-white">Trust &amp; account</h2>
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between rounded-2xl border border-white/[0.06] bg-[#1a2921] p-4">
                    <div>
                      <p className="text-xs font-bold text-white">Account status</p>
                      <p className="mt-1 text-[10px] text-[#aeb9b1]">{displayUser?.status ?? "Unknown"}</p>
                    </div>
                    <span className="text-[10px] font-bold uppercase text-[#95d5ae]">{displayUser?.status === "ACTIVE" ? "Active" : "Review"}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-2xl border border-white/[0.06] bg-[#1a2921] p-4">
                    <div>
                      <p className="text-xs font-bold text-white">Payout &amp; escrow</p>
                      <p className="mt-1 text-[10px] text-[#aeb9b1]">Manage auction orders and payments</p>
                    </div>
                    <span className="text-[10px] font-bold uppercase text-[#c2cbc5]">Orders</span>
                  </div>
                </div>
                <Link href="/dashboard?tab=orders" className="mt-3 flex items-center justify-center rounded-full border border-white/15 bg-white/[0.03] px-4 py-2.5 text-xs font-semibold text-[#d5ddd7] transition hover:bg-white/[0.08]">
                  Manage payout &amp; security
                </Link>
              </div>
            </section>

            <div className="mt-8 space-y-5">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => switchTab("profile")}
                  className={`rounded-full px-5 py-2.5 text-sm font-bold transition ${
                    tab === "profile"
                      ? "bg-white text-[#162019]"
                      : "border border-white/15 bg-[#141e19] text-[#c2cbc5] hover:bg-white/10"
                  }`}
                >
                  Profile Details
                </button>
                <button
                  type="button"
                  onClick={() => switchTab("settings")}
                  className={`rounded-full px-5 py-2.5 text-sm font-bold transition ${
                    tab === "settings"
                      ? "bg-white text-[#162019]"
                      : "border border-white/15 bg-[#141e19] text-[#c2cbc5] hover:bg-white/10"
                  }`}
                >
                  Account Settings
                </button>
              </div>

              {tab === "profile" ? (
                <section className="rounded-2xl border border-[#dce1d7] bg-white p-6 shadow-sm sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e8ece4] pb-5">
                    <div>
                      <h2 className="text-xl font-bold text-[#172620]">Personal &amp; Contact Details</h2>
                      <p className="mt-1 text-sm text-[#5e6b65]">
                        Keep your name, phone number, and address up to date for bidding and delivery.
                      </p>
                    </div>
                    {!isEditing && !loading && (
                      <button
                        type="button"
                        onClick={startEditing}
                        className="rounded-full bg-[#18352b] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#285242]"
                      >
                        Edit profile
                      </button>
                    )}
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                    >
                      {error}
                    </div>
                  )}

                  {notice && (
                    <div
                      role="status"
                      className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
                    >
                      {notice}
                    </div>
                  )}

                  {loading ? (
                    <p className="mt-6 text-sm text-[#5e6b65]">Loading your profile details...</p>
                  ) : isEditing ? (
                    <form onSubmit={handleSaveProfile} className="mt-6 space-y-5">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-[#4a5a52]">
                          First name *
                          <input
                            type="text"
                            required
                            maxLength={100}
                            value={form.firstName}
                            onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
                            className="rounded-lg border border-[#cfd8ce] px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-[#172620] outline-none focus:border-[#18352b] focus:ring-2 focus:ring-[#18352b]/15"
                          />
                        </label>
                        <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-[#4a5a52]">
                          Last name *
                          <input
                            type="text"
                            required
                            maxLength={100}
                            value={form.lastName}
                            onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
                            className="rounded-lg border border-[#cfd8ce] px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-[#172620] outline-none focus:border-[#18352b] focus:ring-2 focus:ring-[#18352b]/15"
                          />
                        </label>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-[#4a5a52]">
                          Email address (read-only)
                          <input
                            type="email"
                            value={profile?.email ?? ""}
                            disabled
                            className="cursor-not-allowed rounded-lg border border-[#e3e8e2] bg-[#f4f6f2] px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-[#6a766f]"
                          />
                        </label>
                        <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-[#4a5a52]">
                          Phone number
                          <input
                            type="tel"
                            maxLength={30}
                            placeholder="+94 77 123 4567"
                            value={form.phone}
                            onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                            className="rounded-lg border border-[#cfd8ce] px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-[#172620] outline-none focus:border-[#18352b] focus:ring-2 focus:ring-[#18352b]/15"
                          />
                        </label>
                      </div>

                      <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-[#4a5a52]">
                        Street address
                        <input
                          type="text"
                          maxLength={255}
                          placeholder="123 Galle Road"
                          value={form.address}
                          onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                          className="rounded-lg border border-[#cfd8ce] px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-[#172620] outline-none focus:border-[#18352b] focus:ring-2 focus:ring-[#18352b]/15"
                        />
                      </label>

                      <div className="grid gap-4 sm:grid-cols-3">
                        <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-[#4a5a52]">
                          City
                          <input
                            type="text"
                            maxLength={100}
                            placeholder="Colombo"
                            value={form.city}
                            onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                            className="rounded-lg border border-[#cfd8ce] px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-[#172620] outline-none focus:border-[#18352b] focus:ring-2 focus:ring-[#18352b]/15"
                          />
                        </label>
                        <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-[#4a5a52]">
                          Country
                          <input
                            type="text"
                            maxLength={100}
                            placeholder="Sri Lanka"
                            value={form.country}
                            onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))}
                            className="rounded-lg border border-[#cfd8ce] px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-[#172620] outline-none focus:border-[#18352b] focus:ring-2 focus:ring-[#18352b]/15"
                          />
                        </label>
                        <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-[#4a5a52]">
                          Postal code
                          <input
                            type="text"
                            maxLength={20}
                            placeholder="00300"
                            value={form.postalCode}
                            onChange={(e) => setForm((f) => ({ ...f, postalCode: e.target.value }))}
                            className="rounded-lg border border-[#cfd8ce] px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-[#172620] outline-none focus:border-[#18352b] focus:ring-2 focus:ring-[#18352b]/15"
                          />
                        </label>
                      </div>

                      <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-[#4a5a52]">
                        Bio
                        <textarea
                          rows={3}
                          maxLength={500}
                          placeholder="Tell buyers and sellers a bit about yourself..."
                          value={form.bio}
                          onChange={(e) => setForm((f) => ({ ...f, bio: e.target.value }))}
                          className="resize-y rounded-lg border border-[#cfd8ce] px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-[#172620] outline-none focus:border-[#18352b] focus:ring-2 focus:ring-[#18352b]/15"
                        />
                        <span className="text-right text-[11px] font-normal normal-case text-[#7a8780]">
                          {form.bio.length}/500
                        </span>
                      </label>

                      <div className="flex flex-wrap items-center gap-3 border-t border-[#e8ece4] pt-5">
                        <button
                          type="submit"
                          disabled={saving}
                          className="rounded-full bg-[#18352b] px-6 py-2.5 text-sm font-bold text-white transition hover:bg-[#285242] disabled:cursor-wait disabled:opacity-60"
                        >
                          {saving ? "Saving..." : "Save changes"}
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={cancelEditing}
                          className="rounded-full border border-[#cfd8ce] bg-white px-5 py-2.5 text-sm font-bold text-[#42534a] transition hover:bg-[#f2f5f0]"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <dl className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2">
                      <div>
                        <dt className="text-xs font-bold uppercase tracking-wide text-[#75827b]">
                          First name
                        </dt>
                        <dd className="mt-1 text-sm font-semibold text-[#172620]">
                          {profile?.firstName || "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-bold uppercase tracking-wide text-[#75827b]">
                          Last name
                        </dt>
                        <dd className="mt-1 text-sm font-semibold text-[#172620]">
                          {profile?.lastName || "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-bold uppercase tracking-wide text-[#75827b]">
                          Email address
                        </dt>
                        <dd className="mt-1 text-sm font-semibold text-[#172620]">
                          {profile?.email || "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-bold uppercase tracking-wide text-[#75827b]">
                          Phone number
                        </dt>
                        <dd className="mt-1 text-sm font-semibold text-[#172620]">
                          {profile?.phone || <span className="font-normal text-[#8e9992]">Not added</span>}
                        </dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-xs font-bold uppercase tracking-wide text-[#75827b]">
                          Street address
                        </dt>
                        <dd className="mt-1 text-sm font-semibold text-[#172620]">
                          {profile?.address || <span className="font-normal text-[#8e9992]">Not added</span>}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-bold uppercase tracking-wide text-[#75827b]">
                          City
                        </dt>
                        <dd className="mt-1 text-sm font-semibold text-[#172620]">
                          {profile?.city || <span className="font-normal text-[#8e9992]">Not added</span>}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-bold uppercase tracking-wide text-[#75827b]">
                          Country
                        </dt>
                        <dd className="mt-1 text-sm font-semibold text-[#172620]">
                          {profile?.country || <span className="font-normal text-[#8e9992]">Not added</span>}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-bold uppercase tracking-wide text-[#75827b]">
                          Postal code
                        </dt>
                        <dd className="mt-1 text-sm font-semibold text-[#172620]">
                          {profile?.postalCode || <span className="font-normal text-[#8e9992]">Not added</span>}
                        </dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-xs font-bold uppercase tracking-wide text-[#75827b]">
                          Bio
                        </dt>
                        <dd className="mt-1 whitespace-pre-line text-sm text-[#32433b]">
                          {profile?.bio || <span className="text-[#8e9992]">No bio added yet.</span>}
                        </dd>
                      </div>
                    </dl>
                  )}
                </section>
              ) : (
                <div className="space-y-5">
                  <section className="rounded-2xl border border-[#dce1d7] bg-white p-6 shadow-sm sm:p-8">
                    <h2 className="text-xl font-bold text-[#172620]">Account Information</h2>
                    <p className="mt-1 text-sm text-[#5e6b65]">
                      Read-only details associated with your Bidly account.
                    </p>
                    <dl className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2">
                      <div>
                        <dt className="text-xs font-bold uppercase tracking-wide text-[#75827b]">
                          Email address
                        </dt>
                        <dd className="mt-1 text-sm font-semibold text-[#172620]">
                          {displayUser?.email || "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-bold uppercase tracking-wide text-[#75827b]">
                          Account status
                        </dt>
                        <dd className="mt-1 text-sm font-semibold text-[#172620]">
                          {displayUser?.status || "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-bold uppercase tracking-wide text-[#75827b]">
                          Role
                        </dt>
                        <dd className="mt-1 text-sm font-semibold text-[#172620]">
                          {displayUser?.role || "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-bold uppercase tracking-wide text-[#75827b]">
                          Member since
                        </dt>
                        <dd className="mt-1 text-sm font-semibold text-[#172620]">
                          {formatDate(profile?.createdAt)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-bold uppercase tracking-wide text-[#75827b]">
                          Last updated
                        </dt>
                        <dd className="mt-1 text-sm font-semibold text-[#172620]">
                          {formatDate(profile?.updatedAt)}
                        </dd>
                      </div>
                    </dl>
                  </section>

                  <section className="rounded-2xl border border-[#dce1d7] bg-white p-6 shadow-sm sm:p-8">
                    <h2 className="text-xl font-bold text-[#172620]">Change Password</h2>
                    <p className="mt-1 text-sm text-[#5e6b65]">
                      Choose a strong password with at least 8 characters, one uppercase letter, and one number.
                    </p>

                    {passwordError && (
                      <div
                        role="alert"
                        className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                      >
                        {passwordError}
                      </div>
                    )}

                    {passwordNotice && (
                      <div
                        role="status"
                        className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
                      >
                        {passwordNotice}
                      </div>
                    )}

                    <form onSubmit={handleChangePassword} className="mt-6 max-w-md space-y-4">
                      <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-[#4a5a52]">
                        Current password
                        <input
                          type="password"
                          required
                          autoComplete="current-password"
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          className="rounded-lg border border-[#cfd8ce] px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-[#172620] outline-none focus:border-[#18352b] focus:ring-2 focus:ring-[#18352b]/15"
                        />
                      </label>
                      <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-[#4a5a52]">
                        New password
                        <input
                          type="password"
                          required
                          minLength={8}
                          autoComplete="new-password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="rounded-lg border border-[#cfd8ce] px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-[#172620] outline-none focus:border-[#18352b] focus:ring-2 focus:ring-[#18352b]/15"
                        />
                      </label>
                      <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-[#4a5a52]">
                        Confirm new password
                        <input
                          type="password"
                          required
                          minLength={8}
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="rounded-lg border border-[#cfd8ce] px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-[#172620] outline-none focus:border-[#18352b] focus:ring-2 focus:ring-[#18352b]/15"
                        />
                      </label>
                      <button
                        type="submit"
                        disabled={passwordBusy}
                        className="mt-2 rounded-full bg-[#18352b] px-6 py-2.5 text-sm font-bold text-white transition hover:bg-[#285242] disabled:cursor-wait disabled:opacity-60"
                      >
                        {passwordBusy ? "Updating..." : "Update password"}
                      </button>
                    </form>
                  </section>
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </main>
  );
}
