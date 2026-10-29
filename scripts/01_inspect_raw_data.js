/**
 * ============================================================================
 * FILE: scripts/01_inspect_raw_data.js
 * PURPOSE: Safely inspects the structure of a massive (2.76 GB) JSON file.
 * 
 * WHY DO THIS?: If we try to read a 2.76 GB file normally using JSON.parse(), 
 * Node.js will load the entire file into RAM, crashing the computer with an 
 * "Out of Memory" (OOM) error. 
 * 
 * SOLUTION: We use a "Read Stream" to open the file, grab only the first 
 * 5000 characters to see what the data looks like, and then immediately 
 * close the stream before the computer crashes.
 * ============================================================================
 */

const fs = require('fs');
const path = require('path');

// 1. Define the exact path to our massive dataset file
const rawDataFilePath = path.join(__dirname, '../raw_data/Alpie-core_competitive_exams_dataset.json');

console.log("---------------------------------------------------");
console.log("🚀 Starting Safe Inspection of Raw Dataset...");
console.log(`📂 Looking for file at: ${rawDataFilePath}`);
console.log("---------------------------------------------------\n");

// 2. Check if the file actually exists before we try to read it
if (!fs.existsSync(rawDataFilePath)) {
    console.error("❌ ERROR: The raw data file was not found.");
    console.error("Please make sure you dragged the downloaded JSON file into the 'raw_data' folder!");
    process.exit(1);
}

// 3. Create a secure "Stream" to read the file bit by bit
const fileStream = fs.createReadStream(rawDataFilePath, { encoding: 'utf8' });

let capturedText = "";

// 4. Start listening to the data as it flows in
fileStream.on('data', (chunkOfData) => {
    // Add the incoming chunk to our captured text
    capturedText += chunkOfData;

    // Once we have captured 5,000 characters, we have enough to understand the structure!
    if (capturedText.length >= 5000) {
        
        console.log("✅ Successfully grabbed the first 5000 characters safely!\n");
        console.log("🔍 HERE IS WHAT THE RAW DATA LOOKS LIKE:\n");
        
        // Print the captured text to the terminal for us to analyze
        console.log(capturedText);
        
        console.log("\n---------------------------------------------------");
        console.log("🛑 Safely closing the stream to prevent memory crash.");
        
        // Force the stream to close instantly so we don't crash the RAM
        fileStream.destroy(); 
    }
});

// 5. Handle any unexpected errors (like bad file permissions)
fileStream.on('error', (error) => {
    console.error("❌ ERROR: Something went wrong while reading the file.");
    console.error(error);
});
