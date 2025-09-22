'use server';

import { GoogleGenAI } from "@google/genai";
import { z } from "zod";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY,
});

const FeedbackInputSchema = z.object({
  question: z.string().describe('The question the user was asked.'),
  userResponse: z.string().describe("The user's response to a question."),
  section: z.enum(['listening', 'reading', 'writing', 'speaking'])
    .describe('The section of the IELTS test.'),
  targetBand: z.number().describe("The user's target IELTS band score."),
});

const FeedbackOutputSchema = z.object({
  estimatedBand: z.number().describe('The estimated band score for this specific response.'),
  positiveFeedback: z.string().describe('What the user did well.'),
  improvementAreas: z.array(z.object({
      area: z.string().describe('e.g., "Grammatical Range", "Lexical Resource", "Coherence"'),
      feedback: z.string().describe('Specific feedback for this area.'),
      example: z.string().optional().describe('A corrected example from the user\'s text.'),
  })).describe('Specific areas for improvement with examples.'),
  modelAnswer: z.string().optional().describe('A well-written model answer for comparison.'),
});

function extractJson(text) {
  const fenced =
    text.match(/```json\s*([\s\S]*?)```/i) ||
    text.match(/```([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();
  const first = text.indexOf("{");
  const last = text.lastIndexOf("}");
  if (first !== -1 && last !== -1 && last > first) {
    return text.slice(first, last + 1).trim();
  }
  return text.trim();
}

export async function providePersonalizedFeedback(input) {
  // Normalize to guarantee a string for Zod schema
  const normalized = {
    ...input,
    userResponse:
      typeof input?.userResponse === 'string'
        ? input.userResponse
        : (typeof input?.userResponse?.text === 'string' ? input.userResponse.text : ''),
  };
  const { question, userResponse, section, targetBand } = FeedbackInputSchema.parse(normalized);

  const prompt = `You are an expert IELTS examiner. Your task is to provide detailed, constructive feedback on a user's practice response.

  The user is practicing for the '${section}' section and is aiming for a band score of ${targetBand}.

  Here is the question:
  "${question}"

  Here is the user's response:
  "${userResponse}"

  Please provide the following in a structured JSON format. IMPORTANT: estimatedBand MUST be a number (not null or string). modelAnswer MUST be a string. For non-writing sections, set modelAnswer to an empty string.
  1.  **estimatedBand**: Your realistic estimate of the band score for THIS response (from 4.0 to 9.0).
  2.  **positiveFeedback**: Start with encouragement. Briefly mention 1-2 things the user did well.
  3.  **improvementAreas**: Identify the 2-3 most important areas for improvement. For each area, provide:
      -   **area**: The name of the area (e.g., "Task Achievement", "Pronunciation", "Lexical Resource").
      -   **feedback**: A clear, concise explanation of the issue.
      -   **example**: A specific corrected example from the user's response. For instance, if they wrote "I thinked," the example should be "I thought."
  4.  **modelAnswer**: For Writing tasks, provide a concise, high-quality model answer (around 150 words) that demonstrates a band 8.0-9.0 response to the original question. For other sections, this can be an empty string.

  Analyze the response based on the official IELTS criteria for the '${section}' section. Be specific and actionable. Output only the JSON object.`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: [{ parts: [{ text: prompt }] }],
  });

  const raw = typeof response.text === 'function' ? response.text() : response.text;
  if (!raw) throw new Error("Empty response from Gemini");

  let parsed;
  try {
    parsed = JSON.parse(extractJson(raw));
  } catch (err) {
    console.error("Gemini returned invalid JSON:\n", raw);
    throw new Error("Invalid JSON from AI");
  }

  // Sanitize AI output before schema validation
  if (parsed) {
    if (parsed.estimatedBand == null || Number.isNaN(Number(parsed.estimatedBand))) {
      // Fallback to targetBand or a neutral default
      parsed.estimatedBand = typeof targetBand === 'number' ? targetBand : 6.0;
    } else {
      parsed.estimatedBand = Number(parsed.estimatedBand);
    }
    if (typeof parsed.modelAnswer !== 'string') {
      parsed.modelAnswer = '';
    }
  }

  const validation = FeedbackOutputSchema.safeParse(parsed);
  if (!validation.success) {
    console.error("Schema validation failed:", validation.error.flatten());
    throw new Error(`Schema mismatch: ${validation.error}`);
  }
  return validation.data;
}
