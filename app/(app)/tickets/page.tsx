"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Ticket, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

type TicketItem = { id: string; repositoryId: string | null; repositoryName: string; title: string; type: string; status: string; updatedAt: string };

export default function TicketsPage() {
  const [list, setList] = useState<TicketItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/tickets")
      .then((r) => r.json())
      .then((data) => setList(Array.isArray(data) ? data : []))
      .catch(() => setList([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">Tickets</h1>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            Create and track bugs, features, and tasks with AI-assisted scope.
          </p>
        </div>
        <Link href="/tickets/new">
          <Button><Plus className="h-4 w-4 mr-2" />New ticket</Button>
        </Link>
      </div>
      {loading ? (
        <p className="text-sm text-[var(--muted-foreground)]">Loading…</p>
      ) : list.length === 0 ? (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-6 py-12 text-center">
          <Ticket className="mx-auto h-12 w-12 text-[var(--muted-foreground)]" />
          <p className="mt-4 font-medium text-[var(--foreground)]">No tickets yet</p>
          <Link href="/tickets/new"><Button className="mt-4">New ticket</Button></Link>
        </div>
      ) : (
        <ul className="space-y-2">
          {list.map((t) => (
            <li key={t.id}>
              <Link href={`/tickets/${t.id}`} className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--background)] px-4 py-3 hover:bg-[var(--muted)]/30">
                <div>
                  <p className="font-medium text-[var(--foreground)]">{t.title}</p>
                  <p className="text-sm text-[var(--muted-foreground)]">{t.repositoryName ? `${t.repositoryName} · ` : ""}{t.type} · {t.status}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
