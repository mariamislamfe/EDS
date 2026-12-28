"use client";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { Camera, ListChecks, Loader2, SendHorizontal, X } from "lucide-react";
import { checkList } from "@/app/list-actions";
import { readListPhoto } from "@/lib/ocr";
import { formatPrice } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { ListResult, startState, type ListState } from "./ListResult";

/*
 * "Check my list" as a chat: a floating button opens a chat window over the page.
 * The customer pastes their university / clinic list (or attaches a photo, read
 * on the device) and the bot answers with what we stock, the options and prices.
 * Free: the matching is Postgres text search (checkList), no AI service.
 * Every link to /list-check on the site opens this window instead of a page.
 */

const SAMPLE = "Mouth mirror x2\nTweezer\nكوريت عدد 1\nGlass slab\nWax knife";

type Result = ListState;
type Msg =
  | { id: number; from: "bot"; text: string; result?: Result }
  | { id: number; from: "me"; text: string };

let seq = 0;
const HELLO: Msg = {
  id: -1, from: "bot",
  text: "Hi! Send me your list — a university kit list or a clinic list. Paste it here (one item per line) or attach a photo, and I'll find every item we stock with its price.",
};

export function ListChat({ whatsapp }: { whatsapp: string | null }) {
  const path = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const { locale } = useI18n();
  const egp = (n: number) => formatPrice(n, locale);
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([HELLO]);
  const [text, setText] = useState("");
  const [ocr, setOcr] = useState<{ pct: number; stage: string } | null>(null);
  const [pending, start] = useTransition();
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // any link to /list-check opens the chat; /?chat=list (old shared links) too
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!a || new URL((a as HTMLAnchorElement).href, location.href).pathname !== "/list-check") return;
      e.preventDefault();
      setOpen(true);
    };
    const onOpen = () => setOpen(true);
    document.addEventListener("click", onClick, true);
    window.addEventListener("eds:list-chat", onOpen);
    return () => { document.removeEventListener("click", onClick, true); window.removeEventListener("eds:list-chat", onOpen); };
  }, []);
  useEffect(() => {
    if (params.get("chat") !== "list") return;
    setOpen(true);
    router.replace(path, { scroll: false });
  }, [params, path, router]);

  useEffect(() => {
    if (!open) return;
    setTimeout(() => input.current?.focus({ preventScroll: true }), 60);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !e.defaultPrevented && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  // follow new messages only: changing an option inside an answer must not move the list
  useEffect(() => { scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" }); }, [msgs.length, pending, ocr]);

  const say = (m: { from: "bot"; text: string; result?: Result } | { from: "me"; text: string }) => setMsgs((list) => [...list, { ...m, id: ++seq } as Msg]);

  const send = (value = text) => {
    const list = value.trim();
    if (!list || pending) return;
    say({ from: "me", text: list });
    setText("");
    start(async () => {
      const r = await checkList(list).catch(() => ({ ok: false as const, error: "Something went wrong — please try again." }));
      if (!r.ok) { say({ from: "bot", text: r.error }); return; }
      const found = r.items.filter((it) => it.status === "found").length, sizes = r.items.filter((it) => it.status === "size").length;
      say({
        from: "bot",
        text: found
          ? `I found ${found} of ${r.items.length} items and picked the closest match for each. Change any of them, or press − to leave one out.`
          : sizes ? "We have these, but not in the size you wrote. The nearest alternatives are below." : "I couldn't find these items in our store.",
        result: startState(r.items),
      });
    });
  };

  const update = useCallback((id: number, fn: (r: Result) => Result) =>
    setMsgs((list) => list.map((m) => (m.id === id && m.from === "bot" && m.result ? { ...m, result: fn(m.result) } : m))), []);

  const onPhoto = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { say({ from: "bot", text: "Please choose a photo (JPG or PNG)." }); return; }
    if (file.size > 15 * 1024 * 1024) { say({ from: "bot", text: "That photo is too large (max 15 MB)." }); return; }
    setOcr({ pct: 0, stage: "Reading your photo…" });
    try {
      const read = await readListPhoto(file, (pct, stage) => setOcr({ pct, stage }));
      if (!read.trim()) say({ from: "bot", text: "I couldn't read any text in that photo. Try a sharper, straight-on photo, or type the list." });
      else {
        setText((cur) => (cur.trim() ? `${cur.trim()}\n${read}` : read));
        say({ from: "bot", text: "Here's what I read from the photo — it's in the box below. Fix anything that's wrong, then press send." });
        setTimeout(() => input.current?.focus(), 50);
      }
    } catch {
      say({ from: "bot", text: "Reading the photo didn't work on this device. Please type or paste the list instead." });
    } finally {
      setOcr(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const hidden = path.startsWith("/checkout") || path.startsWith("/cart");

  return (
    <>
      {!hidden && !open && (
        <button type="button" onClick={() => setOpen(true)} aria-label="Check my list — chat with us"
          className="group fixed bottom-[max(1rem,env(safe-area-inset-bottom))] end-4 z-40 flex size-14 items-center justify-center gap-2 rounded-full bg-navy-deep text-white shadow-[0_20px_40px_-16px_rgb(2_42_82/0.7)] transition-transform duration-500 ease-[var(--ease-out-soft)] hover:-translate-y-0.5 sm:w-auto sm:justify-start sm:pe-5 sm:ps-4">
          <span className="relative grid size-8 place-items-center rounded-full bg-teal text-navy-deep">
            <ListChecks className="size-4" />
            <span className="pin-pulse absolute inset-0 rounded-full bg-teal/60" aria-hidden />
          </span>
          <span className="sr-only text-sm font-medium sm:not-sr-only">Check my list</span>
        </button>
      )}

      {open && typeof document !== "undefined" && createPortal(
        <div role="dialog" aria-modal="false" aria-label="Check my list chat"
          className="fixed inset-x-0 bottom-0 top-[max(0.5rem,env(safe-area-inset-top))] z-[75] flex animate-[rise_.35s_var(--ease-out-soft)] flex-col overflow-hidden rounded-t-[1.6rem] bg-white shadow-[0_40px_100px_-30px_rgb(2_42_82/0.6)] ring-1 ring-navy/10 sm:inset-x-auto sm:bottom-4 sm:end-4 sm:top-auto sm:h-[min(42rem,calc(100dvh-2rem))] sm:w-[25rem] sm:rounded-[1.6rem]">
          {/* header */}
          <div className="flex items-center gap-3 bg-navy-deep px-4 py-3 text-white">
            <span className="relative grid size-10 shrink-0 place-items-center rounded-full bg-white">
              <Image src="/brand/eds-mark.png" alt="" width={28} height={28} />
              <span className="absolute -bottom-0.5 -end-0.5 size-3 rounded-full bg-teal ring-2 ring-navy-deep" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">EDS · Check my list</span>
              <span className="block text-xs text-white/65">Replies in a few seconds</span>
            </span>
            <button type="button" onClick={() => setOpen(false)} className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-white/10" aria-label="Close chat">
              <X className="size-5" />
            </button>
          </div>

          {/* messages */}
          <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto overscroll-contain bg-cloud/60 px-3 py-4" aria-live="polite">
            {msgs.map((m) => m.from === "me" ? (
              <p key={m.id} className="ms-auto w-fit max-w-[85%] whitespace-pre-line rounded-2xl rounded-ee-md bg-navy px-3.5 py-2.5 text-sm leading-relaxed text-white wrap-anywhere" dir="auto">{m.text}</p>
            ) : (
              <div key={m.id} className="max-w-[94%] space-y-2">
                <p className="w-fit rounded-2xl rounded-es-md bg-white px-3.5 py-2.5 text-sm leading-relaxed text-ink shadow-sm ring-1 ring-line">{m.text}</p>
                {m.id === HELLO.id && msgs.length === 1 && (
                  <button type="button" onClick={() => send(SAMPLE)} className="min-h-11 rounded-full bg-white px-4 text-sm font-medium text-teal-strong ring-1 ring-line hover:ring-teal">Try an example list</button>
                )}
                {m.result && <ResultHolder id={m.id} r={m.result} update={update} egp={egp} whatsapp={whatsapp} />}
              </div>
            ))}
            {(pending || ocr) && (
              <div className="flex w-fit items-center gap-2 rounded-2xl rounded-es-md bg-white px-3.5 py-2.5 text-sm text-muted shadow-sm ring-1 ring-line">
                <Loader2 className="size-4 animate-spin text-teal-strong" />
                {ocr ? `${ocr.stage} ${Math.round(ocr.pct)}%` : "Checking your list…"}
              </div>
            )}
          </div>

          {/* composer */}
          <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex items-end gap-2 border-t border-line bg-white p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
            <input ref={fileRef} type="file" accept="image/*" className="sr-only" id="chat-photo" onChange={(e) => onPhoto(e.target.files?.[0])} />
            <label htmlFor="chat-photo" aria-label="Attach a photo of your list" title="Attach a photo"
              className={cn("grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-navy ring-1 ring-line hover:ring-navy", ocr && "pointer-events-none opacity-50")}>
              <Camera className="size-5" />
            </label>
            <textarea ref={input} value={text} onChange={(e) => setText(e.target.value)} rows={1} maxLength={6000} dir="auto"
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !window.matchMedia("(pointer: coarse)").matches) { e.preventDefault(); send(); } }}
              placeholder="Paste your list — one item per line" aria-label="Your list"
              className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl bg-cloud px-3.5 py-2.5 text-[16px] leading-snug outline-none field-sizing-content focus:ring-2 focus:ring-teal sm:text-sm" />
            <button type="submit" disabled={pending || !text.trim()} aria-label="Send"
              className="grid size-11 shrink-0 place-items-center rounded-full bg-navy text-white transition-opacity disabled:opacity-40">
              <SendHorizontal className="size-5 rtl:-scale-x-100" />
            </button>
          </form>
        </div>,
        document.body,
      )}
    </>
  );
}

/** Keeps an answer's choices in the chat, so closing and reopening the window doesn't lose them. */
function ResultHolder({ id, r, update, egp, whatsapp }: { id: number; r: Result; update: (id: number, fn: (r: Result) => Result) => void; egp: (n: number) => string; whatsapp: string | null }) {
  const set = useCallback((fn: (r: Result) => Result) => update(id, fn), [id, update]);
  return <ListResult s={r} set={set} egp={egp} whatsapp={whatsapp} />;
}
