"use client";

// PROTOTYPE · claude/jobs-view-polish · throwaway.
// A · Register. Jobs as the inventory pages already draw things: one line
// that says how they are doing, one table with the columns a job deserves
// (its schedule in words, its recent runs as ticks, the last run, the
// recorded next one), rows that open in place onto the command, where the
// schedule lives and the runs. Hallvi's own recurring work is one quiet line
// underneath.

import {
  Ask,
  Facts,
  Name,
  Num,
  Opened,
  Register,
  type Column,
} from "../register";
import { Empty, Headline, LastRun, RunList, Theirs, Ticks } from "./bits";
import { draftFor, until, type Job, type JobsModel } from "./model";

export function VariantRegister({ model }: { model: JobsModel }) {
  const { jobs, now } = model;
  if (!jobs.length)
    return (
      <div className="jb-a">
        <Empty model={model} />
        <Theirs model={model} />
      </div>
    );

  const columns: Column<Job & { id: string }>[] = [
    {
      key: "job",
      head: "Job",
      cell: (job) => <Name title={job.name} note={job.words} mono />,
    },
    {
      key: "runs",
      head: "Recent runs",
      width: 190,
      cell: (job) => <Ticks runs={job.runs} />,
    },
    {
      key: "last",
      head: "Last run",
      width: 200,
      cell: (job) => <LastRun job={job} now={now} />,
    },
    {
      key: "next",
      head: "Next",
      width: 96,
      align: "end",
      cell: (job) => (
        <Num>
          {job.paused ? "paused" : (until(job.nextAt, now) ?? "not recorded")}
        </Num>
      ),
    },
  ];

  return (
    <div className="jb-a">
      <Headline model={model} />
      <Register
        rows={jobs.map((job) => ({ ...job, id: job.name }))}
        columns={columns}
        label={(job) => job.name}
        tone={(job) => (job.last?.outcome === "failed" ? "bad" : undefined)}
        defaultOpen={
          jobs.find((job) => job.last?.outcome === "failed")?.name ?? null
        }
        detail={(job) => (
          <Opened
            asks={
              <Ask
                onAsk={model.onAsk}
                tone={job.last?.outcome === "failed" ? "bad" : "plain"}
                prompt={draftFor(job)}
              >
                {job.last?.outcome === "failed"
                  ? "Why did it fail?"
                  : "What did it print?"}
              </Ask>
            }
          >
            <code className="jb-command">{job.command}</code>
            <div className="jb-a-split">
              <Facts
                items={[
                  {
                    label: "Schedule",
                    value: <span className="hv-rg-mono">{job.schedule}</span>,
                  },
                  { label: "Timezone", value: job.timezone },
                  ...(job.file
                    ? [
                        {
                          label: "Defined in",
                          value: <span className="hv-rg-mono">{job.file}</span>,
                        },
                      ]
                    : []),
                ]}
              />
              <RunList job={job} />
            </div>
          </Opened>
        )}
      />
      <Theirs model={model} />
    </div>
  );
}
