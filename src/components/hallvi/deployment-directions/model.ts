"use client";

// PROTOTYPE · claude/deployment-view-redesign · throwaway.
// Three directions for a simpler Deployment page, on the real records, plus
// two invented cases so each direction can be judged on the hard states: an
// update that failed while the older release still serves, and a deployment
// in flight. Switch with ?variant= and ?case= (see bar.tsx).

import type { ExecutionRecord } from "@/server/operator-execution";
import type { DeploymentStatus } from "@/server/deployment-automation";
import type { SavedInformation } from "@/server/operator-data";

import type { Tone } from "../register";
import {
  releasesFromRecords,
  workFor,
  type Release,
  type ReleaseStep,
  type ReleaseView,
} from "../release-records";
import type { Reachability } from "../deployment-prototype/page-head";

export type CaseId = "record" | "failed" | "deploying";

export const CASES: { id: CaseId; label: string; note: string }[] = [
  { id: "record", label: "Record", note: "The real record" },
  {
    id: "failed",
    label: "Update failed",
    note: "Invented: a newer release failed, the older one still serves",
  },
  {
    id: "deploying",
    label: "Deploying",
    note: "Invented: a push is being deployed right now",
  },
];

export interface Row extends Release {
  steps: ReleaseStep[];
  serving: boolean;
  /** A release that holds can still contain a command that failed. */
  broke: boolean;
  word: string;
  tone: Tone;
  seconds: number | null;
}

export interface Model {
  /** The records and executions the case draws on, invented ones included. */
  records: SavedInformation[];
  executions: ExecutionRecord[];
  view: ReleaseView;
  rows: Row[];
  deployment: DeploymentStatus | null;
  repositoryUrl: string;
  applicationName: string;
  now: number;
  reachable: Reachability;
  onReopen?: () => void;
  onAsk: (draft: string) => void;
}

export const STEP_TONE: Record<ExecutionRecord["status"], Tone> = {
  "awaiting-approval": "warn",
  running: "working",
  succeeded: "good",
  failed: "bad",
  declined: "idle",
  interrupted: "warn",
};

export function rowsOf(
  view: ReleaseView,
  records: SavedInformation[],
  executions: ExecutionRecord[],
): Row[] {
  return view.all.map((release) => {
    const steps = workFor(release, records, executions);
    const serving = release.id === view.running?.id;
    const timed = steps.filter((step) => step.seconds !== null);
    return {
      ...release,
      // The digest is for matching, not reading; the tag says what it is.
      image: release.image?.split("@")[0] ?? null,
      steps,
      serving,
      broke: steps.some(
        (step) => step.outcome === "failed" || step.outcome === "interrupted",
      ),
      word:
        release.outcome === "failed"
          ? "failed"
          : release.outcome === "attempted"
            ? "not established"
            : serving
              ? "live"
              : "superseded",
      tone:
        release.outcome === "failed"
          ? "bad"
          : release.outcome === "attempted"
            ? "warn"
            : serving
              ? "good"
              : "idle",
      seconds: timed.length
        ? timed.reduce((sum, step) => sum + step.seconds!, 0)
        : null,
    };
  });
}

