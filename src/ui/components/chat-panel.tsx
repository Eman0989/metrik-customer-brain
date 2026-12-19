"use client";
import { useMemo, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  ArrowUp,
  ArrowUpRight,
  Check,
  Copy,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Square,
  X,
} from "lucide-react";
import { chatTransport } from "@ui/lib/integrations/chat-transport";
import type { ChatScope, ChatParts, MetrikMessage, Action } from "@ui/types/chat";
import { Markdown, readable } from "./chat-format";
import s from "./chat.module.css";

type Props = { initial: boolean; path: string; close: () => void };
export default function Chat({
  initial: consult,
  path,
  open,
  toggle,
  change,
}: Omit<Props, "close"> & { open: boolean; toggle: (v: boolean) => void; change: (v: boolean) => void }) {
  const [wide, expand] = useState(false),
    [scope, pick] = useState<ChatScope>("preview_v2"),
    [version, reset] = useState(0);
  const launcher = useRef<HTMLButtonElement>(null),
    panel = useRef<HTMLElement>(null);
  const active = consult ? "preview_v2" : scope;
  function minimise() {
    toggle(false);
    requestAnimationFrame(() => launcher.current?.focus());
  }
  useEffect(() => {
    if (open) panel.current?.querySelector("textarea")?.focus({ preventScroll: true });
  }, [open, consult, active, version]);
  return (
    <>
      <button
        ref={launcher}
        hidden={open}
        aria-label="Open assistant"
        className={s.launch}
        onClick={() => toggle(true)}
      >
        <Sparkles size={17} />
        Ask Metrik
      </button>
      <section
        ref={panel}
        role={open ? "dialog" : undefined}
        aria-label="Ask Metrik"
        inert={!open}
        className={s.panel}
        data-open={open}
        data-wide={wide}
        onKeyDown={(e) => {
          if (e.key === "Escape") minimise();
          if (e.key === "Tab" && matchMedia("(max-width: 560px)").matches) {
            const items = Array.from(
              e.currentTarget.querySelectorAll<HTMLElement>("button:enabled,textarea,select,summary,a"),
            ).filter((x) => x.getClientRects().length);
            if (e.target === (e.shiftKey ? items[0] : items.at(-1))) {
              e.preventDefault();
              (e.shiftKey ? items.at(-1) : items[0])?.focus();
            }
          }
        }}
      >
        <header>
          <div className={s.row}>
            <Sparkles size={18} />
            <h2>Ask Metrik</h2>
            <span className={s.demo}>Demo</span>
            <button
              title="New conversation"
              aria-label="New conversation"
              onClick={() => reset((v) => v + 1)}
            >
              <Plus />
            </button>
            <button
              className={s.expand}
              title={wide ? "Restore size" : "Expand"}
              aria-label={wide ? "Restore size" : "Expand"}
              onClick={() => expand(!wide)}
            >
              {wide ? <Minimize2 /> : <Maximize2 />}
            </button>
            <button title="Minimise" aria-label="Minimise" onClick={minimise}>
              <Minus />
            </button>
            <button
              title="Close and clear conversation"
              aria-label="Close"
              onClick={() => {
                minimise();
                reset((v) => v + 1);
                expand(false);
              }}
            >
              <X />
            </button>
          </div>
          <div className={s.row}>
            <div className={s.tabs}>
              {[false, true].map((c) => (
                <button key={String(c)} aria-pressed={consult === c} onClick={() => change(c)}>
                  {c ? "Consultant" : "Analyst"}
                </button>
              ))}
            </div>
            {consult ? (
              <span>Cedar Studio</span>
            ) : (
              <select aria-label="Dataset" value={scope} onChange={(e) => pick(e.target.value as ChatScope)}>
                <option value="preview_v2">Demo accounts</option>
                <option value="public_research">Public research</option>
                <option value="synthetic">Synthetic</option>
              </select>
            )}
          </div>
        </header>
        <Session
          key={String(consult) + active + version}
          initial={consult}
          scope={active}
          path={path}
          close={minimise}
        />
      </section>
    </>
  );
}
type Answer = {
  question: string;
  text: string;
  activities: ChatParts["activity"][];
  citations: ChatParts["citation"][];
  actions: Action[];
  status?: ChatParts["status"];
  trace?: string;
};
function Session({ initial: consult, scope, path, close }: Props & { scope: ChatScope }) {
  const id = consult ? "C1" : scope === "preview_v2" ? path.match(/^\/customers\/(C\d+)$/)?.[1] : undefined;
  const [sessionId] = useState(() => crypto.randomUUID());
  const transport = useMemo(
    () =>
      chatTransport(() => ({
        mode: consult ? "customer_consultant" : "internal_analyst",
        dataset_scope: scope,
        selected_customer_id: id,
        current_page: path,
        ...(consult ? { synthetic_demo: true as const } : {}),
      })),
    [consult, scope, id, path],
  );
  const box = useRef<HTMLTextAreaElement>(null);
  const [turns, set] = useState<Answer[]>([]),
    [input, edit] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState(false);
  const abort = useRef<AbortController | null>(null),
    end = useRef<HTMLDivElement>(null);
  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    const log = end.current?.parentElement;
    if (log) {
      const last = log.querySelector("article:last-of-type");
      log.scrollTop = last
        ? Math.min(
            log.scrollHeight,
            last.getBoundingClientRect().top - log.getBoundingClientRect().top + log.scrollTop - 16,
          )
        : 0;
    }
  }, [turns]);
  async function send() {
    const question = input.trim();
    if (!question || busy) return;
    const controller = new AbortController();
    abort.current = controller;
    wait(true);
    fail(false);
    edit("");
    const messages: MetrikMessage[] = [
      ...turns.filter((t) => t.status?.mode !== "unavailable").flatMap((t) => [t.question, t.text]),
      question,
    ].map((text, i) => ({
      id: String(i),
      role: i % 2 ? "assistant" : "user",
      parts: [{ type: "text", text }],
    }));
    let a: Answer = { question, text: "", activities: [], citations: [], actions: [] };
    const update = () => set([...turns, a]);
    update();
    try {
      const stream = await transport.sendMessages({
        trigger: "submit-message",
        chatId: sessionId,
        messageId: undefined,
        messages,
        abortSignal: controller.signal,
      });
      const reader = stream.getReader();
      let done = false;
      while (true) {
        const { done: finished, value: v } = await reader.read();
        controller.signal.throwIfAborted();
        if (finished) break;
        if (v.type === "error" || v.type === "abort") throw Error();
        if (v.type === "text-delta") a = { ...a, text: a.text + v.delta };
        if (v.type === "data-activity")
          a = {
            ...a,
            activities: [
              ...a.activities.filter((x) => x.event_id !== (v.data as ChatParts["activity"]).event_id),
              v.data as ChatParts["activity"],
            ],
          };
        if (v.type === "data-citation")
          a = { ...a, citations: [...a.citations, v.data as ChatParts["citation"]] };
        if (v.type === "data-action") a = { ...a, actions: [...a.actions, v.data as ChatParts["action"]] };
        if (v.type === "data-status") a = { ...a, status: v.data as ChatParts["status"] };
        if (v.type === "data-trace") a = { ...a, trace: (v.data as ChatParts["trace"]).trace_id };
        if (v.type === "finish") done = true;
        update();
      }
      if (!done || !a.text || !a.status) throw Error();
    } catch {
      set(turns);
      fail(!controller.signal.aborted);
      edit(question);
    } finally {
      wait(false);
    }
  }
  function destination(x: Action) {
    const ref = x.refs.find((r) => /^C\d+$/.test(r)) ?? id;
    if (x.type.includes("SIMULAT")) return "/simulator?customer=" + (ref ?? "C1");
    if (x.type === "DRAFT_OUTREACH") {
      const prospect = x.refs.find((r) => /^P[0-9]+$/.test(r));
      return prospect ? "/outbound?prospect=" + prospect : "";
    }
    if (x.type === "REVIEW_RECOMMENDATION" && ref && scope === "preview_v2")
      return "/customers/" + ref + "#recommendation";
    if (x.type === "VIEW_WORKFLOWS" && ref) return "/customers/" + ref + "#workflows";
    if (x.type === "VIEW_EVIDENCE" && x.dataset_scope === "public_research") return "";
    if (x.type === "VIEW_SEGMENT") return "/reverse-icp#" + encodeURIComponent(x.refs[0] ?? "");
    if (x.type === "COMPARE_CUSTOMERS") return path === "/" ? "" : "/";
    return ref && scope === "preview_v2" ? "/customers/" + ref : "";
  }
  const starters = consult
    ? [
        "What should my company automate first?",
        "Why am I spending so many credits?",
        "Can my plan support 20 people?",
      ]
    : scope === "public_research"
      ? ["What do customers complain about?", "Why do customers stay?", "Which workflows are documented?"]
      : id
        ? [
            "How profitable is this customer?",
            "How are they using their credits?",
            "What should we automate first?",
          ]
        : scope === "synthetic"
          ? [
              "Which customers need attention?",
              "What is our active MRR?",
              "Which customers should we compare?",
            ]
          : [
              "Compare Cedar Studio and Atlas Works",
              "What is our active MRR?",
              "Who should we contact today?",
            ];
  function suggest(q: string) {
    edit(q);
    box.current?.focus();
  }
  return (
    <>
      <div className={s.log} role="log" aria-label="Conversation">
        {!turns.length && (
          <div className={s.empty}>
            <h3>{consult ? "What would you like to improve?" : "Where should we start?"}</h3>
            {starters.map((q) => (
              <button key={q} onClick={() => suggest(q)}>
                {q}
                <ArrowUpRight size={15} />
              </button>
            ))}
          </div>
        )}
        {turns.map((t, i) => (
          <Turn
            key={i}
            t={t}
            pending={i === turns.length - 1 && busy}
            consult={consult}
            scope={scope}
            suggest={suggest}
            destination={destination}
            close={close}
          />
        ))}
        {error && <p role="alert">Connection interrupted. Send again to retry.</p>}
        <div ref={end} />
      </div>
      <form
        className={s.form}
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <textarea
          ref={box}
          rows={1}
          aria-label="Question"
          readOnly={busy}
          placeholder={consult ? "How can I get more from Viktor?" : "Ask anything about your customers…"}
          value={input}
          maxLength={2000}
          onChange={(e) => edit(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void send();
            }
          }}
        />
        {busy ? (
          <button
            key="stop"
            type="button"
            aria-label="Stop generation"
            onClick={() => abort.current?.abort()}
          >
            <Square size={13} fill="currentColor" />
          </button>
        ) : (
          <button key="send" aria-label="Send" disabled={!input.trim()}>
            <ArrowUp size={19} />
          </button>
        )}
      </form>
    </>
  );
}
function activity(label: string) {
  return /capacity|simulat/i.test(label)
    ? "Calculating capacity"
    : /compar/i.test(label)
      ? "Comparing outcomes"
      : /finance|profit|contribution/i.test(label)
        ? "Checking costs and revenue"
        : /usage|adoption/i.test(label)
          ? "Checking usage"
          : /profile|account/i.test(label)
            ? "Reviewing customer activity"
            : /workflow/i.test(label)
              ? "Reviewing workflows"
              : "Reviewing evidence";
}
function Turn({
  t,
  pending,
  consult,
  scope,
  suggest,
  destination,
  close,
}: {
  t: Answer;
  pending: boolean;
  consult: boolean;
  scope: ChatScope;
  suggest: (q: string) => void;
  destination: (x: Action) => string;
  close: () => void;
}) {
  const [copied, mark] = useState(""),
    [page, next] = useState(0);
  const text = readable(t.text);
  const reason =
    t.status?.code === "UNVERIFIED_CALCULATION"
      ? "The AI wording could not be verified. This answer uses the recorded measurements and recommendations."
      : t.status?.code === "DEMO_OFFLINE"
        ? "This session is using local data without a model call."
        : t.status?.mode === "deterministic_fallback"
          ? "This answer comes from the available records and rules."
          : null;
  function copy(value: string, label: string) {
    if (!navigator.clipboard) {
      suggest(value);
      return;
    }
    navigator.clipboard
      .writeText(value)
      .then(() => {
        mark(label);
        setTimeout(() => mark(""), 1700);
      })
      .catch(() => suggest(value));
  }
  const actions = t.actions.filter((x) => x.prompt || consult || destination(x));
  const running = t.activities.find((x) => x.status === "running");
  const failed = t.activities.some((x) => x.status === "failed");
  return (
    <article data-trace={t.trace}>
      <p className={s.user}>{t.question}</p>
      <div data-testid="assistant-message" aria-busy={pending}>
        {running && pending ? (
          <p role="status" className={s.progress}>
            {activity(running.display_label)}…
          </p>
        ) : (
          t.activities.length > 0 && (
            <details className={s.analysis}>
              <summary data-testid="investigation-activity">
                {failed ? "Some checks failed" : pending ? "Checks finished" : "✓ Analysis complete"}
              </summary>
              {t.activities.map((x) => (
                <p key={x.event_id}>
                  {x.display_label}
                  {x.status === "failed" ? " · unavailable" : ""}
                </p>
              ))}
            </details>
          )
        )}
        {t.text && (
          <div className={s.answer}>
            <Markdown text={text} />
          </div>
        )}
        {!pending && t.status?.mode === "unavailable" && !consult && scope === "preview_v2" && (
          <div className={s.actions}>
            {[
              "Rank active customers by contribution",
              "Which customers need a check in?",
              "What is our active MRR?",
            ].map((q) => (
              <button key={q} onClick={() => suggest(q)}>
                {q}
              </button>
            ))}
          </div>
        )}
        {!pending && t.status && (
          <>
            <div className={s.meta}>
              <details>
                <summary data-testid="response-mode">
                  {t.status.mode === "live_ai"
                    ? "AI response"
                    : t.status.mode === "unavailable"
                      ? "More information needed"
                      : "Calculated answer"}
                  {t.status.code === "DEMO_OFFLINE" ? " · Offline" : ""}
                </summary>
                <div className={s.original}>
                  {reason && <p className="mb-2">{reason}</p>}
                  <strong>Original response</strong>
                  <p>{t.text}</p>
                </div>
              </details>
              <button
                aria-label={copied === "answer" ? "Copied" : "Copy answer"}
                title="Copy answer"
                onClick={() => copy(text, "answer")}
              >
                {copied === "answer" ? <Check /> : <Copy />}
              </button>
            </div>
            {t.citations.length > 0 && (
              <details className={s.sources}>
                <summary data-testid="citation">
                  {t.citations.length} {t.citations.length === 1 ? "source" : "sources"} ↗
                </summary>
                {t.citations.map((c) => (
                  <div key={c.citation_id}>
                    <strong>{c.title.replaceAll("_", " ")}</strong>
                    <p>{c.explanation}</p>
                    {!consult &&
                      c.dataset_scope === "preview_v2" &&
                      c.customer_id &&
                      /^C\d+$/.test(c.customer_id) && (
                        <Link href={"/customers/" + c.customer_id} onClick={close}>
                          Open account ↗
                        </Link>
                      )}
                    {c.source_url?.startsWith("https://") && (
                      <a href={c.source_url} target="_blank" rel="noreferrer">
                        View source ↗
                      </a>
                    )}
                  </div>
                ))}
              </details>
            )}
            <div className={s.actions}>
              {actions.slice(page, page + 3).map((x, i) => {
                const name = t.citations
                  .find((c) => c.customer_id && x.refs.includes(c.customer_id))
                  ?.title.split(" · ")[0];
                const label =
                  x.type === "OPEN_SIMULATOR"
                    ? "Open simulator"
                    : x.type === "VIEW_CUSTOMER" && name && !/^C\d+$/.test(name)
                      ? "View " + name
                      : x.label.replace(/\sC\d+$/, "");
                return x.prompt ? (
                  <button key={i} onClick={() => copy(x.prompt!, label)}>
                    {copied === label ? "Copied" : label}
                  </button>
                ) : !consult && destination(x) ? (
                  <Link key={i} href={destination(x)} onClick={close}>
                    {label}
                  </Link>
                ) : (
                  <button key={i} onClick={() => suggest(x.label)}>
                    {label}
                  </button>
                );
              })}
              {actions.length > 3 && (
                <button onClick={() => next(page + 3 >= actions.length ? 0 : page + 3)}>More…</button>
              )}
            </div>
          </>
        )}
      </div>
    </article>
  );
}
