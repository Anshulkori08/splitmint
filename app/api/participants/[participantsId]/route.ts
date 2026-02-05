import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { z } from "zod";

type Params = { params: { participantId: string } };

const UpdateSchema = z.object({
  name: z.string().min(1),
  color: z.string().optional().nullable(),
});

export async function PUT(req: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const participant = await prisma.participant.findFirst({
    where: { id: params.participantId, group: { ownerId: user.id } },
  });
  if (!participant) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const parsed = UpdateSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const updated = await prisma.participant.update({
    where: { id: params.participantId },
    data: { name: parsed.data.name, color: parsed.data.color || undefined },
  });

  return NextResponse.json(updated);
}

export async function DELETE(req: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const participant = await prisma.participant.findFirst({
    where: { id: params.participantId, group: { ownerId: user.id } },
  });
  if (!participant) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (participant.isPrimary) {
    return NextResponse.json(
      { error: "Cannot remove primary user from group" },
      { status: 400 }
    );
  }

  const hasExpenses = await prisma.expense.findFirst({
    where: {
      OR: [
        { payerId: participant.id },
        { splits: { some: { participantId: participant.id } } },
      ],
    },
  });

  if (hasExpenses) {
    return NextResponse.json(
      { error: "Participant has linked expenses. Reassign/delete them first." },
      { status: 400 }
    );
  }

  await prisma.participant.delete({ where: { id: participant.id } });
  return NextResponse.json({ ok: true });
}