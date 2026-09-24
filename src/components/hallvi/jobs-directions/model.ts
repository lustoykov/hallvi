"use client";

// PROTOTYPE · claude/jobs-view-polish · throwaway.
// Three directions for a more finished Jobs page, beside today's (Now), on
// the real route. The dev records hold no job, so two invented cases stand
// in: one job, modelled on a site's cron that pulls its latest videos, and
// three jobs with one whose last run failed. Switch with ?variant= and
// ?case= (see bar.tsx).

import type {
  JobLine,
  Recurring,
  SupplyView,
} from "../supply-prototype/supply-story";

export type CaseId = "record" | "one" | "several";

export const CASES: { id: CaseId; label: string; note: string }[] = [
  { id: "record", label: "Record", note: "The real record" },
  {
    id: "one",
    label: "One job",
    note: "Invented: one cron job, all runs fine",
  },
  {
    id: "several",
    label: "Three jobs",
    note: "Invented: three jobs, one failed its last run",
  },
];

export interface Run {
  id: string;
  outcome: "succeeded" | "failed";
  at: string;
  seconds: number | null;
}

/** A job with its own runs, oldest first, and where its schedule lives. */
export interface Job extends JobLine {
  runs: Run[];
  words: string;
  file: string | null;
}

export interface JobsModel {
  name: string;
  jobs: Job[];
  recurring: Recurring[];
  now: number;
  onAsk: (draft: string) => void;
  onOpenDestination: (where: Recurring["where"] | "cache") => void;
}

const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const pad = (n: string) => n.padStart(2, "0");

/**
 * The schedule in words. Describing a cron line is not computing a next
 * run: the next run stays whatever the record says.
 */
export function cronWords(schedule: string) {
  const parts = schedule.trim().split(/\s+/);
  if (parts.length !== 5) return schedule;
  const [minute, hour, day, month, weekday] = parts;
  const everyDay = day === "*" && month === "*";
  const n = (value: string) => /^\d+$/.test(value);
  if (/^\*\/\d+$/.test(minute) && hour === "*" && everyDay && weekday === "*")
    return `Every ${minute.slice(2)} minutes`;
  if (n(minute) && hour === "*" && everyDay && weekday === "*")
    return minute === "0" ? "Every hour" : `Every hour at :${pad(minute)}`;
  if (n(minute) && /^\*\/\d+$/.test(hour) && everyDay && weekday === "*")
    return `Every ${hour.slice(2)} hours`;
  if (n(minute) && n(hour) && everyDay && weekday === "*")
    return `Every day at ${pad(hour)}:${pad(minute)}`;
  if (n(minute) && n(hour) && everyDay && n(weekday))
    return `${DAYS[Number(weekday) % 7]}s at ${pad(hour)}:${pad(minute)}`;
  return schedule;
}

export function jobsOf(story: SupplyView): Job[] {
  return story.jobs.map((job) => ({
    ...job,
    words: cronWords(job.schedule),
    file: null,
    runs: story.runs
      .filter((run) => run.jobName === job.name)
      .map((run) => ({
        id: run.id,
        outcome:
          run.outcome === "failed"
            ? ("failed" as const)
            : ("succeeded" as const),
        at: run.at,
        seconds: null,
      }))
      .sort((a, b) => Date.parse(a.at) - Date.parse(b.at)),
  }));
}

/** `count` runs `every` apart, the newest `lastAgo` back; `failed` counts back. */
function history(
  now: number,
  prefix: string,
  lastAgo: number,
  every: number,
  count: number,
  seconds: number,
  failed: number[] = [],
): Run[] {
  return Array.from({ length: count }, (_, index) => {
    const back = count - 1 - index;
    return {
      id: `${prefix}-${index}`,
      at: new Date(now - lastAgo - back * every).toISOString(),
      outcome: failed.includes(back)
        ? ("failed" as const)
        : ("succeeded" as const),
      seconds: Math.max(1, seconds + ((index * 7) % 5) - 2),
    };
  });
}

