import { NextResponse } from "next/server";
import { openBluetoothMidi } from "@/server/midi/hub";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const result = await openBluetoothMidi();
  const status = result.kind === "fail" ? 503 : 200;
  return NextResponse.json(result, { status });
}
