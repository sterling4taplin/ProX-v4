"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui";
import type { ReactNode } from "react";

export function SubmitButton({
  children,
  pendingText = "Working…",
  variant = "primary",
}: {
  children: ReactNode;
  pendingText?: string;
  variant?: "primary" | "secondary";
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant={variant} disabled={pending} aria-busy={pending}>
      {pending ? pendingText : children}
    </Button>
  );
}
