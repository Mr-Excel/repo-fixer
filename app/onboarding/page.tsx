"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ChevronLeft } from "lucide-react";

const STEPS = [
  {
    key: "companyName",
    title: "What’s your company name?",
    placeholder: "Acme Inc.",
    field: "companyName" as const,
  },
  {
    key: "industry",
    title: "What industry are you in?",
    placeholder: "e.g. SaaS, Fintech, Healthcare",
    field: "industry" as const,
  },
  {
    key: "developerHeadcount",
    title: "Roughly how many developers on your team?",
    placeholder: "e.g. 1–5, 10–20",
    field: "developerHeadcount" as const,
  },
  {
    key: "userDesignation",
    title: "What’s your role?",
    placeholder: "e.g. Engineering Lead, Developer",
    field: "userDesignation" as const,
  },
];

const initial: Record<string, string> = {
  companyName: "",
  industry: "",
  developerHeadcount: "",
  userDesignation: "",
};

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [data, setData] = useState(initial);
  const [isPending, startTransition] = useTransition();
  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  async function saveProgress(partial: Record<string, string>) {
    const next = { ...data, ...partial };
    setData(next);
    await fetch("/api/onboarding", {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
  }

  async function handleNext() {
    const value = data[current.field]?.trim() ?? "";
    if (!value) return;
    const nextData = { ...data, [current.field]: value };
    await saveProgress({ [current.field]: value });

    if (isLast) {
      startTransition(async () => {
        const res = await fetch("/api/onboarding", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(nextData),
        });
        if (res.ok) router.push("/integrations");
      });
    } else {
      setData(nextData);
      setStep((s) => s + 1);
    }
  }

  function handleBack() {
    if (step > 0) setStep((s) => s - 1);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") handleNext();
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)]">
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          <div
            className="mb-8 h-1 w-full overflow-hidden rounded-full bg-[var(--border)]"
            role="progressbar"
            aria-valuenow={step + 1}
            aria-valuemin={1}
            aria-valuemax={STEPS.length}
          >
            <motion.div
              className="h-full bg-[var(--accent)]"
              initial={false}
              animate={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
              transition={{ duration: 0.2 }}
            />
          </div>
          <AnimatePresence mode="wait">
            <motion.div
              key={current.key}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
                {current.title}
              </h1>
              <div className="space-y-2">
                <Label htmlFor={current.field} className="sr-only">
                  {current.title}
                </Label>
                <Input
                  id={current.field}
                  autoFocus
                  placeholder={current.placeholder}
                  value={data[current.field] ?? ""}
                  onChange={(e) =>
                    setData((d) => ({ ...d, [current.field]: e.target.value }))
                  }
                  onKeyDown={handleKeyDown}
                  className="text-base"
                />
              </div>
            </motion.div>
          </AnimatePresence>
          <div className="mt-10 flex items-center justify-between">
            <Button
              type="button"
              variant="ghost"
              onClick={handleBack}
              disabled={step === 0}
              className="gap-1"
            >
              <ChevronLeft className="h-4 w-4" />
              Back
            </Button>
            <Button
              onClick={handleNext}
              disabled={
                !(data[current.field]?.trim()) || isPending
              }
            >
              {isPending ? "Finishing…" : isLast ? "Finish" : "Continue"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
