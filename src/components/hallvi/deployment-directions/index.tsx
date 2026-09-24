"use client";

// PROTOTYPE · claude/deployment-view-redesign · throwaway.
// Three directions for a simpler Deployment page on the real route, switched
// with ?variant=Now|A|B|C and ?case=record|failed|deploying (bottom bar, or
// ← →). Never in a production build: the caller renders today's page there.

import { useEffect, useMemo, useState, type ReactNode } from "react";

import type { ExecutionRecord } from "@/server/operator-execution";
import type { DeploymentStatus } from "@/server/deployment-automation";
import type { SavedInformation } from "@/server/operator-data";

import {
  PageHead,
  type PageChrome,
  type Reachability,
} from "../deployment-prototype/page-head";
import { DirectionsBar, VARIANTS, type VariantKey } from "./bar";
import { CASES, buildModel, type CaseId } from "./model";
import { VariantTimeline } from "./variant-a-timeline";
import { VariantLive } from "./variant-b-live";
import { VariantRun } from "./variant-c-run";

import "./directions.css";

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

export function DeploymentDirections({
  current,
  records,
  executions,
  deployment,
  repositoryUrl,
  applicationName,
  now,
  reachable,
  onReopen,
  onAsk,
  chrome,
  panel,
}: {
  current: (
    records: SavedInformation[],
    executions: ExecutionRecord[],
    deployment: DeploymentStatus | null,
  ) => ReactNode;
  records: SavedInformation[];
  executions: ExecutionRecord[];
  deployment: DeploymentStatus | null;
  repositoryUrl: string;
  applicationName: string;
  now: number;
  reachable: Reachability;
  onReopen?: () => void;
  onAsk: (draft: string) => void;
  chrome: PageChrome;
  panel?: ReactNode;
}) {
  const [variant, setVariant] = useState<VariantKey>("Now");
  const [caseId, setCaseId] = useState<CaseId>("record");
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
        "record",
      ),
    );
  }, []);

  const model = useMemo(
    () =>
      buildModel({
        caseId,
        records,
        executions,
        deployment,
        repositoryUrl,
        applicationName,
        now,
        reachable,
        onReopen,
        onAsk,
      }),
    [
      caseId,
      records,
      executions,
      deployment,
      repositoryUrl,
      applicationName,
      now,
      reachable,
      onReopen,
      onAsk,
    ],
  );

  const bar = (
    <DirectionsBar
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

  if (variant === "Now" || !model.rows.length)
    return (
      <>
        {current(model.records, model.executions, model.deployment)}
        {bar}
      </>
    );

  return (
    <div className="ax-root" data-variant="directions">
      <section className="hv-deployment dd-page" aria-label="Deployment">
        <PageHead
          bar={chrome.bar}
          title="Deployment"
          name={applicationName}
          openUrl={null}
          restricted={false}
          reachable={reachable}
          onReopen={onReopen}
        />
        {variant === "A" && <VariantTimeline model={model} key={caseId} />}
        {variant === "B" && <VariantLive model={model} key={caseId} />}
        {variant === "C" && <VariantRun model={model} key={caseId} />}
        {panel}
      </section>
      {bar}
    </div>
  );
}
