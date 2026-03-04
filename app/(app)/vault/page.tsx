"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Copy, Eye, Loader2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetBody,
} from "@/components/ui/sheet";
import {
  VAULT_CATEGORIES,
  getCategoryIcon,
} from "@/lib/vault-categories";

type VaultItem = {
  id: string;
  name: string;
  category: string;
  updatedAt: string;
  masked: string;
};

export default function VaultPage() {
  const [list, setList] = useState<VaultItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [addName, setAddName] = useState("");
  const [addCategory, setAddCategory] = useState("other");
  const [addValue, setAddValue] = useState("");
  const [addSaving, setAddSaving] = useState(false);
  const [copyId, setCopyId] = useState<string | null>(null);
  const [revealId, setRevealId] = useState<string | null>(null);
  const [revealMethod, setRevealMethod] = useState<"password" | "otp">("password");
  const [revealPassword, setRevealPassword] = useState("");
  const [revealOtp, setRevealOtp] = useState("");
  const [revealEmail, setRevealEmail] = useState("");
  const [revealLoading, setRevealLoading] = useState(false);
  const [revealedValue, setRevealedValue] = useState<string | null>(null);
  const [revealError, setRevealError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/vault")
      .then((r) => r.json())
      .then((data) => setList(Array.isArray(data) ? data : []))
      .catch(() => setList([]))
      .finally(() => setLoading(false));
  }, []);

  async function handleCreate() {
    if (!addName.trim() || !addValue) return;
    setAddSaving(true);
    try {
      const res = await fetch("/api/vault/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: addName.trim(),
          category: addCategory,
          value: addValue,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setList((prev) => [
          {
            id: data.id,
            name: addName.trim(),
            category: addCategory,
            updatedAt: new Date().toISOString(),
            masked: `••••••${addValue.length >= 4 ? addValue.slice(-4) : "****"}`,
          },
          ...prev,
        ]);
        setAddOpen(false);
        setAddName("");
        setAddCategory("other");
        setAddValue("");
      }
    } finally {
      setAddSaving(false);
    }
  }

  async function copyValue(id: string, value: string) {
    await navigator.clipboard.writeText(value);
    setCopyId(id);
    setTimeout(() => setCopyId(null), 2000);
  }

  async function handleReveal() {
    if (!revealId) return;
    if (revealMethod === "password" && !revealPassword) return;
    if (revealMethod === "otp" && (!revealEmail || revealOtp.length !== 6)) return;
    setRevealError(null);
    setRevealLoading(true);
    try {
      const body =
        revealMethod === "password"
          ? { method: "password" as const, password: revealPassword }
          : { method: "otp" as const, email: revealEmail, code: revealOtp };
      const res = await fetch(`/api/vault/${revealId}/reveal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setRevealError(data.error ?? "Verification failed");
        return;
      }
      setRevealedValue(data.value);
    } finally {
      setRevealLoading(false);
    }
  }

  function closeReveal() {
    setRevealId(null);
    setRevealedValue(null);
    setRevealError(null);
    setRevealPassword("");
    setRevealOtp("");
    setRevealEmail("");
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
            Vault
          </h1>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            Store and manage secrets. Values are encrypted and never shown by default.
          </p>
        </div>
        <Button onClick={() => setAddOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Add secret
        </Button>
      </div>

      {loading ? (
        <div className="text-sm text-[var(--muted-foreground)]">Loading…</div>
      ) : list.length === 0 ? (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-6 py-12 text-center">
          <p className="font-medium text-[var(--foreground)]">No secrets yet</p>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            Add a secret to use in repositories or elsewhere.
          </p>
          <Button className="mt-4" onClick={() => setAddOpen(true)}>
            Add secret
          </Button>
        </div>
      ) : (
        <ul className="space-y-2">
          {list.map((item) => {
            const Icon = getCategoryIcon(item.category);
            return (
              <li
                key={item.id}
                className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--background)] px-4 py-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--muted)]">
                    <Icon className="h-4 w-4 text-[var(--foreground)]" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-[var(--foreground)] truncate">
                      {item.name}
                    </p>
                    <p className="font-mono text-sm text-[var(--muted-foreground)]">
                      {item.masked}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      if (revealedValue && revealId === item.id) {
                        copyValue(item.id, revealedValue);
                      }
                    }}
                    disabled={revealId !== item.id || !revealedValue}
                    aria-label="Copy"
                  >
                    {copyId === item.id ? (
                      <Check className="h-4 w-4 text-green-600" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setRevealId(item.id);
                      setRevealedValue(null);
                      setRevealError(null);
                    }}
                  >
                    <Eye className="h-4 w-4 mr-1" />
                    Reveal
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Sheet open={addOpen} onOpenChange={setAddOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Add secret</SheetTitle>
          </SheetHeader>
          <SheetBody>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="vault-category">Category</Label>
                <select
                  id="vault-category"
                  className="w-full rounded-lg border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-sm"
                  value={addCategory}
                  onChange={(e) => setAddCategory(e.target.value)}
                >
                  {VAULT_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="vault-name">Name</Label>
                <Input
                  id="vault-name"
                  placeholder="e.g. Groq API Key"
                  value={addName}
                  onChange={(e) => setAddName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="vault-value">Value</Label>
                <Input
                  id="vault-value"
                  type="password"
                  placeholder="Secret value"
                  value={addValue}
                  onChange={(e) => setAddValue(e.target.value)}
                />
              </div>
              <Button
                className="w-full"
                disabled={!addName.trim() || !addValue || addSaving}
                onClick={handleCreate}
              >
                {addSaving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Save
              </Button>
            </div>
          </SheetBody>
        </SheetContent>
      </Sheet>

      <AnimatePresence>
        {revealId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
            onClick={closeReveal}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md rounded-lg border border-[var(--border)] bg-[var(--background)] p-6 shadow-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-lg font-semibold text-[var(--foreground)]">
                Verify to reveal
              </h3>
              <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                Re-enter your password or use a one-time code.
              </p>
              {revealedValue ? (
                <div className="mt-4 space-y-2">
                  <p className="text-sm text-[var(--muted-foreground)]">Value:</p>
                  <pre className="rounded-lg bg-[var(--muted)]/30 p-3 font-mono text-sm break-all">
                    {revealedValue}
                  </pre>
                  <Button
                    size="sm"
                    onClick={() => revealedValue && copyValue(revealId, revealedValue)}
                  >
                    <Copy className="h-4 w-4 mr-1" />
                    Copy
                  </Button>
                </div>
              ) : (
                <div className="mt-4 space-y-4">
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant={revealMethod === "password" ? "default" : "outline"}
                      onClick={() => setRevealMethod("password")}
                    >
                      Password
                    </Button>
                    <Button
                      size="sm"
                      variant={revealMethod === "otp" ? "default" : "outline"}
                      onClick={() => setRevealMethod("otp")}
                    >
                      One-time code
                    </Button>
                  </div>
                  {revealMethod === "password" ? (
                    <Input
                      type="password"
                      placeholder="Your password"
                      value={revealPassword}
                      onChange={(e) => setRevealPassword(e.target.value)}
                    />
                  ) : (
                    <div className="space-y-2">
                      <Input
                        type="email"
                        placeholder="Email"
                        value={revealEmail}
                        onChange={(e) => setRevealEmail(e.target.value)}
                      />
                      <Input
                        placeholder="6-digit code"
                        value={revealOtp}
                        onChange={(e) => setRevealOtp(e.target.value.slice(0, 6))}
                        maxLength={6}
                      />
                    </div>
                  )}
                  {revealError && (
                    <p className="text-sm text-[var(--destructive)]">{revealError}</p>
                  )}
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={closeReveal}>
                      Cancel
                    </Button>
                    <Button
                      onClick={handleReveal}
                      disabled={revealLoading}
                    >
                      {revealLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                      Verify
                    </Button>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
