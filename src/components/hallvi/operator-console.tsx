"use client";
import { CaretUpDown, ShieldCheck, Warning } from "@phosphor-icons/react";
import { useCallback, useContext, useEffect, useState } from "react";
import { intentOf, plainText, whereItRan } from "./execution-text";
import type { OperatorSettings } from "@/server/operator-execution";
import type { ExecutionSummary as ExecutionRecord } from "@/lib/call-detail";
import {
  CallDetailsVisible,
  disclosureKey,
  useCallDetail,
  useDisclosure,
} from "./call-disclosure";
import { usePageVisible } from "./use-page-visible";
import { LocalTime } from "./local-time";
import "./operator-console.css";
import { Tag, Working, type Tone } from "./presentation";
import { StreamingOutput } from "./streaming-output";

/**
 * The permission boundary, and what each setting actually does.
 *
 * The control used to be three words in a segmented pill with nothing saying
 * what any of them meant. "Bypass" was selected on a real application and
 * looked exactly like a view filter — the most consequential setting in the
 * product, styled as a preference. The words do not change; what changes is
 * that the current one states its consequence, because a reader should not
 * have to try a setting to find out what it does.
 */
const modes = [
  {
    id: "always-ask",
    label: "Always ask",
    means: "Every command waits for you.",
  },
  {
    id: "pi-decides",
    label: "Hallvi decides",
    means: "Hallvi decides when to ask for your approval.",
  },
  {
    id: "bypass",
    label: "Bypass",
    means: "Pi runs commands without asking.",
  },
] as const;

/** What a command's state is called, and how sure that state is. */
const states: Record<
  ExecutionRecord["status"],
  { tone: Tone; word: string } | null
> = {
  succeeded: { tone: "verified", word: "Completed" },
  failed: { tone: "failed", word: "Failed" },
  // Declining is a decision the product supports, not a thing that failed to
  // happen. The receipt says whose decision it was.
  declined: { tone: "absent", word: "You declined" },
  interrupted: { tone: "stale", word: "Interrupted" },
  "awaiting-approval": { tone: "stale", word: "Awaiting approval" },
  running: null,
};

