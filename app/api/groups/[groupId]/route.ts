import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { calculateNetBalances, computeSettlementSuggestions, computePairwiseDebts } from "@/lib/balance";
import { z } from "zod";

type Params = { params: { groupId: string } };

const UpdateSchema = z.object({
  name: z.string().min(1),
});

export async function GET(req: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const group = await prisma.group.findFirst({
    where: { id: params.groupId, ownerId: user.id },
    include: {
      participants: true,
      expenses: {
        include: { splits: true, payer: true },
        orderBy: { date: "desc" },
      },
    },
  });

  if (!group) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const balances = calculateNetBalances(group.participants, group.expenses);
  const settlements = computeSettlementSuggestions(balances);
  const pairwise = computePairwiseDebts(group.expenses);
  const totalSpent = group.expenses.reduce((s, e) => s + e.amountCents, 0);

  return NextResponse.json({
    group,
    metrics: {
      totalSpent,
      balances,
      settlements,
      pairwise,
    },
  });
}

export async function PUT(req: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = UpdateSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const updated = await prisma.group.update({
    where: { id: params.groupId, ownerId: user.id },
    data: { name: parsed.data.name },
  });

  return NextResponse.json(updated);
}

export async function DELETE(req: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await prisma.group.delete({
    where: { id: params.groupId, ownerId: user.id },
  }); // cascade handles linked data

  return NextResponse.json({ ok: true });
}