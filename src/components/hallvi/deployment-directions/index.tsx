"use client";

// PROTOTYPE · claude/deployment-view-redesign · throwaway.
// Today's Deployment page with its top drawn four ways, switched with
// ?variant=strip|line|columns|sentence and ?case=record|failed|deploying
// (bottom bar, or ← →). Never in a production build: the caller renders
// today's page there.

import { useEffect, useMemo, useState, type ReactNode } from "react";

import type { ExecutionRecord } from "@/server/operator-execution";
import type { DeploymentStatus } from "@/server/deployment-automation";
import type { SavedInformation } from "@/server/operator-data";

import { DirectionsBar, VARIANTS, type VariantKey } from "./bar";
import { CASES, buildModel, type CaseId } from "./model";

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
  now,
}: {
  current: (
    summary: VariantKey,
    records: SavedInformation[],
    executions: ExecutionRecord[],
    deployment: DeploymentStatus | null,
  ) => ReactNode;
  records: SavedInformation[];
  executions: ExecutionRecord[];
  deployment: DeploymentStatus | null;
  now: number;
}) {
  const [variant, setVariant] = useState<VariantKey>("strip");
  const [caseId, setCaseId] = useState<CaseId>("record");
  useEffect(() => {
    setVariant(
      readParam(
        "variant",
        VARIANTS.map((one) => one.key),
        "strip",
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
        repositoryUrl: "",
        applicationName: "",
        now,
        reachable: "open",
        onAsk: () => {},
      }),
    [caseId, records, executions, deployment, now],
  );

  return (
    <>
      <div key={`${variant}-${caseId}`} style={{ display: "contents" }}>
        {current(variant, model.records, model.executions, model.deployment)}
      </div>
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
    </>
  );
}
