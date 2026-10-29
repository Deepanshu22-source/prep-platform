import { runSscChslTier2BatchIngestion } from "../src/lib/ingestion/sscChslTier2BatchIngestor";

async function main() {
  const startTime = Date.now();
  const res = await runSscChslTier2BatchIngestion();
  const totalTime = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log(`✨ Ingestion job finished in ${totalTime}s.`);
  process.exit(0);
}

main().catch((e) => {
  console.error("FATAL ERROR:", e);
  process.exit(1);
});