export function buildModel(input: {
  caseId: CaseId;
  records: SavedInformation[];
  executions: ExecutionRecord[];
  deployment: DeploymentStatus | null;
  repositoryUrl: string;
  applicationName: string;
  now: number;
  reachable: Reachability;
  onReopen?: () => void;
  onAsk: (draft: string) => void;
}): Model {
  let { records, executions, deployment } = input;
  const base = releasesFromRecords(records, "");
  const { now } = input;
  const iso = (msAgo: number) => new Date(now - msAgo).toISOString();
  const exec = (
    id: string,
    intent: string,
    command: string,
    status: ExecutionRecord["status"],
    start: number,
    seconds: number,
    output: string,
  ): ExecutionRecord => ({
    id,
    applicationId: "",
    chatId: "",
    runId: "proto",
    tool: "server_bash",
    target: "",
    input: JSON.stringify({ intent, command }),
    mode: "ask" as ExecutionRecord["mode"],
    status,
    output,
    createdAt: iso(start),
    finishedAt: iso(start - seconds * 1000),
  });

  if (input.caseId === "failed" && base.running) {
    const source = records.find((one) => one.id === base.running!.id)!;
    const content = source.presentation!.content as Extract<
      NonNullable<NonNullable<SavedInformation["presentation"]>["content"]>,
      { kind: "deployment" }
    >;
    records = [
      ...records,
      {
        ...source,
        id: "proto-failed-release",
        title: "Update to 9f3e2a1 failed",
        body: "The new container exited on start: its migration could not open the database file, so the previous container was left running.",
        establishedAt: iso(2 * 3600_000),
        createdAt: iso(2 * 3600_000),
        evidence: [
          { type: "execution", id: "proto-e1" },
          { type: "execution", id: "proto-e2" },
          { type: "execution", id: "proto-e3" },
        ],
        presentation: {
          ...source.presentation!,
          status: "failed",
          checks: [
            {
              key: "deployed-health",
              label: "Deployed container became healthy",
              status: "failed",
              claim: "liveness",
              basis: "observed",
            },
          ],
          content: {
            ...content,
            revision: "9f3e2a1c0de4b6a8f00112233445566778899aab",
            changes: ["Moved to the 2.0.1 image with its new data migration"],
          },
        },
      } as SavedInformation,
    ];
    executions = [
      ...executions,
      exec(
        "proto-e1",
        "Pull the new image",
        "docker compose pull uptime-kuma",
        "succeeded",
        2 * 3600_000 + 60_000,
        14,
        "uptime-kuma Pulling\nuptime-kuma Pulled\n",
      ),
      exec(
        "proto-e2",
        "Replace the container",
        "docker compose up -d uptime-kuma",
        "succeeded",
        2 * 3600_000 + 40_000,
        9,
        "Container uptime-kuma  Recreate\nContainer uptime-kuma  Started\n",
      ),
      exec(
        "proto-e3",
        "Check the container is healthy",
        "docker inspect --format '{{.State.Health.Status}}' uptime-kuma; docker logs --tail 5 uptime-kuma",
        "failed",
        2 * 3600_000 + 20_000,
        31,
        "unhealthy\n2026-09-24T09:14:02Z [DB] Migrating 2.0.0 -> 2.0.1\n2026-09-24T09:14:02Z Error: SQLITE_CANTOPEN: unable to open database file\n2026-09-24T09:14:03Z Process exited with code 1\n",
      ),
    ];
    deployment = {
      ...(deployment ?? ({} as DeploymentStatus)),
      mode: "automatic",
      branch: "main",
      paused: false,
      latest: {
        commit: "9f3e2a1c0de4b6a8f00112233445566778899aab",
        title: "Bump to 2.0.1",
        committedAt: iso(3 * 3600_000),
        detectedAt: iso(2 * 3600_000 + 90_000),
      },
      upToDate: false,
      watching: true,
      checkedAt: iso(50_000),
      checkError: null,
      attempts: [
        {
          id: "proto-attempt",
          commit: "9f3e2a1c0de4b6a8f00112233445566778899aab",
          title: "Bump to 2.0.1",
          trigger: "push",
          startedAt: iso(2 * 3600_000 + 60_000),
          finishedAt: iso(2 * 3600_000),
          outcome: "failed",
          detail: null,
          recordId: "proto-failed-release",
        },
      ],
    } as DeploymentStatus;
  }

  if (input.caseId === "deploying") {
    executions = [
      ...executions,
      exec(
        "proto-d1",
        "Pull the new image",
        "docker compose pull uptime-kuma",
        "succeeded",
        35_000,
        12,
        "uptime-kuma Pulling\nuptime-kuma Pulled\n",
      ),
      {
        ...exec(
          "proto-d2",
          "Replace the container",
          "docker compose up -d uptime-kuma && docker compose logs -f --tail 3 uptime-kuma",
          "running",
          20_000,
          0,
          "Container uptime-kuma  Recreate\nContainer uptime-kuma  Started\n2026-09-24T18:31:04Z Welcome to Uptime Kuma\n",
        ),
        finishedAt: undefined,
      },
    ];
    deployment = {
      ...(deployment ?? ({} as DeploymentStatus)),
      mode: "automatic",
      branch: "main",
      paused: false,
      latest: {
        commit: "4b1c0de7a9e2f3d4c5b6a7980112233445566778",
        title: "Raise the check interval to 60 s",
        committedAt: iso(4 * 60_000),
        detectedAt: iso(70_000),
      },
      upToDate: false,
      watching: true,
      checkedAt: iso(20_000),
      checkError: null,
      attempts: [
        {
          id: "proto-attempt",
          commit: "4b1c0de7a9e2f3d4c5b6a7980112233445566778",
          title: "Raise the check interval to 60 s",
          trigger: "push",
          startedAt: iso(40_000),
          finishedAt: null,
          outcome: "running",
          detail: null,
          recordId: null,
        },
      ],
    } as DeploymentStatus;
  }

  const view = releasesFromRecords(records, "");
  return {
    records,
    executions,
    view,
    rows: rowsOf(view, records, executions),
    deployment,
    repositoryUrl: input.repositoryUrl,
    applicationName: input.applicationName,
    now,
    reachable: input.reachable,
    onReopen: input.onReopen,
    onAsk: input.onAsk,
  };
}

/** The attempt in flight, if any. */
export function inFlight(model: Model) {
  const last = model.deployment?.attempts[0];
  return last?.outcome === "running" ? last : null;
}

export function hostOf(server: string) {
  return server.replace(/^hallvi-[^ ]+ /, "").replace(/[()]/g, "");
}
