import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { computeSplits } from "@/lib/splits";
import { z } from "zod";

type Params = { params: { groupId: string } };

const ExpenseCreateSchema = z.object({
  description: z.string().min(1),
  amount: z.number().positive(), // in major units
  date: z.string().optional(), // ISO
  payerId: z.string(),
  splitMode: z.enum(["equal", "custom", "percentage"]),
  equalParticipantIds: z.array(z.string()).optional(),
  customSplits: z
    .array(
      z.object({
        participantId: z.string(),
        amount: z.number().positive(),
      })
    )
    .optional(),
  percentageSplits: z
    .array(
      z.object({
        participantId: z.string(),
        percent: z.number().positive(),
      })
    )
    .optional(),
});

export async function GET(req: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const search = url.searchParams.get("search") || undefined;
  const participantId = url.searchParams.get("participantId") || undefined;
  const startDate = url.searchParams.get("startDate") || undefined;
  const endDate = url.searchParams.get("endDate") || undefined;
  const minAmount = url.searchParams.get("minAmount");
  const maxAmount = url.searchParams.get("maxAmount");

  const where: any = {
    group: { id: params.groupId, ownerId: user.id },
  };

  if (search) {
    where.description = { contains: search, mode: "insensitive" };
  }

  if (participantId) {
    where.OR = [
      { payerId: participantId },
      { splits: { some: { participantId } } },
    ];
  }

  if (startDate || endDate) {
    where.date = {};
    if (startDate) where.date.gte = new Date(startDate);
    if (endDate) where.date.lte = new Date(endDate);
  }

  if (minAmount || maxAmount) {
    where.amountCents = {};
    if (minAmount) where.amountCents.gte = Math.round(Number(minAmount) * 100);
    if (maxAmount) where.amountCents.lte = Math.round(Number(maxAmount) * 100);
  }

  const expenses = await prisma.expense.findMany({
    where,
    include: { splits: true, payer: true },
    orderBy: { date: "desc" },
  });

  return NextResponse.json(expenses);
}

export async function POST(req: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = ExpenseCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const {
    description,
    amount,
    date,
    payerId,
    splitMode,
    equalParticipantIds,
    customSplits,
    percentageSplits,
  } = parsed.data;

  const group = await prisma.group.findFirst({
    where: { id: params.groupId, ownerId: user.id },
    include: { participants: true },
  });
  if (!group) return NextResponse.json({ error: "Group not found" }, { status: 404 });

  const amountCents = Math.round(amount * 100);

  let splitsInput;
  if (splitMode === "equal") {
    const ids = equalParticipantIds ?? group.participants.map((p) => p.id);
    splitsInput = {
      mode: "equal" as const,
      participantIds: ids,
    };
  } else if (splitMode === "custom") {
    splitsInput = {
      mode: "custom" as const,
      parts: (customSplits ?? []).map((c) => ({
        participantId: c.participantId,
        amountCents: Math.round(c.amount * 100),
      })),
    };
  } else {
    splitsInput = {
      mode: "percentage" as const,
      parts: (percentageSplits ?? []).map((p) => ({
        participantId: p.participantId,
        percent: p.percent,
      })),
    };
  }

  let computed;
  try {
    computed = computeSplits(amountCents, splitsInput as any);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }

  const expense = await prisma.expense.create({
    data: {
      groupId: group.id,
      payerId,
      amountCents,
      description,
      date: date ? new Date(date) : new Date(),
      splits: {
        create: computed.map((c) => ({
          participantId: c.participantId,
          shareCents: c.shareCents,
        })),
      },
    },
    include: { splits: true, payer: true },
  });

  return NextResponse.json(expense, { status: 201 });
}