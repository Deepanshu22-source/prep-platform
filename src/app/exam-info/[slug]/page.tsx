import { permanentRedirect } from "next/navigation";

export default async function LegacyExamInfoPage({ params }: { params: Promise<{ slug: string }> }) {
  const resolvedParams = await params;
  permanentRedirect(`/exams/${resolvedParams.slug}`);
}
