"use client";

// PROTOTYPE · claude/jobs-view-polish · throwaway.
// C · Cards. A job is its rhythm: each one a card that leads with the
// schedule in words, carries the command quietly under it, and ends in a
// run strip across its full width, like an uptime bar, oldest to newest.
// The last and next run sit at the strip's two ends. A card opens in place.

import { CaretDown } from "@phosphor-icons/react";
import { useState } from "react";

import { ago } from "../register";
import { Empty, Headline, RunList, Theirs } from "./bits";
import { draftFor, until, type JobsModel } from "./model";

export function VariantCards({ model }: { model: JobsModel }) {
  const { jobs, now } = model;
  const [open, setOpen] = useState<string | null>(
    jobs.find((job) => job.last?.outcome === "failed")?.name ?? null,
  );
  if (!jobs.length)
    return (
      <div className="jb-c">
        <Empty model={model} />
        <Theirs model={model} />
      </div>
    );

  return (
    <div className="jb-c">
      <Headline model={model} />
      {jobs.map((job) => {
        const isOpen = open === job.name;
        const runs = job.runs.slice(-30);
        const failed = job.last?.outcome === "failed";
        return (
          <article
            key={job.name}
            className="jb-c-card"
            data-failed={failed || undefined}
          >
            <button
              type="button"
              className="jb-c-head"
              aria-expanded={isOpen}
              onClick={() => setOpen(isOpen ? null : job.name)}
            >
              <span>
                <b>{job.words}</b>
                <span className="jb-c-name">{job.name}</span>
              </span>
              <CaretDown weight="bold" className="jb-c-caret" />
            </button>
            <code className="jb-c-command">{job.command}</code>
            <div
              className="jb-c-strip"
              aria-label={`${runs.length} recent runs`}
            >
              {Array.from(
                { length: Math.max(0, 30 - runs.length) },
                (_, index) => (
                  <i key={`empty-${index}`} data-outcome="none" />
                ),
              )}
              {runs.map((run) => (
                <i
                  key={run.id}
                  data-outcome={run.outcome}
                  title={`${run.outcome === "failed" ? "Failed" : "Succeeded"} · ${new Date(run.at).toLocaleString()}`}
                />
              ))}
            </div>
            <div className="jb-c-ends">
              <span data-outcome={job.last?.outcome}>
                {job.last
                  ? `${failed ? "Failed" : "Ran"} ${ago(job.last.at, now)}`
                  : "Not run yet"}
              </span>
              <span className="jb-muted">
                {job.paused
                  ? "Paused"
                  : `Next ${until(job.nextAt, now) ?? "not recorded"}`}
              </span>
            </div>
            {isOpen && (
              <div className="jb-c-open">
                <p className="jb-muted">
                  <span className="hv-rg-mono">{job.schedule}</span> ·{" "}
                  {job.timezone}
                  {job.file && (
                    <>
                      {" "}
                      · <span className="hv-rg-mono">{job.file}</span>
                    </>
                  )}
                </p>
                <RunList job={job} max={6} />
                <div className="jb-asks">
                  <button
                    type="button"
                    className="jb-ask"
                    onClick={() => model.onAsk(draftFor(job))}
                  >
                    {failed ? "Why did it fail?" : "What did it print?"}
                  </button>
                </div>
              </div>
            )}
          </article>
        );
      })}
      <Theirs model={model} />
    </div>
  );
}