async function request<T>(url: string, body?: unknown): Promise<T> {
  const response = await fetch(
    url,
    body === undefined
      ? undefined
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  const value = await response.json();
  if (!response.ok) throw new Error(value.error ?? "The request failed.");
  return value;
}
export function OperatorConsole({
  applicationId,
  chatId,
  main,
  settingsOnly = false,
  executionId,
  excludeIds = [],
  records,
}: {
  applicationId: string;
  chatId: string;
  main: boolean;
  settingsOnly?: boolean;
  executionId?: string;
  excludeIds?: string[];
  records?: ExecutionRecord[];
}) {
  const url = `/api/applications/${applicationId}/operator`;
  const pageVisible = usePageVisible();
  const conversationVisible = useContext(CallDetailsVisible);
  const suppliedRecords = records !== undefined;
  const excluded = new Set(excludeIds);
  const readUrl =
    settingsOnly || suppliedRecords ? `${url}?settingsOnly=1` : url;
  const [settings, setSettings] = useState<OperatorSettings | null>(null);
  const [executions, setExecutions] = useState<ExecutionRecord[]>([]);
  const [readError, setReadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const refresh = useCallback(async () => {
    try {
      const state = await request<{
        settings: OperatorSettings;
        executions?: ExecutionRecord[];
      }>(readUrl);
      setSettings(state.settings);
      if (state.executions) setExecutions(state.executions);
      setReadError(null);
    } catch (error) {
      // The write has already succeeded; a failed refresh is a read failure.
      setReadError((error as Error).message);
    }
  }, [readUrl]);
  useEffect(() => {
    if (
      !pageVisible ||
      !conversationVisible ||
      (suppliedRecords && !settingsOnly)
    )
      return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      // Fast while something is running or waiting on the owner, slow
      // otherwise. Polling every second at idle read every execution record
      // off disk 3,600 times an hour to learn that nothing had changed.
      let again = 10_000;
      try {
        const state = await request<{
          settings: OperatorSettings;
          executions?: ExecutionRecord[];
        }>(readUrl);
        if (alive) {
          setSettings(state.settings);
          if (state.executions) setExecutions(state.executions);
          setReadError(null);
        }
        if (
          state.executions?.some(
            (execution) =>
              execution.status === "running" ||
              execution.status === "awaiting-approval",
          )
        )
          again = 1000;
      } catch (error) {
        // A recovered observation says nothing about a failed or uncertain
        // settings/approval write. Keep those errors until another action.
        if (alive) setReadError((error as Error).message);
      }
      if (alive) timer = setTimeout(poll, again);
    }
    void poll();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [
    readUrl,
    suppliedRecords,
    settingsOnly,
    pageVisible,
    conversationVisible,
  ]);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("execution");
    if (!id) return;
    const card = document.getElementById(`execution-${id}`);
    if (card) {
      card.querySelector("details")?.setAttribute("open", "");
      card.scrollIntoView({ block: "center" });
    }
  }, [executions.length]);
  async function save(permissionMode: OperatorSettings["permissionMode"]) {
    setBusy("settings");
    setError(null);
    try {
      await request(url, { permissionMode });
      await refresh();
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(null);
    }
  }
  async function decide(id: string, approved: boolean) {
    setBusy(id);
    setError(null);
    try {
      await request(
        `/api/applications/${applicationId}/executions/${id}/decision`,
        { approved },
      );
      await refresh();
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(null);
    }
  }
  return (
    <div className="hv-operator-console">
      {settingsOnly && settings && (
        <>
          {main && (
            <div className="hv-mode">
              <button
                type="button"
                className="hv-mode-button"
                popoverTarget="hv-mode-menu"
                data-loud={settings.permissionMode === "bypass" || undefined}
                title={
                  modes.find((mode) => mode.id === settings.permissionMode)
                    ?.means
                }
                aria-label={`Permissions: ${
                  modes.find((mode) => mode.id === settings.permissionMode)
                    ?.label
                }. Change`}
              >
                {settings.permissionMode === "bypass" ? (
                  <Warning weight="fill" aria-hidden="true" />
                ) : (
                  <ShieldCheck aria-hidden="true" />
                )}
                {modes.find((mode) => mode.id === settings.permissionMode)
                  ?.label ?? "Permissions"}
                <CaretUpDown weight="bold" aria-hidden="true" />
              </button>
              <div
                id="hv-mode-menu"
                popover="auto"
                className="hv-mode-menu"
                role="radiogroup"
                aria-label="Permissions"
                onBeforeToggle={(event) => {
                  if (event.newState !== "open") return;
                  // Above the composer it belongs to, where there is room.
                  const menu = event.currentTarget;
                  const opener = menu.previousElementSibling;
                  const box = opener?.getBoundingClientRect();
                  if (!box) return;
                  const width = parseFloat(window.getComputedStyle(menu).width);
                  menu.style.left = `${Math.max(12, Math.min(box.left, window.innerWidth - width - 12))}px`;
                  menu.style.bottom = `${window.innerHeight - box.top + 6}px`;
                }}
              >
                {modes.map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    role="radio"
                    aria-checked={settings.permissionMode === mode.id}
                    disabled={busy !== null}
                    onClick={(event) => {
                      event.currentTarget
                        .closest<HTMLElement>("[popover]")
                        ?.hidePopover();
                      void save(mode.id);
                    }}
                  >
                    <strong>{mode.label}</strong>
                    <span>{mode.means}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}
      {!settingsOnly &&
        (records ?? executions)
          .filter(
            (item) =>
              item.chatId === chatId &&
              (!executionId || item.id === executionId) &&
              !excluded.has(item.id),
          )
          .map((item) => {
            const where = whereItRan(item);
            return (
              <article
                id={`execution-${item.id}`}
                key={item.id}
                className={`hv-execution ${item.status}`}
              >
                <header>
                  <strong>
                    {item.tool === "request_approval"
                      ? "Approval requested"
                      : (intentOf(item.input) ??
                        (item.tool === "server_bash"
                          ? "Run on server"
                          : item.tool))}
                  </strong>
                  {/* Which machine, said as a machine.
                    "on your server" was printed over `server_bash` and the
                    recorded target verbatim over everything else, so a
                    workspace container, a tunnel on this PC and a call to
                    Hetzner all arrived as prose a reader had to decode — and
                    the one thing that could break the application read like
                    the rest. "root@192.0.2.10:22" is a login string, not how
                    anyone refers to a machine; the address is the half a
                    person recognises and the whole of it stays on hover. */}
                  <span className="hv-execution-where" title={item.target}>
                    {where ? where.said : item.target}
                    {where?.detail && ` · ${where.detail}`}
                    {" · "}
                    <LocalTime value={item.createdAt} variant="compact" />
                  </span>
                  <span role="status" className="hv-execution-state">
                    {states[item.status] ? (
                      <Tag tone={states[item.status]!.tone}>
                        {states[item.status]!.word}
                      </Tag>
                    ) : item.tool === "server_bash" ? null : (
                      // A server command says Running in its own terminal
                      // bar; a second chip above it said the same thing twice.
                      <Working>Running</Working>
                    )}
                    {typeof item.exitCode === "number" && (
                      <em>exit {item.exitCode}</em>
                    )}
                  </span>
                </header>
                {item.tool === "server_bash" ? (
                  <StreamingOutput item={item} />
                ) : (
                  <ExecutionDetails item={item} />
                )}
                {item.status === "awaiting-approval" && main && (
                  <div className="hv-execution-actions">
                    <button
                      type="button"
                      className="hv-primary-button"
                      disabled={busy !== null}
                      onClick={() => void decide(item.id, true)}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      className="hv-secondary-button"
                      disabled={busy !== null}
                      onClick={() => void decide(item.id, false)}
                    >
                      Decline
                    </button>
                  </div>
                )}
              </article>
            );
          })}
      {(error || readError) && <p role="alert">{error || readError}</p>}
    </div>
  );
}

function ExecutionDetails({ item }: { item: ExecutionRecord }) {
  const [open, setOpen] = useDisclosure(
    disclosureKey("execution", item.applicationId, item.chatId, item.id),
    item.status === "awaiting-approval" || item.status === "running",
  );
  const { detail, error, loading, retry } = useCallDetail(
    item.applicationId,
    item.chatId,
    item.id,
    item.detailVersion,
    open,
  );
  const shown = detail?.execution ?? item;
  return (
    <details
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>
        {item.status === "awaiting-approval"
          ? "Review this action"
          : "Command and output"}
      </summary>
      {loading ? (
        <p role="status">Loading call details…</p>
      ) : error ? (
        <p role="alert">
          {error}{" "}
          <button type="button" onClick={retry}>
            Try again
          </button>
        </p>
      ) : (
        <>
          <pre>{plainText(shown.input)}</pre>
          {shown.output && <pre>{shown.output}</pre>}
        </>
      )}
    </details>
  );
}
