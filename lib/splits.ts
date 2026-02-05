type SplitMode = "equal" | "custom" | "percentage";

type SplitInput =
  | {
      mode: "equal";
      participantIds: string[];
    }
  | {
      mode: "custom";
      parts: { participantId: string; amountCents: number }[];
    }
  | {
      mode: "percentage";
      parts: { participantId: string; percent: number }[]; // sum ~ 100
    };

export function computeSplits(
  amountCents: number,
  input: SplitInput
): { participantId: string; shareCents: number }[] {
  if (input.mode === "equal") {
    const n = input.participantIds.length;
    const base = Math.floor(amountCents / n);
    let leftover = amountCents - base * n;

    return input.participantIds.map((id, idx) => ({
      participantId: id,
      shareCents: base + (idx < leftover ? 1 : 0),
    }));
  }

  if (input.mode === "custom") {
    const sum = input.parts.reduce((s, p) => s + p.amountCents, 0);
    if (sum !== amountCents) {
      throw new Error("Custom splits must sum to total amount");
    }
    return input.parts;
  }

  // percentage
  const raw = input.parts.map((p) => ({
    ...p,
    raw: (amountCents * p.percent) / 100,
  }));
  const floor = raw.map((p) => Math.floor(p.raw));
  let allocated = floor.reduce((s, v) => s + v, 0);
  let leftover = amountCents - allocated;

  // distribute leftover to largest fractional parts
  const order = raw
    .map((p, i) => ({
      i,
      frac: p.raw - floor[i],
    }))
    .sort((a, b) => b.frac - a.frac);

  const extra = new Array(floor.length).fill(0);
  let idx = 0;
  while (leftover > 0) {
    extra[order[idx].i]++;
    leftover--;
    idx = (idx + 1) % order.length;
  }

  return raw.map((p, i) => ({
    participantId: p.participantId,
    shareCents: floor[i] + extra[i],
  }));
}