import { runNeetBatchIngestion } from "../src/lib/ingestion/neetBatchIngestor";

async function main() {
  console.log("==================================================");
  console.log("   NEET UG 2002–2026 OFFICIAL ARCHIVE INGESTOR    ");
  console.log("==================================================");
  
  const startTime = Date.now();
  const result = await runNeetBatchIngestion();
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
  
  console.log(`⏱️ Completed in ${elapsed} seconds.`);
  process.exit(result.failedShifts === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error("FATAL ERROR IN INGESTION:", err);
  process.exit(1);
});
