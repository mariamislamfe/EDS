"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { deleteReview, setReviewPublished } from "@/lib/admin/showcase-actions";
import { ConfirmButton, useToast } from "./ui";

export function ReviewRowActions({ id, published }: { id: string; published: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  return (
    <span className="flex justify-end gap-1">
      <button type="button" disabled={pending} className="btn btn-ghost btn-sm"
        onClick={() => start(async () => { const r = await setReviewPublished(id, !published); if (r.ok) router.refresh(); else toast(r.error, "error"); })}>
        {published ? "Hide" : "Show"}
      </button>
      <ConfirmButton message="Delete this review permanently?"
        onConfirm={async () => { const r = await deleteReview(id); if (r.ok) router.refresh(); else toast(r.error, "error"); }}>Delete</ConfirmButton>
    </span>
  );
}
