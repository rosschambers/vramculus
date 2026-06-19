import { serverFeatures } from "@/server/features";

export function GET() {
  return Response.json({ ok: true, features: serverFeatures() });
}
