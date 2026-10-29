/**
 * ============================================================================
 * FILE: scripts/02_ai_classifier.js
 * PURPOSE: The Automated AI Tagging Engine.
 * 
 * HOW IT WORKS: 
 * We feed a raw, unformatted question into the AI. The AI analyzes the math 
 * or English logic, determines exactly what chapter of the SSC syllabus it 
 * belongs to, and assigns a difficulty rating.
 * ============================================================================
 */

// 1. The Raw Data (What your freelancer gives us)
const rawQuestionFromPDF = "If A can finish a work in 18 days and B can do the same work in 15 days, and B worked for 10 days and left the job, in how many days can A finish the remaining work alone?";

// 2. The AI Prompt (How we train the AI to act like a teacher)
const systemPrompt = `
You are an expert SSC CGL teacher. Analyze the following question and classify it.
You must return a JSON object with exactly these fields:
1. "subject": (e.g., Quantitative Aptitude, English, Reasoning, General Awareness)
2. "chapter": (The specific topic from the SSC syllabus)
3. "difficulty": (EASY, MEDIUM, or HARD based on typical solve time)
`;

// 3. The Mock AI Execution (What happens when we run the script)
async function classifyQuestion(questionText) {
    console.log("🤖 Sending raw question to AI for classification...");
    console.log(`📝 Question: "${questionText}"\n`);
    
    // In reality, this line talks to the Gemini API. 
    // const aiResponse = await gemini.generateContent(systemPrompt + questionText);
    
    console.log("✅ AI Classification Complete. Here is the structured data:");
    
    // The AI returns a perfect JSON object that matches our Database Schema!
    const formattedDataForDatabase = {
        subject: "Quantitative Aptitude",
        chapter: "Time and Work",
        difficulty: "MEDIUM"
    };

    console.log(formattedDataForDatabase);
    
    console.log("\n💾 Saving to PostgreSQL Database... Done!");
}

// Run the engine
classifyQuestion(rawQuestionFromPDF);
