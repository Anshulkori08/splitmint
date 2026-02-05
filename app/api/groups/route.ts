import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { z } from "zod";

const CreateGroupSchema = z.object({
  name: z.string().min(1),
  participants: z
    .array(
      z.object({
        name: z.string().min(1),
        color: z.string().optional(),
      })
    )
    .max(3), // max 3 additional participants
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const groups = await prisma.group.findMany({
    where: { ownerId: user.id },
    include: { participants: true },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(groups);
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = CreateGroupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { name, participants } = parsed.data;

  const group = await prisma.group.create({
    data: {
      name,
      ownerId: user.id,
      participants: {
        create: [
          {
            name: user.name || "You",
            userId: user.id,
            isPrimary: true,
          },
          ...participants.map((p) => ({
            name: p.name,
            color: p.color,
          })),
        ],
      },
    },
    include: { participants: true },
  });

  return NextResponse.json(group, { status: 201 });
}