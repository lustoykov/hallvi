"use client";

// PROTOTYPE · claude/deployment-view-redesign · throwaway.
// B · Live card. The release that serves is the page: one card with what
// shipped, what was checked, how to open it, and how it deploys. Its steps
// run left to right as a pipeline; a step opens its output under the
// pipeline. Everything older is a short "Earlier" list underneath. Anything
// that needs reading (a failed update, a deploy in flight) is one line above
// the card, never a second card.

import { CaretDown, CaretRight, Check, X } from "@phosphor-icons/react";
import { useState } from "react";

import { ago, duration } from "../register";
import { AskButton, Log, ModeMenu, OpenApp, Spinner, StepIcon } from "./bits";
import { hostOf, inFlight, type Model, type Row } from "./model";

function Pipeline({ row }: { row: Row }) {
  const lead =
    row.steps.find((one) => one.outcome === "failed") ??
    row.steps.find((one) => one.outcome === "running");
  const [picked, setPicked] = useState<string | null>(lead?.id ?? null);
  const step = row.steps.find((one) => one.id === picked);
  if (!row.steps.length)
    return <p className="dd-muted">No command is linked to this release.</p>;
  return (
    <div className="dd-b-pipe">
      <ol>
        {row.steps.map((one) => (
          <li key={one.id}>
            <button
              type="button"
              data-tone={one.outcome}
              aria-pressed={picked === one.id}
              onClick={() => setPicked(picked === one.id ? null : one.id)}
            >
              <StepIcon status={one.outcome} />
              <span>{one.title}</span>
              {one.seconds !== null && (
                <small className="dd-num">{duration(one.seconds)}</small>
              )}
            </button>
          </li>
        ))}
      </ol>
      {step && <Log command={step.command} output={step.output} />}
    </div>
  );
}

function Checks({ row }: { row: Row }) {
  if (!row.checks.length) return null;
  return (
    <ul className="dd-b-checks">
      {row.checks.map((check) => (
        <li key={check.label} data-pass={check.passed || undefined}>
          {check.passed ? <Check weight="bold" /> : <X weight="bold" />}
          {check.label}
        </li>
      ))}
    </ul>
  );
}

export function VariantLive({ model }: { model: Model }) {
  const { view, rows, now } = model;
  const flight = inFlight(model);
  const live = rows.find((row) => row.serving) ?? null;
  const failed =
    view.latest && view.running && view.latest.id !== view.running.id
      ? (rows.find((row) => row.id === view.latest!.id) ?? null)
      : null;
  const earlier = rows.filter((row) => row !== live && row !== failed);
  const [showFailed, setShowFailed] = useState(true);
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div className="dd-b">
      {flight && (
        <div className="dd-b-line" data-tone="working">
          <Spinner />
          <span>
            Deploying <code>{flight.commit.slice(0, 7)}</code> · {flight.title}
          </span>
          <small>started {ago(flight.startedAt, now)}</small>
        </div>
      )}
      {failed && (
        <div className="dd-b-failed">
          <button
            type="button"
            className="dd-b-line"
            data-tone="bad"
            aria-expanded={showFailed}
            onClick={() => setShowFailed(!showFailed)}
          >
            <X weight="bold" className="dd-icon" data-tone="bad" />
            <span>
              The update to <code>{failed.short}</code> failed. The release
              below is still serving.
            </span>
            <small>{ago(failed.at, now)}</small>
            <CaretDown weight="bold" className="dd-b-caret" />
          </button>
          {showFailed && (
            <div className="dd-b-failed-body">
              {failed.note && <p>{failed.note}</p>}
              <Pipeline row={failed} />
              <div className="dd-asks">
                <AskButton
                  model={model}
                  prompt={`The release of ${failed.short} failed. What went wrong, and what would make it go through?`}
                >
                  Why did it fail?
                </AskButton>
              </div>
            </div>
          )}
        </div>
      )}

      {live ? (
        <article className="dd-b-card">
          <header>
            <div>
              <span className="dd-b-live">
                <span className="dd-dot" data-tone="good" /> Live
              </span>
              <h2>{live.changes[0] ?? `Release ${live.short}`}</h2>
              <p className="dd-b-meta">
                <code>{live.short}</code>
                {live.image && (
                  <>
                    {" · "}
                    <code>{live.image}</code>
                  </>
                )}{" "}
                · {hostOf(live.server)} · deployed {ago(live.at, now)}
                {live.seconds !== null && <> in {duration(live.seconds)}</>}
              </p>
            </div>
            <OpenApp model={model} />
          </header>
          <Checks row={live} />
          <Pipeline row={live} />
          <footer>
            <ModeMenu model={model} />
            <AskButton
              model={model}
              prompt={`What exactly changed between ${live.short} and the release before it?`}
            >
              What changed here?
            </AskButton>
          </footer>
        </article>
      ) : (
        <article className="dd-b-card">
          <header>
            <div>
              <h2>Nothing is running yet</h2>
            </div>
          </header>
        </article>
      )}

      {earlier.length > 0 && (
        <section className="dd-b-earlier">
          <h3>Earlier</h3>
          <ul>
            {earlier.map((row) => {
              const isOpen = open === row.id;
              return (
                <li key={row.id} data-open={isOpen || undefined}>
                  <button
                    type="button"
                    onClick={() => setOpen(isOpen ? null : row.id)}
                    aria-expanded={isOpen}
                  >
                    <CaretRight weight="bold" className="dd-b-caret" />
                    <code>{row.short}</code>
                    <span className="dd-b-what">
                      {row.changes[0] ?? "No change recorded"}
                    </span>
                    <small>{ago(row.at, now)}</small>
                  </button>
                  {isOpen && (
                    <div className="dd-b-earlier-body">
                      {row.note && <p>{row.note}</p>}
                      <Checks row={row} />
                      <Pipeline row={row} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
