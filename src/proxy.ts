import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

export function proxy(req: NextRequest) {
  const user = process.env.REVIEWER_USER;
  const password = process.env.REVIEWER_PASSWORD;
  if (process.env.NODE_ENV !== "production" && !user && !password) return NextResponse.next();
  if (!user || !password || password.length < 20) return new Response(null, { status: 503 });
  const expected = Buffer.from("Basic " + Buffer.from(user + ":" + password).toString("base64"));
  const supplied = Buffer.from(req.headers.get("authorization") ?? "");
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
    return new Response(null, { status: 401, headers: { "WWW-Authenticate": 'Basic realm="GoStudio reviewer"' } });
  }
  if (!["GET","HEAD"].includes(req.method) && req.headers.get("origin") !==
      (process.env.REVIEWER_ORIGIN || req.nextUrl.origin)) return new Response(null, { status: 403 });
  const response = NextResponse.next();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
