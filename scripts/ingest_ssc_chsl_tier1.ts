import { runSscChslTier1BatchIngestion } from "../src/lib/ingestion/sscChslTier1BatchIngestor";

async function main() {
  const startTime = Date.now();
  const res = await runSscChslTier1BatchIngestion();
  const totalTime = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log(`✨ SSC CHSL Tier 1 Ingestion completed in ${totalTime}s.`);
  process.exit(0);
}

main().catch((e) => {
  console.error("FATAL ERROR in SSC CHSL Tier 1 Ingestion:", e);
  process.exit(1);
});
