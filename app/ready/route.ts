export function GET() {
  return new Response("ready\n", { headers: { "Cache-Control": "no-store" } });
}
