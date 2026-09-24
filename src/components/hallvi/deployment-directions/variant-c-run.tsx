"use client";

// PROTOTYPE · claude/deployment-view-redesign · throwaway.
// C · Run page. One release at a time, read like a CI run: pick a release
// from a row of tabs (newest first, the live one marked), and the page is
// that release — its headline, Pi's note, the steps as a log where each
// step unfolds its command and output, then what changed and what was
// checked. Nothing to scan across; everything to read down.

import { CaretRight } from "@phosphor-icons/react";
import { useState } from "react";

import { LocalTime } from "../local-time";
import { ago, duration } from "../register";
import { AskButton, Log, ModeMenu, OpenApp, Spinner, StepIcon } from "./bits";
import { hostOf, inFlight, type Model, type Row } from "./model";

function Run({ row, model }: { row: Row; model: Model }) {
  const lead =
    row.steps.find((one) => one.outcome === "failed") ??
    row.steps.find((one) => one.outcome === "running");
  const [open, setOpen] = useState<Set<string>>(new Set(lead ? [lead.id] : []));
  const toggle = (id: string) => {
    const next = new Set(open);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setOpen(next);
  };
  return (
    <article className="dd-c-run" key={row.id}>
      <h2>{row.changes[0] ?? `Release ${row.short}`}</h2>
      <p className="dd-c-meta">
        <span className="dd-c-word" data-tone={row.tone}>
          {row.word}
        </span>
        <code>{row.revision.slice(0, 12)}</code>
        {row.image && <code>{row.image}</code>}
        <span>{hostOf(row.server)}</span>
        <LocalTime value={row.at} variant="compact" />
        {row.seconds !== null && <span>took {duration(row.seconds)}</span>}
      </p>
      {row.note && <p className="dd-c-note">{row.note}</p>}

      <section className="dd-c-steps" aria-label="Steps">
        {row.steps.length ? (
          row.steps.map((step) => (
            <div key={step.id} data-open={open.has(step.id) || undefined}>
              <button type="button" onClick={() => toggle(step.id)}>
                <CaretRight weight="bold" className="dd-c-caret" />
                <StepIcon status={step.outcome} />
                <span>{step.title}</span>
                <span className="dd-num">
                  {step.seconds !== null ? duration(step.seconds) : ""}
                </span>
              </button>
              {open.has(step.id) && (
                <Log command={step.command} output={step.output} />
              )}
            </div>
          ))
        ) : (
          <p className="dd-muted">No command is linked to this release.</p>
        )}
      </section>

      <div className="dd-c-lists">
        <div>
          <h3>What changed</h3>
          <ul>
            {row.changes.map((change) => (
              <li key={change}>{change}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3>What was checked</h3>
          {row.checks.length ? (
            <ul className="dd-c-checks">
              {row.checks.map((check) => (
                <li key={check.label} data-pass={check.passed || undefined}>
                  {check.label}
                </li>
              ))}
            </ul>
          ) : (
            <p className="dd-muted">Nothing was checked.</p>
          )}
        </div>
      </div>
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
      </div>
    </article>
  );
}

export function VariantRun({ model }: { model: Model }) {
  const { view, rows, now } = model;
  const flight = inFlight(model);
  const first =
    view.latest && view.running && view.latest.id !== view.running.id
      ? view.latest.id
      : (view.running?.id ?? rows[0]?.id ?? null);
  const [picked, setPicked] = useState<string | null>(first);
  const row = rows.find((one) => one.id === picked) ?? null;

  return (
    <div className="dd-c">
      <div className="dd-c-top">
        <span className="dd-c-now">
          {view.running ? (
            <>
              <span className="dd-dot" data-tone="good" /> Running{" "}
              <code>{view.running.short}</code>
            </>
          ) : (
            "Nothing is running"
          )}
          <span className="dd-muted">·</span>
          <ModeMenu model={model} />
        </span>
        <OpenApp model={model} withAddress quiet />
      </div>
      <nav className="dd-c-tabs" aria-label="Releases">
        {flight && (
          <span className="dd-c-tab" data-tone="working">
            <Spinner />
            <code>{flight.commit.slice(0, 7)}</code>
            <small>deploying · {ago(flight.startedAt, now)}</small>
          </span>
        )}
        {rows.map((one) => (
          <button
            key={one.id}
            type="button"
            className="dd-c-tab"
            data-tone={one.tone}
            aria-selected={one.id === picked}
            onClick={() => setPicked(one.id)}
          >
            <span className="dd-dot" data-tone={one.tone} />
            <code>{one.short}</code>
            <small>
              {one.serving ? "live" : one.word} · {ago(one.at, now)}
            </small>
          </button>
        ))}
      </nav>
      {row ? (
        <Run row={row} model={model} key={row.id} />
      ) : (
        <p className="dd-muted">Nothing has been released yet.</p>
      )}
    </div>
  );
}
