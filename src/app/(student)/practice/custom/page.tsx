import { redirect } from "next/navigation";

export default async function CustomPracticeRedirectPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolved = await searchParams;
  const params = new URLSearchParams();
  params.set("tab", "custom");
  for (const [k, v] of Object.entries(resolved)) {
    if (k === "tab" || v === undefined) continue;
    params.set(k, Array.isArray(v) ? v[0] : v);
  }
  redirect(`/library?${params.toString()}`);
}
