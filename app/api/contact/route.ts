import { NextResponse } from "next/server";
import { isSameOrigin, rateLimitIdentifier } from "@/lib/admin-api";
import { consumeRateLimit, ensurePortalTables, recordContactEvent } from "@/lib/portal-db";

// Sends each project request straight to a Discord channel through a webhook.
// Env: DISCORD_WEBHOOK_URL (required), DISCORD_PING_USER_ID (optional, pings you so the phone buzzes).

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
// keep user text from breaking out of the embed or faking mentions
const safe = (v: string) => v.replace(/@/g, "@​").replace(/`/g, "'");

// Stand-in limiter for when the database is down, so a real request still gets
// through: per server instance, 3 per visitor and 15 in total every 10 minutes.
const WINDOW = 600_000;
let recent: { who: string; at: number }[] = [];
function overLocalLimit(who: string) {
  const now = Date.now();
  recent = recent.filter((r) => now - r.at < WINDOW);
  if (recent.length >= 15 || recent.filter((r) => r.who === who).length >= 3) return true;
  recent.push({ who, at: now });
  return false;
}

export async function POST(req: Request) {
  const webhook = process.env.DISCORD_WEBHOOK_URL;
  if (!webhook) {
    return NextResponse.json({ error: "The contact form isn't connected yet. Please DM @yuuukine1 on X for now." }, { status: 503 });
  }
  if (!isSameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const declaredLength = Number(req.headers.get("content-length") || 0);
  if (declaredLength > 12_000) {
    return NextResponse.json({ error: "Message is too large." }, { status: 413 });
  }

  let rawBody: string;
  try {
    rawBody = await req.text();
    if (rawBody.length > 12_000) {
      return NextResponse.json({ error: "Message is too large." }, { status: 413 });
    }
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  // bots fill every field, people never see this one
  if (text(body.website, 200)) return NextResponse.json({ ok: true });

  const name = text(body.name, 80);
  const reach = text(body.contact, 120);
  const message = text(body.message, 1800);

  if (name.length < 2 || reach.length < 3 || message.length < 10) {
    return NextResponse.json({ error: "Please add your name, how to reach you, and a few words about the project." }, { status: 400 });
  }

  let limited: boolean;
  let who = "unknown";
  try {
    who = await rateLimitIdentifier(req);
    await ensurePortalTables();
    limited = (await consumeRateLimit(who, "contact", 600)) > 3;
  } catch (err) {
    console.error("[contact] database rate limit unavailable, using the local one:", err);
    limited = overLocalLimit(who);
  }
  if (limited) {
    return NextResponse.json(
      { error: "Too many messages. Please wait a few minutes and try again." },
      { status: 429, headers: { "Retry-After": "600" } },
    );
  }

  const ping = process.env.DISCORD_PING_USER_ID?.trim();
  const payload = {
    username: "YUKINE · Portfolio",
    content: ping ? `<@${ping}> new project request` : "New project request",
    allowed_mentions: { users: ping ? [ping] : [] },
    embeds: [
      {
        title: `New request · ${safe(name)}`,
        description: safe(message),
        color: 0xff5a4a,
        fields: [
          { name: "Contact", value: safe(reach), inline: true },
          { name: "Language", value: safe(text(body.lang, 10)) || "?", inline: true },
        ],
        timestamp: new Date().toISOString(),
      },
    ],
  };

  try {
    const res = await fetch(webhook, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    if (!res.ok) throw new Error(`Discord answered ${res.status}`);
  } catch (err) {
    console.error("[contact] webhook failed:", err);
    return NextResponse.json({ error: "Couldn't send right now. Please DM @yuuukine1 on X instead." }, { status: 502 });
  }

  try {
    await recordContactEvent();
  } catch (err) {
    console.error("[contact] could not record dashboard statistic:", err);
  }

  return NextResponse.json({ ok: true });
}
