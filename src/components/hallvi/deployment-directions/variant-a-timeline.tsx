"use client";

// PROTOTYPE · claude/deployment-view-redesign · throwaway.
// A · Timeline. One sentence says what runs; every release, the one in
// flight included, is a stop on a single hairline. No strip, no table, no
// cards. A stop opens in place: the steps as a checklist, and a step opens
// onto what it printed, right under it.

import { CaretRight } from "@phosphor-icons/react";
import { useState } from "react";

import { LocalTime } from "../local-time";
import { ago, duration } from "../register";
import { AskButton, Log, ModeMenu, OpenApp, Spinner, StepIcon } from "./bits";
import { hostOf, inFlight, type Model, type Row } from "./model";

function Steps({ row }: { row: Row }) {
  const lead =
    row.steps.find((one) => one.outcome === "failed") ??
    row.steps.find((one) => one.outcome === "running");
  const [open, setOpen] = useState<string | null>(lead?.id ?? null);
  if (!row.steps.length)
    return <p className="dd-muted">No command is linked to this release.</p>;
  return (
    <ul className="dd-a-steps">
      {row.steps.map((step) => (
        <li key={step.id} data-open={open === step.id || undefined}>
          <button
            type="button"
            onClick={() => setOpen(open === step.id ? null : step.id)}
          >
            <StepIcon status={step.outcome} />
            <span>{step.title}</span>
            <span className="dd-num">
              {step.seconds !== null ? duration(step.seconds) : ""}
            </span>
          </button>
          {open === step.id && (
            <Log command={step.command} output={step.output} />
          )}
        </li>
      ))}
    </ul>
  );
}

export function VariantTimeline({ model }: { model: Model }) {
  const { view, rows, now } = model;
  const flight = inFlight(model);
  const failedAfter =
    view.latest && view.running && view.latest.id !== view.running.id
      ? view.latest
      : null;
  const [open, setOpen] = useState<string | null>(failedAfter?.id ?? null);
  const running = view.running;

  return (
    <div className="dd-a">
      <div className="dd-a-status">
        <div>
          <p className="dd-a-say">
            {running ? (
              <>
                <span className="dd-dot" data-tone="good" />
                Running <code>{running.short}</code>
                <span className="dd-muted">
                  {" "}
                  · since {ago(running.at, now).replace(" ago", "")}
                </span>
              </>
            ) : (
              "Nothing is running yet."
            )}
          </p>
          {failedAfter && (
            <p className="dd-a-limit">
              The update to <code>{failedAfter.short}</code> failed{" "}
              {ago(failedAfter.at, now)}. The release before it is still
              serving.
            </p>
          )}
          {flight && (
            <p className="dd-a-flight">
              <Spinner /> Deploying <code>{flight.commit.slice(0, 7)}</code> ·{" "}
              {flight.title} · started {ago(flight.startedAt, now)}
            </p>
          )}
          <p className="dd-a-sub">
            <ModeMenu model={model} />
          </p>
        </div>
        <OpenApp model={model} withAddress />
      </div>

      <ol className="dd-a-line">
        {flight && (
          <li data-tone="working">
            <div className="dd-a-stop">
              <span className="dd-a-node" />
              <code>{flight.commit.slice(0, 7)}</code>
              <span className="dd-a-what">{flight.title}</span>
              <span className="dd-a-meta">deploying…</span>
            </div>
          </li>
        )}
        {rows.map((row) => {
          const isOpen = open === row.id;
          return (
            <li
              key={row.id}
              data-tone={row.tone}
              data-open={isOpen || undefined}
            >
              <button
                type="button"
                className="dd-a-stop"
                onClick={() => setOpen(isOpen ? null : row.id)}
                aria-expanded={isOpen}
              >
                <span className="dd-a-node" />
                <code>{row.short}</code>
                <span className="dd-a-what">
                  {row.changes[0] ?? "No change recorded"}
                </span>
                <span className="dd-a-meta">
                  {row.serving
                    ? "live"
                    : row.outcome === "failed"
                      ? "failed"
                      : row.outcome === "attempted"
                        ? "not established"
                        : ""}
                  {row.seconds !== null && <> · {duration(row.seconds)}</>} ·{" "}
                  {ago(row.at, now)}
                </span>
                <CaretRight className="dd-a-caret" weight="bold" />
              </button>
              {isOpen && (
                <div className="dd-a-body">
                  {row.note && <p>{row.note}</p>}
                  <Steps row={row} />
                  {(row.changes.length > 1 || row.checks.length > 0) && (
                    <div className="dd-a-lists">
                      {row.changes.length > 1 && (
                        <ul>
                          {row.changes.map((change) => (
                            <li key={change}>{change}</li>
                          ))}
                        </ul>
                      )}
                      {row.checks.length > 0 && (
                        <ul className="dd-a-checks">
                          {row.checks.map((check) => (
                            <li
                              key={check.label}
                              data-pass={check.passed || undefined}
                            >
                              {check.label}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                  <p className="dd-a-facts">
                    <code>{row.revision.slice(0, 12)}</code>
                    {row.image && (
                      <>
                        {" · "}
                        <code>{row.image}</code>
                      </>
                    )}
                    {" · "}
                    {hostOf(row.server)} ·{" "}
                    <LocalTime value={row.at} variant="compact" />
                  </p>
                  <div className="dd-asks">
                    {row.outcome === "failed" ? (
                      <AskButton
                        model={model}
                        prompt={`The release of ${row.short} failed. What went wrong, and what would make it go through?`}
                      >
                        Why did it fail?
                      </AskButton>
                    ) : (
                      <AskButton
                        model={model}
                        prompt={`What exactly changed between ${row.short} and the release before it?`}
                      >
                        What changed here?
                      </AskButton>
                    )}
                    {row.serving &&
                      rows.some(
                        (one) => !one.serving && one.outcome === "deployed",
                      ) && (
                        <AskButton
                          model={model}
                          prompt={`What would rolling back from ${row.short} to the release before it actually change?`}
                        >
                          Roll back?
                        </AskButton>
                      )}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
