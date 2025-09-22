
import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

export const runtime = 'nodejs';

function extractJson(text) {
  if (!text) return null;
  const fenced =
    text.match(/```json\s*([\s\S]*?)```/i) ||
    text.match(/```([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();
  const first = text.indexOf("{");
  const last = text.lastIndexOf("}");
  if (first !== -1 && last !== -1 && last > first) {
    return text.slice(first, last + 1).trim();
  }
  return null; // Return null if no JSON is found
}


export async function POST(req) {
  try {
    const form = await req.formData();
    const notes = (form.get('notes') || '').toString();

    const apiKey = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'Server missing GOOGLE_API_KEY' }, { status: 500 });
    }
    const ai = new GoogleGenAI({ apiKey });

    // Prepare files and prompts for each part
    const partsData = [];
    const files = [];

    for (let i = 1; i <= 3; i++) {
      const file = form.get(`part${i}`);
      if (file && typeof file !== 'string') {
        const ab = await file.arrayBuffer();
        const buffer = Buffer.from(ab);
        if (buffer.length > 0) {
          files.push({
            inlineData: {
              mimeType: file.type || 'audio/webm',
              data: buffer.toString('base64'),
            },
          });
          partsData.push(`Part ${i} Audio`);
        } else {
          partsData.push(`Part ${i} was not recorded.`);
        }
      } else {
        partsData.push(`Part ${i} was not recorded.`);
      }
    }

    if (files.length === 0) {
      return NextResponse.json({ error: 'No audio files were provided for analysis.' }, { status: 400 });
    }
    
    // An even more robust prompt for part-wise analysis
    const prompt = `You are an expert IELTS Speaking examiner. Your task is to provide a detailed, part-by-part analysis of the attached audio recordings.

I have provided audio for the parts that were recorded. For each recorded part, you must provide a separate analysis.

**Instructions for each part:**
1.  **Analyze based on Official IELTS Criteria**: Evaluate Fluency & Coherence, Lexical Resource (Vocabulary), Grammatical Range & Accuracy, and Pronunciation.
2.  **Provide a Transcript with Pronunciation Scores**: Transcribe the user's speech for the part and give each word a pronunciation score from 0-100.
3.  **Give an Estimated Band Score**: Provide an estimated band score for that specific part.
4.  **Identify Strengths**: List 1-2 specific things the user did well in that part.
5.  **Identify Improvement Areas**: List the 2-3 most critical areas for improvement for that part. Be specific and provide corrected examples.

**Output Format:**
Return a single JSON object. The top-level keys must be "part1", "part2", and "part3".
For each part that was recorded, the value should be a JSON object with this exact structure:
{
  "transcript": [{"word": "string", "pronunciationScore": number}],
  "estimatedBand": number,
  "strengths": ["string"],
  "improvementAreas": [{"area": "e.g., Grammar", "feedback": "string", "example": "string"}]
}

If a part was not recorded, its value in the JSON should be \`null\`.

Here are the user's general notes for the session (if any):
"${notes}"

Now, analyze the following audio parts: ${partsData.join(', ')}.`;

    // Build contents as separate messages: one for prompt, one per audio file
    const contents = [
      { role: 'user', parts: [{ text: prompt }] },
      ...files.map((f) => ({ role: 'user', parts: [f] })),
    ];

    const result = await ai.models.generateContent({
      model: 'gemini-1.5-flash',
      contents,
    });
    
    const text = typeof result.text === 'function' ? result.text() : result.text;
    
    let analysis;
    try {
        const jsonText = extractJson(text);
        if (jsonText) {
             analysis = JSON.parse(jsonText);
        } else {
            throw new Error("No JSON found in AI response");
        }
    } catch (err) {
        console.error("Gemini returned invalid JSON for part-wise speaking analysis:\n", text);
        analysis = { 
            part1: null,
            part2: null,
            part3: null,
            error: "Failed to parse AI response. The model returned invalid JSON."
        };
    }
    
    // Sanitize and validate the analysis object
    for (let i = 1; i <= 3; i++) {
        const partKey = `part${i}`;
        const partAnalysis = analysis[partKey];
        if (partAnalysis) {
            const est = Number(partAnalysis.estimatedBand);
            partAnalysis.estimatedBand = Number.isFinite(est) ? est : null;
            if (!Array.isArray(partAnalysis.strengths)) partAnalysis.strengths = [];
            if (!Array.isArray(partAnalysis.improvementAreas)) partAnalysis.improvementAreas = [];
            if (!Array.isArray(partAnalysis.transcript)) partAnalysis.transcript = [];
        }
    }

    return NextResponse.json({ analysis });

  } catch (err) {
    console.error('Gemini analyze API error:', err);
    return NextResponse.json({ error: 'Failed to analyze audio on the server.' }, { status: 500 });
  }
}
