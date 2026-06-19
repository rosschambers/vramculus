import { z } from "zod";
import { hardwareTierSchema } from "@/lib/core";
import { EstimateError, estimateForModel } from "@/server/estimate";

const bodySchema = z.object({
  modelId: z.string().min(1),
  quant: z.string().min(1),
  tier: hardwareTierSchema,
});

export async function POST(request: Request) {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid request.", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  try {
    const { modelId, quant, tier } = parsed.data;
    return Response.json(estimateForModel(modelId, quant, tier));
  } catch (error) {
    if (error instanceof EstimateError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    return Response.json({ error: "Estimate failed." }, { status: 500 });
  }
}
