import { NextResponse } from "next/server";
import { tutorReply } from "@/server/tutor/runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  return NextResponse.json(await tutorReply());
}
