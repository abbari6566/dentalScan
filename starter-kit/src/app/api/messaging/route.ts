import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const DEMO_PATIENT_ID = "patient-demo";
const ALLOWED_SENDERS = new Set(["patient", "dentist"]);

//CHALLENGE: MESSAGING SYSTEM
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const threadId = searchParams.get("threadId");

    if (!threadId) {
      return NextResponse.json({ error: "Missing threadId" }, { status: 400 });
    }

    const messages = await prisma.message.findMany({
      where: { threadId },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({ messages });
  } catch (err) {
    console.error("Messaging API Error:", err);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { threadId, content, sender } = body;

    if (!threadId || typeof threadId !== "string") {
      return NextResponse.json({ error: "Missing threadId" }, { status: 400 });
    }

    if (!content || typeof content !== "string" || !content.trim()) {
      return NextResponse.json(
        { error: "Missing message content" },
        { status: 400 },
      );
    }

    if (!sender || typeof sender !== "string" || !ALLOWED_SENDERS.has(sender)) {
      return NextResponse.json({ error: "Invalid sender" }, { status: 400 });
    }

    const message = await prisma.$transaction(async (tx) => {
      await tx.thread.upsert({
        where: { id: threadId },
        update: {},
        create: {
          id: threadId,
          patientId: DEMO_PATIENT_ID,
        },
      });

      return tx.message.create({
        data: {
          threadId,
          content: content.trim(),
          sender,
        },
      });
    });

    return NextResponse.json({ ok: true, message });
  } catch (err) {
    console.error("Messaging API Error:", err);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
