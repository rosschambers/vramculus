import { hfSearchParamsSchema } from "@/lib/core";
import { searchRepos } from "@/server/hf-search";
import { HfError } from "@/server/hf";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const parsed = hfSearchParamsSchema.safeParse({
    query: params.get("query") ?? "",
    sort: params.get("sort") ?? undefined,
    ggufOnly: params.get("ggufOnly") ?? undefined,
    limit: params.get("limit") ?? undefined,
  });
  if (!parsed.success) {
    return Response.json({ error: "Invalid search request.", issues: parsed.error.issues }, { status: 400 });
  }

  try {
    const results = await searchRepos(parsed.data);
    return Response.json({ results });
  } catch (error) {
    if (error instanceof HfError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    return Response.json({ error: "Search failed." }, { status: 500 });
  }
}
