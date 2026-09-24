"use client";

// PROTOTYPE · claude/jobs-view-polish · throwaway.
// Today's Jobs page (Now) beside three directions, switched with
// ?variant=Now|A|B|C and ?case=record|one|several (bottom bar, or ← →).
// Never in a production build: the caller renders today's page there.

import { useEffect, useMemo, useState, type ReactNode } from "react";

import type { ApplicationSection } from "../application-sections";
import type { SupplyView } from "../supply-prototype/supply-story";
import { JobsBar, VARIANTS, type VariantKey } from "./bar";
import { CASES, invent, type CaseId, type JobsModel } from "./model";
import { VariantRegister } from "./variant-a-register";
import { VariantWeek } from "./variant-b-week";
import { VariantCards } from "./variant-c-cards";

import "../deployment-directions/directions.css";
import "./jobs.css";

function readParam<T extends string>(
  name: string,
  allowed: readonly T[],
  fallback: T,
): T {
  const value = new URLSearchParams(window.location.search).get(name);
  return allowed.includes(value as T) ? (value as T) : fallback;
}

function writeParam(name: string, value: string) {
  const url = new URL(window.location.href);
  url.searchParams.set(name, value);
  window.history.replaceState(window.history.state, "", url);
}

export function JobsDirections({
  story,
  now,
  head,
  current,
  onAsk,
  onOpenDestination,
}: {
  story: SupplyView;
  now: number;
  head: ReactNode;
  /** Today's page, drawn from the story the case produced. */
  current: (story: SupplyView) => ReactNode;
  onAsk: (draft: string) => void;
  onOpenDestination: (destination: ApplicationSection) => void;
}) {
  const [variant, setVariant] = useState<VariantKey>("Now");
  const [caseId, setCaseId] = useState<CaseId>("several");
  useEffect(() => {
    setVariant(
      readParam(
        "variant",
        VARIANTS.map((one) => one.key),
        "Now",
      ),
    );
    setCaseId(
      readParam(
        "case",
        CASES.map((one) => one.id),
        "several",
      ),
    );
  }, []);

  const invented = useMemo(
    () => invent(caseId, story, now),
    [caseId, story, now],
  );
  const model: JobsModel = {
    name: story.name,
    jobs: invented.jobs,
    recurring: invented.recurring,
    now,
    onAsk,
    onOpenDestination,
  };
  // Today's page reads the same invented jobs, so the four compare fairly.
  const nowStory: SupplyView = {
    ...story,
    jobs: invented.jobs,
    recurring: invented.recurring,
    runs: invented.jobs.flatMap((job) =>
      job.runs.map((run) => ({
        id: run.id,
        jobName: job.name,
        outcome: run.outcome,
        at: run.at,
      })),
    ),
  };

  const bar = (
    <JobsBar
      variant={variant}
      onVariant={(key) => {
        setVariant(key);
        writeParam("variant", key);
      }}
      caseId={caseId}
      onCase={(id) => {
        setCaseId(id);
        writeParam("case", id);
      }}
    />
  );

  return (
    <>
      <div key={`${variant}-${caseId}`} style={{ display: "contents" }}>
        {variant === "Now" ? (
          current(nowStory)
        ) : (
          <section className="jb-page" aria-label="Jobs">
            {head}
            {variant === "A" && <VariantRegister model={model} />}
            {variant === "B" && <VariantWeek model={model} />}
            {variant === "C" && <VariantCards model={model} />}
          </section>
        )}
      </div>
      {bar}
    </>
  );
}
