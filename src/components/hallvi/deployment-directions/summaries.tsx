"use client";

// PROTOTYPE · claude/deployment-view-redesign · throwaway.
// Three quieter tops for Deployment, in place of the four-figure strip and
// the lede above it. Each says the same facts: what is live, what it
// replaced, whether the latest attempt differs, and the way in. They differ
// in shape: a status line, three quiet columns, one sentence.

import { ArrowUpRight, SpinnerGap } from "@phosphor-icons/react";

import type { DeploymentAttempt } from "@/server/deployment-automation";

import { ago } from "../register";
import type { Release, ReleaseView } from "../release-records";

import "./summaries.css";

export type SummaryKind = "strip" | "line" | "columns" | "sentence";

export interface SummaryFacts {
  view: ReleaseView;
  before: Release | null;
  deploying: DeploymentAttempt | null;
  /** The private address is not answering from this PC. */
  closed: boolean;
  now: number;
  onReopen?: () => void;
  onFollow?: () => void;
}

/** "4 days", for how long something has been true. */
function span(at: string, now: number) {
  return ago(at, now)
    .replace(" ago", "")
    .replace(/ d$/, (_) => " days")
    .replace(/^1 days$/, "1 day")
    .replace(/ h$/, " h");
}

function host(url: string) {
  return url.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

/** The newest attempt, when it is not what serves. */
function differs(view: ReleaseView) {
  return view.latest && view.running && view.latest.id !== view.running.id
    ? view.latest
    : !view.running
      ? view.latest
      : null;
}

function WayIn({ facts, bare }: { facts: SummaryFacts; bare?: boolean }) {
  const { access } = facts.view;
  if (!access) return null;
  if (facts.closed)
    return facts.onReopen ? (
      <button type="button" className="sm-link" onClick={facts.onReopen}>
        Open the connection again
      </button>
    ) : (
      <span className="sm-muted">The tunnel is closed</span>
    );
  return (
    <a className="sm-link" href={access.url} target="_blank" rel="noreferrer">
      {bare ? "Open" : host(access.url)}
      <ArrowUpRight weight="bold" />
    </a>
  );
}

function Follow({ facts }: { facts: SummaryFacts }) {
  return facts.onFollow ? (
    <button type="button" className="sm-link" onClick={facts.onFollow}>
      Follow
    </button>
  ) : null;
}

/* ------------------------------------------------------------------ line */

function Line({ facts }: { facts: SummaryFacts }) {
  const { view, deploying, now } = facts;
  const running = view.running;
  const other = differs(view);
  return (
    <div className="sm-line">
      <div>
        <p className="sm-line-say">
          {running ? (
            <>
              <span className="sm-dot" data-tone="good" />
              Running <code>{running.short}</code>
              <span className="sm-muted"> · for {span(running.at, now)}</span>
            </>
          ) : (
            <span className="sm-muted">Nothing verified is running</span>
          )}
        </p>
        {deploying ? (
          <p className="sm-line-sub" data-tone="working">
            <SpinnerGap className="sm-spin" weight="bold" />
            Deploying <code>{deploying.commit.slice(0, 7)}</code> · started{" "}
            {ago(deploying.startedAt, now)} · <Follow facts={facts} />
          </p>
        ) : other ? (
          <p
            className="sm-line-sub"
            data-tone={other.outcome === "failed" ? "bad" : "warn"}
          >
            The update to <code>{other.short}</code>{" "}
            {other.outcome === "failed" ? "failed" : "was never confirmed"}{" "}
            {ago(other.at, now)}
          </p>
        ) : null}
      </div>
      <WayIn facts={facts} />
    </div>
  );
}

/* --------------------------------------------------------------- columns */

function Columns({ facts }: { facts: SummaryFacts }) {
  const { view, before, deploying, now } = facts;
  const running = view.running;
  const other = differs(view);
  return (
    <dl className="sm-cols">
      <div>
        <dt>Live</dt>
        <dd>
          {running ? (
            <>
              <span className="sm-dot" data-tone="good" />
              <code>{running.short}</code>
              <span className="sm-muted">{ago(running.at, now)}</span>
            </>
          ) : (
            <span className="sm-muted">Nothing verified</span>
          )}
        </dd>
      </div>
      {deploying ? (
        <div>
          <dt>Deploying</dt>
          <dd data-tone="working">
            <SpinnerGap className="sm-spin" weight="bold" />
            <code>{deploying.commit.slice(0, 7)}</code>
            <Follow facts={facts} />
          </dd>
        </div>
      ) : other ? (
        <div>
          <dt>Latest attempt</dt>
          <dd data-tone={other.outcome === "failed" ? "bad" : "warn"}>
            <code>{other.short}</code>
            {other.outcome === "failed" ? "failed" : "unconfirmed"}
            <span className="sm-muted">{ago(other.at, now)}</span>
          </dd>
        </div>
      ) : (
        <div>
          <dt>Before</dt>
          <dd>
            {before ? (
              <>
                <code>{before.short}</code>
                <span className="sm-muted">{ago(before.at, now)}</span>
              </>
            ) : (
              <span className="sm-muted">First release</span>
            )}
          </dd>
        </div>
      )}
      {view.access && (
        <div>
          <dt>{view.access.localOnly ? "Private" : "Public"}</dt>
          <dd>
            <WayIn facts={facts} />
          </dd>
        </div>
      )}
    </dl>
  );
}

/* -------------------------------------------------------------- sentence */

function Sentence({ facts }: { facts: SummaryFacts }) {
  const { view, before, deploying, now } = facts;
  const running = view.running;
  const other = differs(view);
  return (
    <p className="sm-sentence">
      {running ? (
        <>
          <span className="sm-dot" data-tone="good" />
          <code>{running.short}</code> has been live for {span(running.at, now)}
          {before ? (
            <>
              , after <code>{before.short}</code>
            </>
          ) : null}
          .{" "}
        </>
      ) : (
        "Nothing verified is running. "
      )}
      {deploying ? (
        <span data-tone="working">
          <SpinnerGap className="sm-spin" weight="bold" />
          <code>{deploying.commit.slice(0, 7)}</code> is deploying now.{" "}
          <Follow facts={facts} />
          {facts.onFollow && " · "}
        </span>
      ) : other ? (
        <span data-tone={other.outcome === "failed" ? "bad" : "warn"}>
          The update to <code>{other.short}</code>{" "}
          {other.outcome === "failed" ? "failed" : "was never confirmed"}{" "}
          {ago(other.at, now)}.{" "}
        </span>
      ) : null}
      <WayIn facts={facts} bare />
    </p>
  );
}

export function Summary({
  kind,
  facts,
}: {
  kind: Exclude<SummaryKind, "strip">;
  facts: SummaryFacts;
}) {
  if (kind === "line") return <Line facts={facts} />;
  if (kind === "columns") return <Columns facts={facts} />;
  return <Sentence facts={facts} />;
}
