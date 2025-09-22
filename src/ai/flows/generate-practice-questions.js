'use server';

import { GoogleGenAI } from "@google/genai";
import { z } from "zod";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

const GeneratePracticeQuestionsInputSchema = z.object({
  targetScore: z.number().describe('The user\'s target IELTS score (0-9).'),
  weaknesses: z.string().describe('A comma-separated list of the user\'s identified weaknesses.'),
});

const GeneratePracticeQuestionsOutputSchema = z.object({
  questions: z.array(z.string()).describe('An array of practice questions tailored to the user\'s weaknesses and target score.'),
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

export async function generatePracticeQuestions(input) {
  const { targetScore, weaknesses } = GeneratePracticeQuestionsInputSchema.parse(input);

  const prompt = `You are an IELTS practice question generator. You will generate practice questions tailored to the user's target score and weaknesses.

Target Score: ${targetScore}
Weaknesses: ${weaknesses}

Generate 3 practice questions that address these weaknesses and are appropriate for the target score. Return the questions as a JSON array of strings.

Example:
{
  "questions": [
    "Question 1",
    "Question 2",
    "Question 3"
  ]
}
`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: [{ parts: [{ text: prompt }] }],
  });
  
  const raw = response.text;
  if (!raw) throw new Error("Empty response from Gemini");

  let parsed;
  try {
    parsed = JSON.parse(extractJson(raw));
  } catch (err) {
    console.error("Gemini returned invalid JSON:\n", raw);
    throw new Error("Invalid JSON from AI");
  }

  const validation = GeneratePracticeQuestionsOutputSchema.safeParse(parsed);
  if (!validation.success) {
    console.error("Schema validation failed:", validation.error.flatten());
    throw new Error(`Schema mismatch: ${validation.error}`);
  }
  return validation.data;
}
