"use client";

// PROTOTYPE · claude/deployment-view-redesign · throwaway.
// The prototype's own controls, deliberately not in the product's style.
// Hidden in production builds by the caller.

import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import { useEffect } from "react";

import { CASES, type CaseId } from "./model";

export const VARIANTS = [
  { key: "Now", name: "Today's page" },
  { key: "A", name: "Timeline" },
  { key: "B", name: "Live card" },
  { key: "C", name: "Run page" },
] as const;

export type VariantKey = (typeof VARIANTS)[number]["key"];

export function DirectionsBar({
  variant,
  onVariant,
  caseId,
  onCase,
}: {
  variant: VariantKey;
  onVariant: (key: VariantKey) => void;
  caseId: CaseId;
  onCase: (id: CaseId) => void;
}) {
  const index = VARIANTS.findIndex((one) => one.key === variant);
  const step = (delta: number) =>
    onVariant(
      VARIANTS[(index + delta + VARIANTS.length) % VARIANTS.length].key,
    );

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      )
        return;
      if (event.key === "ArrowLeft") step(-1);
      if (event.key === "ArrowRight") step(1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const current = CASES.find((one) => one.id === caseId)!;
  return (
    <div className="dd-bar" role="region" aria-label="Prototype controls">
      <span className="dd-bar-tag">Prototype</span>
      <div className="dd-bar-variant">
        <button type="button" onClick={() => step(-1)} aria-label="Previous">
          <CaretLeft weight="bold" />
        </button>
        <span>
          <b>{VARIANTS[index].key}</b> {VARIANTS[index].name}
        </span>
        <button type="button" onClick={() => step(1)} aria-label="Next">
          <CaretRight weight="bold" />
        </button>
      </div>
      <div className="dd-bar-cases" role="radiogroup" aria-label="Case">
        {CASES.map((one) => (
          <button
            key={one.id}
            type="button"
            role="radio"
            aria-checked={one.id === caseId}
            title={one.note}
            onClick={() => onCase(one.id)}
          >
            {one.label}
          </button>
        ))}
      </div>
      {caseId !== "record" && (
        <span className="dd-bar-note">{current.note}</span>
      )}
    </div>
  );
}
