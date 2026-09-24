"use client";

// PROTOTYPE · claude/jobs-view-polish · throwaway.
// Small pieces the Jobs directions share. Layout is never shared.

import { ArrowRight } from "@phosphor-icons/react";

import { LocalTime } from "../local-time";
import { ago, duration } from "../register";
import { headline, type Job, type JobsModel, type Run } from "./model";

/** The page's one opening line. */
export function Headline({ model }: { model: JobsModel }) {
  const said = headline(model.jobs);
  return (
    <p className="jb-headline">
      <span className="jb-dot" data-tone={said.tone} />
      {said.text}
    </p>
  );
}

/** One tick per run, oldest to newest; the newest is a touch taller. */
export function Ticks({ runs, max = 14 }: { runs: Run[]; max?: number }) {
  const shown = runs.slice(-max);
  if (!shown.length) return <span className="jb-muted">no run on record</span>;
  return (
    <span className="jb-ticks" aria-label={`${shown.length} recent runs`}>
      {shown.map((run, index) => (
        <i
          key={run.id}
          data-outcome={run.outcome}
          data-last={index === shown.length - 1 || undefined}
          title={`${run.outcome === "failed" ? "Failed" : "Succeeded"} · ${new Date(run.at).toLocaleString()}`}
        />
      ))}
    </span>
  );
}

export function LastRun({ job, now }: { job: Job; now: number }) {
  if (job.paused) return <span className="jb-muted">paused</span>;
  if (!job.last) return <span className="jb-muted">not run yet</span>;
  return (
    <span className="jb-last" data-outcome={job.last.outcome}>
      {job.last.outcome === "failed" ? "Failed" : "Succeeded"}{" "}
      <span className="jb-muted">
        {ago(job.last.at, now)}
        {job.last.seconds ? ` · ${duration(job.last.seconds)}` : ""}
      </span>
    </span>
  );
}

/** The runs, newest first, as a quiet list. */
export function RunList({ job, max = 8 }: { job: Job; max?: number }) {
  const runs = [...job.runs].reverse().slice(0, max);
  if (!runs.length) return <p className="jb-muted">No run is on record yet.</p>;
  return (
    <ul className="jb-runs">
      {runs.map((run) => (
        <li key={run.id} data-outcome={run.outcome}>
          <span
            className="jb-dot"
            data-tone={run.outcome === "failed" ? "bad" : "good"}
          />
          <LocalTime value={run.at} variant="compact" />
          <span>{run.outcome === "failed" ? "Failed" : "Succeeded"}</span>
          <span className="jb-muted">
            {run.seconds ? duration(run.seconds) : ""}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Hallvi's own recurring work, as one quiet line that links to its page. */
export function Theirs({ model }: { model: JobsModel }) {
  if (!model.recurring.length) return null;
  return (
    <div className="jb-theirs">
      <span className="jb-theirs-label">Hallvi also runs</span>
      {model.recurring.map((item) => (
        <button
          key={item.id}
          type="button"
          className="jb-theirs-item"
          onClick={() => model.onOpenDestination(item.where)}
          title={item.detail}
        >
          <b>{item.title}</b>
          <span className="jb-muted">{item.words.toLowerCase()}</span>
          <ArrowRight weight="bold" />
        </button>
      ))}
    </div>
  );
}

export function Empty({ model }: { model: JobsModel }) {
  return (
    <div className="jb-empty">
      <p>Nothing of {model.name}’s runs on a schedule yet.</p>
      <button
        type="button"
        className="jb-button"
        onClick={() =>
          model.onAsk(
            `What does ${model.name} run on a schedule — cron jobs, timers, anything recurring — and did each one last succeed?`,
          )
        }
      >
        Ask Hallvi to look
      </button>
    </div>
  );
}
