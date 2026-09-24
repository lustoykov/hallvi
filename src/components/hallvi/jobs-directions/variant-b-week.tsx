"use client";

// PROTOTYPE · claude/jobs-view-polish · throwaway.
// B · Week. The last seven days as one picture: a lane per job, each run a
// dot where it happened (red where it failed), a hairline for now, and the
// recorded next run as a hollow dot past it. Nothing between is computed
// from the schedule. Picking a lane opens that job underneath the chart.

import { useState } from "react";

import { Empty, Headline, LastRun, RunList, Theirs } from "./bits";
import { draftFor, until, type JobsModel } from "./model";

const DAY = 24 * 3600_000;
const PAST = 7 * DAY;
const AHEAD = 1.5 * DAY;

export function VariantWeek({ model }: { model: JobsModel }) {
  const { jobs, now } = model;
  const bad = jobs.find((job) => job.last?.outcome === "failed");
  const [open, setOpen] = useState<string | null>(
    bad?.name ?? jobs[0]?.name ?? null,
  );
  if (!jobs.length)
    return (
      <div className="jb-b">
        <Empty model={model} />
        <Theirs model={model} />
      </div>
    );

  const start = now - PAST;
  const span = PAST + AHEAD;
  const x = (at: number) => `${(((at - start) / span) * 100).toFixed(3)}%`;
  const days = Array.from({ length: 8 }, (_, index) => {
    const date = new Date(now - (7 - index) * DAY);
    date.setHours(0, 0, 0, 0);
    return date;
  }).filter((date) => date.getTime() > start);
  const job = jobs.find((one) => one.name === open) ?? null;

  return (
    <div className="jb-b">
      <Headline model={model} />
      <div className="jb-b-chart">
        <div className="jb-b-axis">
          {days.map((date) => (
            <span key={date.toISOString()} style={{ left: x(date.getTime()) }}>
              {date.toLocaleDateString(undefined, { weekday: "short" })}
            </span>
          ))}
          <span className="jb-b-now-label" style={{ left: x(now) }}>
            now
          </span>
        </div>
        {jobs.map((one) => (
          <button
            key={one.name}
            type="button"
            className="jb-b-lane"
            aria-pressed={open === one.name}
            onClick={() => setOpen(open === one.name ? null : one.name)}
          >
            <span className="jb-b-name">
              <b>{one.name}</b>
              <small>{one.words}</small>
            </span>
            <span className="jb-b-track">
              {days.map((date) => (
                <i
                  key={date.toISOString()}
                  className="jb-b-grid"
                  style={{ left: x(date.getTime()) }}
                />
              ))}
              <i className="jb-b-now" style={{ left: x(now) }} />
              {one.runs
                .filter((run) => Date.parse(run.at) >= start)
                .map((run) => (
                  <i
                    key={run.id}
                    className="jb-b-run"
                    data-outcome={run.outcome}
                    style={{ left: x(Date.parse(run.at)) }}
                    title={`${run.outcome === "failed" ? "Failed" : "Succeeded"} · ${new Date(run.at).toLocaleString()}`}
                  />
                ))}
              {one.nextAt && Date.parse(one.nextAt) < now + AHEAD && (
                <i
                  className="jb-b-next"
                  style={{ left: x(Date.parse(one.nextAt)) }}
                  title={`Next run ${new Date(one.nextAt).toLocaleString()}`}
                />
              )}
            </span>
          </button>
        ))}
      </div>

      {job && (
        <section className="jb-b-open">
          <header>
            <b>{job.name}</b>
            <LastRun job={job} now={now} />
            <span className="jb-muted">
              {job.paused
                ? "paused"
                : `next ${until(job.nextAt, now) ?? "not recorded"}`}
            </span>
          </header>
          <code className="jb-command">{job.command}</code>
          <p className="jb-b-where">
            <span className="hv-rg-mono">{job.schedule}</span> · {job.timezone}
            {job.file && (
              <>
                {" "}
                · <span className="hv-rg-mono">{job.file}</span>
              </>
            )}
          </p>
          <RunList job={job} max={5} />
          <div className="jb-asks">
            <button
              type="button"
              className="jb-ask"
              onClick={() => model.onAsk(draftFor(job))}
            >
              {job.last?.outcome === "failed"
                ? "Why did it fail?"
                : "What did it print?"}
            </button>
          </div>
        </section>
      )}
      <Theirs model={model} />
    </div>
  );
}
