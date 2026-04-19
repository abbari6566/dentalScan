import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const CLINIC_USER_ID = "clinic-demo";

//CHALLENGE: NOTIFICATION SYSTEM

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { scanId, status } = body;

    if (!scanId || typeof scanId !== "string") {
      return NextResponse.json({ error: "Missing scanId" }, { status: 400 });
    }

    if (status === "completed") {
      const notification = await prisma.notification.create({
        data: {
          userId: CLINIC_USER_ID,
          title: "Scan completed",
          message: `A new patient scan is ready for review. Scan ID: ${scanId}`,
          read: false,
        },
      });

      return NextResponse.json({
        ok: true,
        message: "Notification triggered",
        notification,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Notification API Error:", err);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId") || CLINIC_USER_ID;

    const notifications = await prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ notifications });
  } catch (err) {
    console.error("Notification API Error:", err);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { notificationId, read } = body;

    if (!notificationId || typeof notificationId !== "string") {
      return NextResponse.json(
        { error: "Missing notificationId" },
        { status: 400 },
      );
    }

    if (typeof read !== "boolean") {
      return NextResponse.json(
        { error: "Missing read state" },
        { status: 400 },
      );
    }

    const notification = await prisma.notification.update({
      where: { id: notificationId },
      data: { read },
    });

    return NextResponse.json({ ok: true, notification });
  } catch (err) {
    console.error("Notification API Error:", err);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
