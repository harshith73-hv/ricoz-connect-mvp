import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { DEMO_API_KEY, DEMO_HOOK_ID, normalizePayload } from "@/lib/webhook";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Api-Key",
};

function getServerSupabase() {
  const url =
    process.env["SUPABASE_URL"] ||
    process.env["VITE_SUPABASE_URL"] ||
    import.meta.env["VITE_SUPABASE_URL"] ||
    "";
  const key =
    process.env["SUPABASE_SERVICE_ROLE_KEY"] ||
    process.env["SUPABASE_ANON_KEY"] ||
    process.env["VITE_SUPABASE_ANON_KEY"] ||
    import.meta.env["VITE_SUPABASE_ANON_KEY"] ||
    "";

  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

export const Route = createFileRoute("/api/public/webhooks/$hookId")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: cors }),
      POST: async ({ request, params }) => {
        if (params.hookId !== DEMO_HOOK_ID) {
          return Response.json({ error: "Unknown endpoint" }, { status: 404, headers: cors });
        }
        if (request.headers.get("x-api-key") !== DEMO_API_KEY) {
          return Response.json({ error: "Invalid API key" }, { status: 401, headers: cors });
        }

        const text = await request.text();
        if (text.length > 64_000) {
          return Response.json({ error: "Payload too large" }, { status: 413, headers: cors });
        }

        let body: unknown;
        try {
          body = JSON.parse(text);
        } catch {
          return Response.json({ error: "Body must be JSON" }, { status: 400, headers: cors });
        }

        const parsed = z.record(z.unknown()).safeParse(body);
        if (!parsed.success) {
          return Response.json({ error: "Body must be a JSON object" }, { status: 400, headers: cors });
        }

        const event = normalizePayload(parsed.data);
        const supabase = getServerSupabase();
        let persisted = false;
        let dbError: string | null = null;

        if (supabase) {
          const id = `p-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
          const { error } = await supabase.from("posts").insert({
            id,
            channel_id: "dev-alerts",
            author: event.source,
            initials: event.source.slice(0, 2).toUpperCase(),
            body: `${event.title}\n${event.message}`.trim(),
            tag: event.severity,
            kind: "system",
            source: event.source,
            title: event.title,
            severity: event.severity,
            link: event.link ?? null,
          });

          if (!error) {
            persisted = true;
          } else {
            dbError = error.message;
          }
        }

        return Response.json(
          { ok: true, channel: "dev-alerts", persisted, dbError, event },
          { headers: cors }
        );
      },
    },
  },
});
