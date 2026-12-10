"use client";

import StatusToast from "@/components/StatusToast";
import PreferenceSwitch from "@/components/PreferenceSwitch";

import { useState, useEffect } from "react";
import VendorTaskTemplates from "@/components/VendorTaskTemplates";
import { User, Bell, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { SkeletonBlock } from "@/components/Skeleton";
import VendorDashboardModulesSection from "@/components/VendorDashboardModulesSection";
import CoupleDeleteSection from "@/components/CoupleDeleteSection";
import { useLang } from "@/components/LangProvider";

import ProfilePhotoInput from "@/components/ProfilePhotoInput";
import { useIsNativeApp } from "@/lib/useIsNativeApp";

type UserInfo = { avatar?: string | null; id: string; name: string; email: string; role: string; vendorType?: string | null };

const NOTIF_DEFAULTS = {
  emailNewMessage: true,
  emailNewTask: true,
  emailWeddingUpdate: false,
  emailWeeklyDigest: true,
};

export default function SettingsClient() {
  const isNativeApp = useIsNativeApp();
  const { t, lang } = useLang();
  const ts = t.settings;
  const ROLE_LABELS: Record<string, string> = ts.roleLabels;
  const VENDOR_TYPE_LABELS: Record<string, string> = ts.vendorTypeLabels;
  const router = useRouter();
  const [user, setUser] = useState<UserInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [nameDraft, setNameDraft] = useState("");
  const [emailDraft, setEmailDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");
  const [savingPreferences, setSavingPreferences] = useState(false);
  const [notifs, setNotifs] = useState(NOTIF_DEFAULTS);

  useEffect(() => {
    const google = new URLSearchParams(window.location.search).get("google");
    if (google === "linked") setToast("Google-account gekoppeld.");
    if (google === "failed") setToast("Google-account kon niet worden gekoppeld.");
    fetch("/api/me").then(r => r.json()).then(d => {
      setUser(d.user);
      setNameDraft(d.user?.name ?? "");
      setEmailDraft(d.user?.email ?? "");
      if (d.user) {
        setNotifs({
          emailNewMessage: d.user.emailNewMessage ?? true,
          emailNewTask: d.user.emailNewTask ?? true,
          emailWeddingUpdate: d.user.emailWeddingUpdate ?? false,
          emailWeeklyDigest: d.user.emailWeeklyDigest ?? true,
        });
      }
      setLoading(false);
    });
  }, []);

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const body: Record<string, string> = { name: nameDraft };
    if (user?.role === "admin" && emailDraft && emailDraft !== user.email) {
      body.email = emailDraft;
    }
    const res = await fetch("/api/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setSaving(false);
    if (res.ok) {
      const d = await res.json();
      setUser(d.user);
      setEmailDraft(d.user?.email ?? "");
      setToast(ts.profileSaved);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  if (loading) return (
    <div className="ddp-workspace p-4 sm:p-8 max-w-xl mx-auto space-y-4">
      <SkeletonBlock style={{ height: "1.75rem", width: "60%", marginBottom: "var(--space-6)" }} />
      <SkeletonBlock style={{ height: "220px", borderRadius: "16px" }} />
      <SkeletonBlock style={{ height: "180px", borderRadius: "16px" }} />
      <SkeletonBlock style={{ height: "80px", borderRadius: "16px" }} />
    </div>
  );

  return (
    <div className="ddp-workspace p-4 sm:p-8 max-w-xl mx-auto">
      {toast && <StatusToast msg={toast} onDone={() => setToast("")} />}

      <h1 className="ddp-display mb-6" style={{ letterSpacing: "-0.01em", color: "var(--foreground)" }}>{ts.title}</h1>

      <div className="grid items-start gap-x-6 xl:grid-cols-2">
      {/* Account */}
      <div className="ddp-card mb-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: "var(--primary)" }}>
            <User className="w-4 h-4 text-white" />
          </div>
          <h2 className="font-semibold">{ts.myAccount}</h2>
        </div>
        <form onSubmit={saveName} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">{ts.nameLabel}</label>
            <input value={nameDraft} onChange={e => setNameDraft(e.target.value)} required
              className="w-full border rounded-lg px-3 py-2 text-sm" style={{ borderColor: "var(--border)" }} />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">{ts.emailLabel}</label>
            {user?.role === "admin" ? (
              <input
                type="email"
                value={emailDraft}
                onChange={e => setEmailDraft(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm"
                style={{ borderColor: "var(--border)" }}
              />
            ) : (
              <div className="w-full border rounded-lg px-3 py-2 text-sm" style={{ borderColor: "var(--border)", background: "var(--accent)", color: "var(--muted)" }}>
                {user?.email}
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">{ts.roleLabel}</label>
            <div className="w-full border rounded-lg px-3 py-2 text-sm" style={{ borderColor: "var(--border)", background: "var(--accent)", color: "var(--muted)" }}>
              {user?.role === "vendor" && user.vendorType
                ? (VENDOR_TYPE_LABELS[user.vendorType] ?? user.vendorType)
                : (ROLE_LABELS[user?.role ?? ""] ?? user?.role)}
            </div>
          </div>
          <button type="submit" disabled={saving} className="ddp-btn-primary">
            {saving ? ts.saving : ts.saveName}
          </button>
        </form>
        {user && user.role !== "admin" && !isNativeApp && (
          <form className="mt-4 space-y-2" method="post" action="/api/auth/google?link=1">
            <label className="block text-sm">
              Wachtwoord om Google te koppelen
              <input name="password" type="password" required autoComplete="current-password" className="ddp-input mt-1 w-full" />
            </label>
            <button type="submit" className="ddp-btn-secondary">Google-account koppelen</button>
          </form>
        )}
      </div>

      {user?.role === "couple" && <ProfilePhotoInput initial={user.avatar} />}
      {user?.role === "vendor" && <VendorDashboardModulesSection />}
      {user?.role === "vendor" && <VendorTaskTemplates />}

      {/* Notifications — hidden for admins */}
      {user?.role !== "admin" && <div className="ddp-card mb-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: "var(--primary)" }}>
            <Bell className="w-4 h-4 text-white" />
          </div>
          <h2 className="font-semibold">{ts.notifications}</h2>
        </div>
        <div className="space-y-3">
          {([
            { key: "emailNewMessage", label: ts.notifNewMessage, sub: ts.notifNewMessageSub },
            { key: "emailNewTask", label: ts.notifNewTask, sub: ts.notifNewTaskSub },
            { key: "emailWeddingUpdate", label: ts.notifWeddingUpdate, sub: ts.notifWeddingUpdateSub },
            { key: "emailWeeklyDigest", label: ts.notifWeeklyDigest, sub: ts.notifWeeklyDigestSub },
          ] as { key: keyof typeof NOTIF_DEFAULTS; label: string; sub: string }[]).map(({ key, label, sub }) => (
            <label key={key} className="flex items-start gap-3 cursor-pointer">
              <PreferenceSwitch disabled={savingPreferences} label={label} checked={notifs[key]} onChange={checked => setNotifs(p => ({ ...p, [key]: checked }))} />
              <div>
                <div className="text-sm font-medium">{label}</div>
                <div className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>{sub}</div>
              </div>
            </label>
          ))}
        </div>
        <button
          disabled={savingPreferences}
          onClick={async () => {
            setSavingPreferences(true);
            try {
              const res = await fetch("/api/me", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(notifs),
              });
              if (!res.ok) throw new Error();
              setToast(ts.notificationsSaved);
            } catch {
              setToast(lang === "en" ? "Saving failed. Please try again." : "Opslaan mislukt. Probeer het opnieuw.");
            } finally {
              setSavingPreferences(false);
            }
          }}
          className="ddp-btn-primary mt-4">
          {savingPreferences ? ts.saving : ts.savePreferences}
        </button>
      </div>}



      {/* Logout */}
      <div className="ddp-card">
        <h2 className="font-semibold mb-3">{ts.account}</h2>
        <button onClick={handleLogout} className="flex items-center gap-2 text-sm" style={{ color: "var(--danger)", background: "none", border: "none", cursor: "pointer", padding: 0 }}>
          <LogOut className="w-4 h-4" /> {ts.logout}
        </button>
        {user?.role === "couple" && <CoupleDeleteSection />}
      </div>
      </div>
    </div>
  );
}
