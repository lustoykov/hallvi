"use client";

// PROTOTYPE · claude/deployment-view-redesign · throwaway.
// Small pieces the three directions share. Layout is never shared.

import {
  ArrowSquareOut,
  CaretDown,
  Check,
  Circle,
  SpinnerGap,
  X,
} from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";

import type { ExecutionRecord } from "@/server/operator-execution";

import type { Model } from "./model";

export function StepIcon({ status }: { status: ExecutionRecord["status"] }) {
  if (status === "succeeded")
    return <Check className="dd-icon" data-tone="good" weight="bold" />;
  if (status === "failed")
    return <X className="dd-icon" data-tone="bad" weight="bold" />;
  if (status === "running")
    return <SpinnerGap className="dd-icon dd-spin" data-tone="working" />;
  return <Circle className="dd-icon" data-tone="idle" weight="bold" />;
}

export function Spinner() {
  return <SpinnerGap className="dd-icon dd-spin" data-tone="working" />;
}

/** The one action the page owes: open the application. */
export function OpenApp({
  model,
  withAddress = false,
  quiet = false,
}: {
  model: Model;
  withAddress?: boolean;
  quiet?: boolean;
}) {
  const { access } = model.view;
  if (!access) return null;
  const closed = access.localOnly && model.reachable === "closed";
  if (closed && model.onReopen)
    return (
      <button type="button" className="dd-button" onClick={model.onReopen}>
        Open the connection again
      </button>
    );
  return (
    <span className="dd-open">
      {withAddress && (
        <span className="dd-address">
          {access.url.replace(/^https?:\/\//, "")}
        </span>
      )}
      <a
        className={quiet ? "dd-button" : "hv-primary-button dd-primary"}
        href={access.url}
        target="_blank"
        rel="noreferrer"
      >
        Open app <ArrowSquareOut weight="bold" />
      </a>
    </span>
  );
}

/**
 * How it deploys, as a compact menu. Stubbed: the prototype never saves.
 */
export function ModeMenu({ model }: { model: Model }) {
  const [open, setOpen] = useState(false);
  const [auto, setAuto] = useState(model.deployment?.mode === "automatic");
  const branch = model.deployment?.branch ?? "main";
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [open]);
  const words = auto
    ? `Deploys every push to ${branch}`
    : "Deploys when you ask";
  return (
    <span className="dd-mode" ref={ref}>
      <button
        type="button"
        className="dd-mode-trigger"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {words}
        <CaretDown weight="bold" />
      </button>
      {open && (
        <span className="dd-mode-menu" role="menu">
          <button
            type="button"
            role="menuitemradio"
            aria-checked={!auto}
            onClick={() => {
              setAuto(false);
              setOpen(false);
            }}
          >
            <b>When I ask</b>
            <small>Hallvi deploys only when you say so.</small>
          </button>
          <button
            type="button"
            role="menuitemradio"
            aria-checked={auto}
            onClick={() => {
              setAuto(true);
              setOpen(false);
            }}
          >
            <b>Every push to {branch}</b>
            <small>
              Checked once a minute. A failed commit is never retried.
            </small>
          </button>
        </span>
      )}
    </span>
  );
}

export function AskButton({
  model,
  prompt,
  children,
}: {
  model: Model;
  prompt: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className="dd-ask"
      onClick={() => model.onAsk(prompt)}
    >
      {children}
    </button>
  );
}

/** Output, on a light surface. */
export function Log({ command, output }: { command: string; output: string }) {
  const lines = (output || "It printed nothing.")
    .replace(/\n$/, "")
    .split("\n");
  return (
    <div className="dd-log">
      <code className="dd-log-command">$ {command}</code>
      <pre>
        {lines.map((line, index) => (
          <span key={index}>
            <i>{index + 1}</i>
            {line}
            {"\n"}
          </span>
        ))}
      </pre>
    </div>
  );
}
