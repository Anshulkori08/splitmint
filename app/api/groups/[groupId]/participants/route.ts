import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { z } from "zod";

type Params = { params: { groupId: string } };

const AddSchema = z.object({
  name: z.string().min(1),
  color: z.string().optional(),
});

export async function POST(req: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const group = await prisma.group.findFirst({
    where: { id: params.groupId, ownerId: user.id },
    include: { participants: true },
  });
  if (!group) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (group.participants.length >= 4) {
    return NextResponse.json(
      { error: "Maximum 3 participants + you per group" },
      { status: 400 }
    );
  }

  const body = await req.json();
  const parsed = AddSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const p = await prisma.participant.create({
    data: {
      groupId: group.id,
      name: parsed.data.name,
      color: parsed.data.color,
    },
  });

  return NextResponse.json(p, { status: 201 });
}