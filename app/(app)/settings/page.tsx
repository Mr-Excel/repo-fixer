"use client";

import { useEffect, useState } from "react";
import { signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function SettingsPage() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [deleteScheduled, setDeleteScheduled] = useState<{ deleteAt: string } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteMessage, setDeleteMessage] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/settings/delete-account")
      .then((r) => r.json())
      .then((d) => (d.scheduled ? setDeleteScheduled({ deleteAt: d.deleteAt }) : setDeleteScheduled(null)))
      .catch(() => setDeleteScheduled(null));
  }, []);

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordMessage(null);
    if (newPassword !== confirmPassword) {
      setPasswordMessage("New passwords do not match.");
      return;
    }
    setPasswordLoading(true);
    try {
      const res = await fetch("/api/settings/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmNewPassword: confirmPassword,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setPasswordMessage("Password updated.");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        setPasswordMessage(data.error ?? "Failed");
      }
    } finally {
      setPasswordLoading(false);
    }
  }

  async function handleRequestDelete() {
    if (deleteConfirm !== "DELETE") return;
    setDeleteLoading(true);
    setDeleteMessage(null);
    try {
      const res = await fetch("/api/settings/delete-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: true }),
      });
      const data = await res.json();
      if (res.ok) {
        setDeleteScheduled({ deleteAt: data.deleteAt });
        setDeleteMessage("Deletion scheduled. You can cancel within 24 hours.");
        setDeleteConfirm("");
      } else {
        setDeleteMessage(data.error ?? "Failed");
      }
    } finally {
      setDeleteLoading(false);
    }
  }

  async function handleCancelDelete() {
    const res = await fetch("/api/settings/delete-account", { method: "DELETE" });
    if (res.ok) setDeleteScheduled(null);
  }

  return (
    <div className="max-w-xl space-y-10">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">Settings</h1>
        <p className="mt-1 text-sm text-[var(--muted-foreground)]">Manage your account and security.</p>
      </div>

      <section>
        <h2 className="text-lg font-medium text-[var(--foreground)]">Change password</h2>
        <form onSubmit={handleChangePassword} className="mt-3 space-y-3">
          <div className="space-y-2">
            <Label htmlFor="current">Current password</Label>
            <Input id="current" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="new">New password</Label>
            <Input id="new" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={8} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm">Confirm new password</Label>
            <Input id="confirm" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
          </div>
          {passwordMessage && <p className="text-sm text-[var(--muted-foreground)]">{passwordMessage}</p>}
          <Button type="submit" disabled={passwordLoading}>Update password</Button>
        </form>
      </section>

      <section>
        <h2 className="text-lg font-medium text-[var(--foreground)]">Sign out</h2>
        <p className="mt-1 text-sm text-[var(--muted-foreground)]">Sign out of this device.</p>
        <Button variant="outline" className="mt-3" onClick={() => signOut({ callbackUrl: "/auth/login" })}>Sign out</Button>
      </section>

      <section>
        <h2 className="text-lg font-medium text-[var(--destructive)]">Delete account</h2>
        <p className="mt-1 text-sm text-[var(--muted-foreground)]">
          Once you request deletion, your account will be permanently removed after 24 hours. You can cancel within that window.
        </p>
        {deleteScheduled ? (
          <div className="mt-3 rounded-lg border border-[var(--border)] p-4">
            <p className="text-sm">Deletion scheduled for {new Date(deleteScheduled.deleteAt).toLocaleString()}.</p>
            <Button variant="outline" className="mt-2" onClick={handleCancelDelete}>Cancel deletion</Button>
          </div>
        ) : (
          <div className="mt-3 space-y-2">
            <Input
              placeholder='Type DELETE to confirm'
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
            />
            {deleteMessage && <p className="text-sm">{deleteMessage}</p>}
            <Button variant="destructive" disabled={deleteConfirm !== "DELETE" || deleteLoading} onClick={handleRequestDelete}>
              Request account deletion
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