const H = 3600_000;

export function invent(
  caseId: CaseId,
  story: SupplyView,
  now: number,
): { jobs: Job[]; recurring: Recurring[] } {
  if (caseId === "record")
    return { jobs: jobsOf(story), recurring: story.recurring };

  const iso = (fromNow: number) => new Date(now + fromNow).toISOString();
  const jobs: Job[] = [
    {
      name: "youtube-updater",
      command: "/opt/site/bin/update-youtube --publish",
      schedule: "0 */6 * * *",
      words: cronWords("0 */6 * * *"),
      timezone: "UTC",
      file: "/etc/cron.d/site-youtube",
      nextAt: iso(2 * H + 10 * 60_000),
      paused: false,
      runs: history(now, "yt", 3 * H + 50 * 60_000, 6 * H, 28, 14, [9]),
      last: null,
    },
  ];
  if (caseId === "several")
    jobs.push(
      {
        name: "sitemap",
        command:
          "node scripts/build-sitemap.mjs && cp dist/sitemap.xml /var/www/",
        schedule: "15 4 * * *",
        words: cronWords("15 4 * * *"),
        timezone: "UTC",
        file: "/etc/cron.d/site-sitemap",
        nextAt: iso(9 * H + 5 * 60_000),
        paused: false,
        runs: history(now, "sm", 14 * H + 50 * 60_000, 24 * H, 7, 6, [0]),
        last: null,
      },
      {
        name: "clean-tmp",
        command: "find /var/tmp/site -mtime +7 -delete",
        schedule: "30 2 * * 0",
        words: cronWords("30 2 * * 0"),
        timezone: "UTC",
        file: "/etc/cron.d/site-clean",
        nextAt: iso(2 * 24 * H + 7 * H),
        paused: false,
        runs: history(now, "ct", 4 * 24 * H + 16 * H, 7 * 24 * H, 4, 1),
        last: null,
      },
    );
  for (const job of jobs) {
    const last = job.runs.at(-1)!;
    job.last = { outcome: last.outcome, at: last.at, seconds: last.seconds };
  }
  const recurring: Recurring[] = [
    {
      id: "proto-backups",
      title: "Backups",
      words: "Every day at 03:00",
      detail: "A copy of the site and its database, kept for 14 days.",
      at: iso(-12 * 24 * H),
      where: "backups",
    },
  ];
  return { jobs, recurring };
}

/** "in 2 h", for a recorded next run. */
export function until(at: string | null, now: number) {
  if (!at) return null;
  const minutes = Math.round((Date.parse(at) - now) / 60_000);
  if (minutes < 1) return "any moment";
  if (minutes < 60) return `in ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `in ${hours} h`;
  return `in ${Math.round(hours / 24)} d`;
}

export function troubled(jobs: Job[]) {
  return jobs.filter((job) => job.last && job.last.outcome !== "succeeded");
}

export function draftFor(job: Job) {
  return job.last?.outcome === "failed"
    ? `The last run of ${job.name} failed. What did it print, and what would make it pass?`
    : `Show me the last few runs of ${job.name} and what each printed.`;
}

/** The one line every direction opens with. */
export function headline(jobs: Job[]) {
  const bad = troubled(jobs);
  if (bad.length === 1)
    return { tone: "bad", text: `${bad[0].name} failed its last run` } as const;
  if (bad.length > 1)
    return {
      tone: "bad",
      text: `${bad.length} jobs failed their last run`,
    } as const;
  const ran = jobs.filter((job) => job.last).length;
  return {
    tone: "good",
    text:
      jobs.length === 1
        ? ran
          ? "1 scheduled job · its last run succeeded"
          : "1 scheduled job · not run yet"
        : `${jobs.length} scheduled jobs · ${ran === jobs.length ? "every last run succeeded" : `${ran} have run`}`,
  } as const;
}
