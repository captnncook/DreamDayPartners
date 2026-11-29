import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({ error: "Inloggen met Apple is uitgeschakeld" }, { status: 403 });
}
