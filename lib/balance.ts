import { Expense, ExpenseSplit, Participant } from "@prisma/client";

export type ParticipantWithSplits = Participant & {
  paid: Expense[];
  splits: ExpenseSplit[];
};

export type ExpenseWithRelations = Expense & {
  splits: ExpenseSplit[];
  payer: Participant;
};

export type NetBalances = Record<string, number>; // participantId -> cents

export function calculateNetBalances(
  participants: Participant[],
  expenses: ExpenseWithRelations[]
): NetBalances {
  const net: NetBalances = {};
  for (const p of participants) net[p.id] = 0;

  for (const expense of expenses) {
    net[expense.payerId] += expense.amountCents;
    for (const split of expense.splits) {
      net[split.participantId] -= split.shareCents;
    }
  }

  return net;
}

export type Settlement = {
  fromId: string;
  toId: string;
  amountCents: number;
};

/**
 * Greedy minimal settlement suggestions
 */
export function computeSettlementSuggestions(net: NetBalances): Settlement[] {
  const creditors: { id: string; amount: number }[] = [];
  const debtors: { id: string; amount: number }[] = [];

  for (const [id, amt] of Object.entries(net)) {
    if (amt > 0) creditors.push({ id, amount: amt });
    else if (amt < 0) debtors.push({ id, amount: -amt }); // store positive
  }

  creditors.sort((a, b) => b.amount - a.amount);
  debtors.sort((a, b) => b.amount - a.amount);

  const settlements: Settlement[] = [];

  while (creditors.length && debtors.length) {
    const c = creditors[0];
    const d = debtors[0];
    const pay = Math.min(c.amount, d.amount);

    settlements.push({ fromId: d.id, toId: c.id, amountCents: pay });

    c.amount -= pay;
    d.amount -= pay;

    if (c.amount === 0) creditors.shift();
    if (d.amount === 0) debtors.shift();
  }

  return settlements;
}

/**
 * Pairwise "who owes whom how much" based directly on expenses.
 */
export function computePairwiseDebts(
  expenses: ExpenseWithRelations[]
): Record<string, Record<string, number>> {
  const matrix: Record<string, Record<string, number>> = {};

  const ensure = (a: string, b: string) => {
    if (!matrix[a]) matrix[a] = {};
    if (!matrix[a][b]) matrix[a][b] = 0;
  };

  for (const e of expenses) {
    for (const s of e.splits) {
      if (s.participantId === e.payerId) continue;
      ensure(s.participantId, e.payerId);
      matrix[s.participantId][e.payerId] += s.shareCents;
    }
  }

  return matrix;
}