"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { BidlyFooter, BidlyHeader } from "@/components/bidly-chrome";
import {
  changePassword,
  getCurrentProfile,
  getProfileSummary,
  getSession,
  updateProfile,
  updateSessionUser,
  type Session,
  type User,
  type UserProfileSummary,
} from "@/lib/api";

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

    Promise.all([getCurrentProfile(), getProfileSummary()])
      .then(([userData, summaryData]) => {
        if (cancelled) return;
        setProfile(userData);
        setForm(toFormState(userData));
        setSummary(summaryData);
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

  return (
    <main className="auction-page min-h-screen">
      <BidlyHeader
        kicker="ACCOUNT"
        title={tab === "settings" ? "Account Settings" : "My Profile"}
        subtitle="Manage your personal information, contact details, and account security."
        ctaLabel="Workspace"
        ctaHref="/dashboard"
      />

      <section className="container py-10">
        {!ready ? (
          <div className="rounded-2xl border border-[#dce1d7] bg-white p-8 text-sm text-[#52605a]">
            Loading account...
          </div>
        ) : !session ? (
          <div className="rounded-2xl border border-[#dce1d7] bg-white p-8 text-center">
            <h2 className="text-xl font-bold text-[#172620]">Sign in to view your profile</h2>
            <p className="mt-2 text-sm text-[#5e6b65]">
              You need an active Bidly session to manage your profile details and account settings.
            </p>
            <Link
              href="/dashboard"
              className="mt-6 inline-flex items-center rounded-full bg-[#18352b] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#285242]"
            >
              Go to sign in
            </Link>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
            {/* Left Summary Card */}
            <aside className="rounded-2xl border border-[#24362e] bg-[#141e19] p-6 text-[#f3f1ec] shadow-lg self-start">
              <div className="flex items-center gap-4">
                <div
                  className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#4e73df] text-2xl font-extrabold text-white"
                  aria-hidden="true"
                >
                  {initial}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate text-lg font-bold text-white">{fullName}</h2>
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                        displayUser?.status === "ACTIVE" ? "bg-[#22c55e]" : "bg-slate-500"
                      }`}
                      title={`Status: ${displayUser?.status ?? "ACTIVE"}`}
                    />
                  </div>
                  <p className="truncate text-xs text-[#9aa7a0]">{displayUser?.email}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#b7d94c]">
                      {displayUser?.role}
                    </span>
                    <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#d6dfd9]">
                      {displayUser?.status}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-2.5 rounded-xl border border-white/10 bg-[#0b110e] p-3">
                <div className="rounded-lg bg-white/[0.03] p-2.5 text-center">
                  <strong className="block text-lg font-extrabold text-white">
                    {summary?.listedCount ?? "—"}
                  </strong>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#9aa7a0]">
                    Listed
                  </span>
                </div>
                <div className="rounded-lg bg-white/[0.03] p-2.5 text-center">
                  <strong className="block text-lg font-extrabold text-[#f59e0b]">
                    {summary?.bidsCount ?? "—"}
                  </strong>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#9aa7a0]">
                    Bids
                  </span>
                </div>
                <div className="rounded-lg bg-white/[0.03] p-2.5 text-center">
                  <strong className="block text-lg font-extrabold text-white">
                    {summary?.wonCount ?? "—"}
                  </strong>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#9aa7a0]">
                    Won
                  </span>
                </div>
                <div className="rounded-lg bg-white/[0.03] p-2.5 text-center">
                  <strong className="block text-lg font-extrabold text-white">
                    {summary?.soldCount ?? "—"}
                  </strong>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#9aa7a0]">
                    Sold
                  </span>
                </div>
              </div>

              <div className="mt-5 space-y-2 border-t border-white/10 pt-4 text-xs text-[#b7c4bc]">
                <div className="flex items-center justify-between">
                  <span className="text-[#8e9c94]">Member since</span>
                  <span className="font-semibold text-white">
                    {formatDate(profile?.createdAt)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#8e9c94]">Rating</span>
                  <span className="font-semibold text-white">
                    {summary?.rating != null ? `${summary.rating.toFixed(1)} ★` : "New"}
                  </span>
                </div>
              </div>

              <div className="mt-5 grid gap-2 border-t border-white/10 pt-4 text-xs font-semibold">
                <Link
                  href="/dashboard"
                  className="rounded-lg bg-white/5 px-3 py-2 text-[#e6ece8] transition hover:bg-white/10"
                >
                  Open Workspace →
                </Link>
                <Link
                  href="/dashboard?tab=bids"
                  className="rounded-lg bg-white/5 px-3 py-2 text-[#e6ece8] transition hover:bg-white/10"
                >
                  My bids →
                </Link>
                <Link
                  href="/dashboard?tab=orders"
                  className="rounded-lg bg-white/5 px-3 py-2 text-[#e6ece8] transition hover:bg-white/10"
                >
                  Payout &amp; escrow →
                </Link>
              </div>
            </aside>

            {/* Right Main Panel */}
            <div className="space-y-5">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => switchTab("profile")}
                  className={`rounded-full px-5 py-2.5 text-sm font-bold transition ${
                    tab === "profile"
                      ? "bg-[#18352b] text-white"
                      : "border border-[#d5ddd3] bg-white text-[#42534a] hover:bg-[#edf1eb]"
                  }`}
                >
                  Profile Details
                </button>
                <button
                  type="button"
                  onClick={() => switchTab("settings")}
                  className={`rounded-full px-5 py-2.5 text-sm font-bold transition ${
                    tab === "settings"
                      ? "bg-[#18352b] text-white"
                      : "border border-[#d5ddd3] bg-white text-[#42534a] hover:bg-[#edf1eb]"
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
          </div>
        )}
      </section>

      <BidlyFooter />
    </main>
  );
}
