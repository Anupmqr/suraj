"use server";

import { GoogleGenAI } from "@google/genai";
import fs from "fs/promises";
import path from "path";
import wav from "wav";
import { z } from "zod";

// ───────────────────────────────────────────────────────────────────────────────
// Instantiate client
// ───────────────────────────────────────────────────────────────────────────────
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

// ───────────────────────────────────────────────────────────────────────────────
// Zod Schemas
// ───────────────────────────────────────────────────────────────────────────────
const GenerateInitialTestQuestionsInputSchema = z.object({
  section: z.enum(["listening", "reading", "writing", "speaking"]),
  difficulty: z.string().optional(),
  currentBand: z.number().optional(),
  targetBand: z.number().optional(),
  weaknesses: z.array(z.string()).optional(),
});

const ListeningQuestionSchema = z.object({
  type: z.string().optional(),
  question: z.string(),
  options: z.array(z.string()).optional(), // only for MCQ
  correctAnswer: z.string(),
  explanation: z.string(),
});

const ListeningSectionSchema = z.object({
  sectionNumber: z.number(),
  audioTranscript: z.string(),
  audioUrl: z.string(),
  questions: z.array(ListeningQuestionSchema).min(1),
});

const ListeningOutputSchema = z.object({
  sections: z.array(ListeningSectionSchema).min(4),
});

const ReadingQuestionSchema = z.object({
  type: z.string().optional(),
  question: z.string(),
  options: z.array(z.string()).optional(),
  answer: z.string().optional(),
  rationale: z.string().optional(),
});

const ReadingPassageSchema = z.object({
  passageTitle: z.string(),
  passageText: z.string(),
  questions: z.array(ReadingQuestionSchema).min(1),
});

const ReadingOutputSchema = z.object({
  // IELTS Academic Reading has 3 passages
  passages: z.array(ReadingPassageSchema).min(3),
});

const WritingTaskSchema = z.object({
  taskPrompt: z.string(),
  wordLimit: z.union([z.string(), z.number()]),
});

const WritingOutputSchema = z.object({
  task1: WritingTaskSchema,
  task2: WritingTaskSchema,
  evaluationCriteria: z.array(z.string()),
});

const SpeakingOutputSchema = z.object({
  part1: z.array(z.string()),
  part2: z.object({
    topic: z.string(),
    points: z.array(z.string()),
  }),
  part3: z.array(z.string()),
});

// ───────────────────────────────────────────────────────────────────────────────
// Utility: Extract JSON from AI output
// ───────────────────────────────────────────────────────────────────────────────
function extractJson(text) {
  const fenced =
    text.match(/```json\s*([\s\S]*?)```/i) || text.match(/```([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();
  const first = text.indexOf("{");
  const last = text.lastIndexOf("}");
  if (first !== -1 && last !== -1 && last > first) {
    return text.slice(first, last + 1).trim();
  }
  return text.trim();
}

// ───────────────────────────────────────────────────────────────────────────────
// Utility: Append JSON to a file instead of overwriting (preserve history)
// - If file contains an object, we keep latest at top-level and move previous
//   versions into an array under `_history`.
// - If file contains an array, we push the new entry.
// - If file doesn't exist or is invalid JSON, we write the new entry as-is.
// ───────────────────────────────────────────────────────────────────────────────
async function appendJsonWithHistory(filePath, newData, historyKey = "_history") {
  try {
    const existingText = await fs.readFile(filePath, "utf-8");
    let existing;
    try {
      existing = JSON.parse(existingText);
    } catch {
      existing = null;
    }

    if (Array.isArray(existing)) {
      const updated = [...existing, newData];
      await fs.writeFile(filePath, JSON.stringify(updated, null, 2), "utf-8");
      return updated;
    }

    if (existing && typeof existing === "object") {
      const prevHistory = Array.isArray(existing[historyKey])
        ? existing[historyKey]
        : [existing];
      const updated = { ...newData, [historyKey]: prevHistory.concat([newData]) };
      await fs.writeFile(filePath, JSON.stringify(updated, null, 2), "utf-8");
      return updated;
    }

    // No valid existing JSON, just write the new object
    await fs.writeFile(filePath, JSON.stringify(newData, null, 2), "utf-8");
    return newData;
  } catch (err) {
    // Probably file doesn't exist yet
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(newData, null, 2), "utf-8");
    return newData;
  }
}

// ───────────────────────────────────────────────────────────────────────────────
// Utility: Save PCM as proper WAV
// ───────────────────────────────────────────────────────────────────────────────
async function saveWaveFile(
  filename,
  pcmBuffer,
  channels = 1,
  sampleRate = 24000,
  sampleWidth = 2
) {
  return new Promise((resolve, reject) => {
    const writer = new wav.FileWriter(filename, {
      channels,
      sampleRate,
      bitDepth: sampleWidth * 8,
    });
    writer.on("finish", resolve);
    writer.on("error", reject);
    writer.write(pcmBuffer);
    writer.end();
  });
}

// ───────────────────────────────────────────────────────────────────────────────
// TTS: Generate audio & wrap into WAV (ensure unique filenames)
// ───────────────────────────────────────────────────────────────────────────────
async function generateAudioFromTranscript(transcript, fileBase = "listening") {
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ parts: [{ text: transcript }] }],
    config: {
      responseModalities: ["AUDIO"],
      speechConfig: {
        voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } },
      },
    },
  });

  const data = response?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!data) throw new Error("No audio data from Gemini TTS");

  const audioBuffer = Buffer.from(data, "base64");

  const publicDir = path.join(process.cwd(), "public");
  await fs.mkdir(publicDir, { recursive: true });

  const fileName = `${fileBase}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}.wav`;
  const filePath = path.join(publicDir, fileName);

  await saveWaveFile(filePath, audioBuffer);

  console.log(`✅ Audio saved: ${filePath}`);
  return `/${fileName}`;
}

// ───────────────────────────────────────────────────────────────────────────────
// Utility: Normalize Gemini response to text across SDK shapes
// ───────────────────────────────────────────────────────────────────────────────
function getResultText(result) {
  try {
    if (!result) return null;
    if (result.response && typeof result.response.text === "function") {
      return result.response.text();
    }
    if (typeof result.text === "function") {
      return result.text();
    }
    const parts = result?.candidates?.[0]?.content?.parts;
    if (Array.isArray(parts)) {
      const stitched = parts
        .map((p) => (p && typeof p.text === "string" ? p.text : ""))
        .join("");
      if (stitched.trim()) return stitched;
    }
    if (Array.isArray(result?.candidates)) {
      const combined = result.candidates
        .map((c) =>
          Array.isArray(c?.content?.parts)
            ? c.content.parts
              .map((p) => (p && typeof p.text === "string" ? p.text : ""))
              .join("")
            : ""
        )
        .join("");
      if (combined.trim()) return combined;
    }
    if (typeof result.output_text === "string" && result.output_text.trim()) {
      return result.output_text;
    }
  } catch { }
  return null;
}

// ───────────────────────────────────────────────────────────────────────────────
// Get validated JSON from Gemini with Retries
// ───────────────────────────────────────────────────────────────────────────────
async function getJsonFromGemini(prompt, schema, model = "gemini-2.5-flash") {
  let attempts = 0;
  const maxAttempts = 3;

  while (attempts < maxAttempts) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [{ parts: [{ text: prompt }] }],
      });

      const raw = getResultText(response);
      if (!raw) throw new Error("Empty response from Gemini");

      let parsed;
      try {
        parsed = JSON.parse(extractJson(raw));
      } catch (err) {
        console.error("Gemini returned invalid JSON:\n", raw);
        throw new Error("Invalid JSON from AI");
      }

      const validation = schema.safeParse(parsed);
      if (!validation.success) {
        console.error("Schema validation failed:", validation.error.flatten());
        throw new Error(`Schema mismatch: ${validation.error}`);
      }
      return validation.data;
    } catch (error) {
      attempts++;
      console.error(
        `Attempt ${attempts} failed for getJsonFromGemini:`,
        error.message
      );
      if (attempts >= maxAttempts) {
        throw new Error(
          `Failed to get a valid response from AI after ${maxAttempts} attempts.`
        );
      }
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempts));
    }
  }
}

// ───────────────────────────────────────────────────────────────────────────────
// Utility: Normalize Listening Data
// ───────────────────────────────────────────────────────────────────────────────
function normalizeListeningData(data) {
  const rawSections = Array.isArray(data?.sections)
    ? data.sections
    : data?.sections && typeof data.sections === "object"
      ? Object.values(data.sections)
      : [];
  const sections = rawSections.map((s, idx) => ({
    sectionNumber: Number.isFinite(Number(s?.sectionNumber))
      ? Number(s.sectionNumber)
      : idx + 1,
    audioTranscript:
      typeof s?.audioTranscript === "string" ? s.audioTranscript : "",
    audioUrl: typeof s?.audioUrl === "string" ? s.audioUrl : "",
    questions: Array.isArray(s?.questions) ? s.questions : [],
  }));
  return { sections };
}

// ───────────────────────────────────────────────────────────────────────────────
// Main Export
// ───────────────────────────────────────────────────────────────────────────────
export async function generateInitialTestQuestions(input) {
  const { section, difficulty, currentBand, targetBand, weaknesses } =
    GenerateInitialTestQuestionsInputSchema.parse(input);

  switch (section) {
    case "listening": {
      const listeningPrompt = `
You are an IELTS Academic Listening test generator.

User profile: currentBand=${currentBand || "N/A"}, targetBand=${targetBand || "N/A"}, difficulty=${difficulty}.
${weaknesses && weaknesses.length > 0 ? `Focus more on: ${weaknesses.join(", ")}.` : ""}

Produce a complete Listening test with 4 sections (total 40 questions).

Section context requirements (match real IELTS):
- Section 1: A conversation between two speakers in an everyday social situation (e.g., booking, enquiries, services). Use speaker labels "A:" and "B:". Keep language practical and informal.
- Section 2: A monologue in an everyday context (e.g., tour guide talk, public announcement, service information). No dialogue; one speaker.
- Section 3: A discussion among 2–4 speakers in an academic setting (e.g., students discussing an assignment with a tutor). Use labels like "Student A:", "Student B:", "Tutor:".
- Section 4: An academic lecture/monologue (e.g., a university lecture on a subject). Formal tone; one speaker.

For each section strictly produce:
- sectionNumber: 1..4
- audioTranscript: 150–220 words following the section context above; natural pacing and content; include minimal filler words, avoid fluff
- audioUrl: "will be generated"
- questions: exactly 10, using only these types: MCQ, Completion
  - MCQ: { "type": "MCQ", "question": "string", "options": ["A. ...","B. ...","C. ...","D. ..."], "correctAnswer": "A|B|C|D", "explanation": "≤25 words" }
  - Completion: { "type": "Completion", "question": "string", "correctAnswer": "string (1–3 words/number)", "explanation": "≤20 words" }

Question ordering:
- Ensure the 10 questions follow the transcript logically (in order of mention).

Output rules:
- Return STRICT JSON only. No markdown, no code fences, no comments.
- Use plain double quotes, valid JSON, no trailing commas.
- Ensure exactly 4 sections × 10 questions each.

Required output shape:
{
  "sections": [
    { "sectionNumber": 1, "audioTranscript": "...", "audioUrl": "will be generated", "questions": [ { /* 10 items */ } ] },
    { "sectionNumber": 2, "audioTranscript": "...", "audioUrl": "will be generated", "questions": [ { /* 10 items */ } ] },
    { "sectionNumber": 3, "audioTranscript": "...", "audioUrl": "will be generated", "questions": [ { /* 10 items */ } ] },
    { "sectionNumber": 4, "audioTranscript": "...", "audioUrl": "will be generated", "questions": [ { /* 10 items */ } ] }
  ]
}`.trim();
    // const listeningPrompt = `
    //   You are an IELTS Listening test generator.

    //   User: currentBand=${currentBand || "N/A"}, targetBand=${targetBand || "N/A"
    //           }, difficulty=${difficulty}.
    //   ${weaknesses && weaknesses.length > 0
    //             ? `Emphasize weaknesses: ${weaknesses.join(", ")}.`
    //             : ""
    //           }

    //   Produce a FULL IELTS Listening test with 4 sections.

    //   Each section:
    //   - sectionNumber: 1..4
    //   - audioTranscript: 150–250 words
    //   - audioUrl: "will be generated"
    //   - questions: exactly 10; mix MCQ, completion, matching
    //   MCQ format: { "type": "MCQ", "question": "...", "options": ["A. ...","B. ...","C. ...","D. ..."], "correctAnswer": "A|B|C|D", "explanation": "..." }
    //   Non-MCQ format: { "type": "Completion|Matching", "question": "...", "correctAnswer": "string", "explanation": "..." }

    //   STRICT JSON:
    //   { "sections": [
    //     { "sectionNumber": 1, "audioTranscript": "...", "audioUrl": "will be generated", "questions": [ { ...10 } ] },
    //     { "sectionNumber": 2, "audioTranscript": "...", "audioUrl": "will be generated", "questions": [ { ...10 } ] },
    //     { "sectionNumber": 3, "audioTranscript": "...", "audioUrl": "will be generated", "questions": [ { ...10 } ] },
    //     { "sectionNumber": 4, "audioTranscript": "...", "audioUrl": "will be generated", "questions": [ { ...10 } ] }
    //   ] }
    //   `.trim();
      const listeningData = await getJsonFromGemini(listeningPrompt, ListeningOutputSchema);
      // Generate audio for each section
      for (const section of listeningData.sections) {
        const audioUrl = await generateAudioFromTranscript(section.audioTranscript);
        section.audioUrl = audioUrl;
      }
      const listeningFilePath = path.join(
        process.cwd(),
        "public",
        `listeningData_${difficulty}.json`
      );
  await appendJsonWithHistory(listeningFilePath, listeningData);
      // const listeningFileContent = await fs.readFile(
      //   listeningFilePath,
      //   "utf-8"
      // );
      // const listeningDataRaw = JSON.parse(listeningFileContent);
      // const listeningData = normalizeListeningData(listeningDataRaw);
      return listeningData;
    }

    case "reading": {
      // const prompt = `
      // You are an IELTS Reading generator.
      // User: currentBand=${currentBand || 'N/A'}, targetBand=${targetBand || 'N/A'}, difficulty=${difficulty}.
      // Passage topic should be a common IELTS theme; vocabulary aligned to level.
      // Create 6 questions mixing MCQ, TrueFalseNotGiven, MatchingHeadings. For MCQs, the correctAnswer should be just the letter (e.g., "A"). The options should be prefixed with the letter (e.g., "A. The answer").
      // Output STRICTLY a single JSON object (no markdown):
      // {
      //   "passage": "string (~300-400 words)",
      //   "questions": [
      //     {
      //       "type": "MCQ | TrueFalseNotGiven | MatchingHeadings",
      //       "question": "string",
      //       "options": ["optional array of strings for MCQ"],
      //       "correctAnswer": "string",
      //       "explanation": "string"
      //     }
      //   ]
      // }`.trim();
      const readingPrompt = `
You are an IELTS Academic Reading test generator.

User profile: currentBand=${currentBand || "N/A"}, targetBand=${targetBand || "N/A"}, difficulty=${difficulty}.

Produce a complete Academic Reading test with exactly 3 passages (700–900 words each) and a total of 40 questions distributed as [13, 13, 14] across the passages.

For each passage include:
- passageTitle: concise and relevant to the passage topic
- passageText: 700–900 words
- questions: array of items using these types only: MCQ, TFNG, MatchingHeadings, SentenceCompletion, ShortAnswer
- IMPORTANT: In every question object, postfix the "question" text with the type in square brackets for clarity. Examples: "[MCQ] ...", "[TFNG] ...", "[MatchingHeadings] ...", "[SentenceCompletion] ...", "[ShortAnswer] ...".

Answer/option rules by type:
- MCQ: options must be ["A. ...","B. ...","C. ...","D. ..."], and answer must be one of "A","B","C","D". Provide rationale ≤20 words.
- TFNG: answer must be exactly one of "True","False","Not Given". Provide rationale ≤20 words.
- MatchingHeadings: include options as a list of headings like ["i. ...","ii. ...","iii. ...",...]; answer must be the key (e.g., "i"). Provide rationale ≤20 words.
- SentenceCompletion: answer is a short string (1–3 words). Provide rationale ≤20 words.
- ShortAnswer: answer is a short string (≤3 words). Provide rationale ≤20 words.

Output rules:
- Return STRICT JSON only. No markdown, no code fences, no comments.
- Use plain double quotes, valid JSON, no trailing commas.
- Ensure total questions sum to 40 with distribution [13,13,14].

Required output shape:
{
  "passages": [
    {
      "passageTitle": "string",
      "passageText": "string",
      "questions": [
        {
          "type": "MCQ|TFNG|MatchingHeadings|SentenceCompletion|ShortAnswer",
          "question": "string",
          "options": ["A. ...","B. ...","C. ...","D. ..."],
          "answer": "A|B|C|D|True|False|Not Given|i|ii|iii|...|<short string>",
          "rationale": "string (≤20 words)"
        }
      ]
    }
  ]
}`.trim();

      // const readingData = await getJsonFromGemini(readingPrompt, ReadingOutputSchema);

      const readingFilePath = path.join(
        process.cwd(),
        "public",
        `readingData_${difficulty}.json`
      );
      const readingData = await getJsonFromGemini(readingPrompt, ReadingOutputSchema);
  await appendJsonWithHistory(readingFilePath, readingData);
      // const readingFileContent = await fs.readFile(readingFilePath, "utf-8");
      // const readingData = JSON.parse(readingFileContent);
      return readingData;
      // return await getJsonFromGemini(prompt, ReadingOutputSchema);
    }

    case "writing": {
      // 
    const writingPrompt = `
You are an IELTS Academic Writing test generator.

User profile: currentBand=${currentBand || 'N/A'}, targetBand=${targetBand || 'N/A'}, difficulty=${difficulty}.

Produce BOTH Writing tasks with clear prompts:
- Task 1 (Academic):  Descriptive essay. Provide:
  - taskPrompt: a specific, balanced prompt inviting an opinion and supporting reasons
  - wordLimit: "150 words minimum"
- Task 2 (Academic): Argumentative/discursive essay. Provide:
  - taskPrompt: a specific, balanced prompt inviting an opinion and supporting reasons
  - wordLimit: "250 words minimum"

Also provide the fixed evaluation criteria list for grading answers:
["Task Response","Coherence and Cohesion","Lexical Resource","Grammatical Range and Accuracy"].

Output rules:
- Return STRICT JSON only. No markdown, no code fences, no comments.
- Use plain double quotes, valid JSON, no trailing commas.

Required output shape:
{
  "task1": { "taskPrompt": "string", "wordLimit": "250 words minimum" },
  "task2": { "taskPrompt": "string", "wordLimit": "250 words minimum" },
  "evaluationCriteria": ["Task Response","Coherence and Cohesion","Lexical Resource","Grammatical Range and Accuracy"]
}`.trim();

const writingData = await getJsonFromGemini(writingPrompt, WritingOutputSchema);

      const writingFilePath = path.join(
        process.cwd(),
        "public",
        `writingData_${difficulty}.json`
      );
  await appendJsonWithHistory(writingFilePath, writingData);
      // const writingFileContent = await fs.readFile(writingFilePath, "utf-8");
      // const writingData = JSON.parse(writingFileContent);
      return writingData;
    }

    case "speaking": {
      const speakingPrompt = `
You are an IELTS Speaking test generator.

User profile: currentBand=${currentBand || "N/A"}, targetBand=${targetBand || "N/A"}, difficulty=${difficulty}.

Generate an IELTS-style speaking set:
- part1: 5 short warm-up questions
- part2: one cue card with { topic, points: 3 bullet points }
- part3: 5 deeper discussion questions

Output rules:
- Return STRICT JSON only. No markdown, no code fences, no comments.
- Use plain double quotes, valid JSON, no trailing commas.

Required output shape:
{
  "part1": ["string", "string", "string", "string", "string"],
  "part2": { "topic": "string", "points": ["string", "string", "string"] },
  "part3": ["string", "string", "string", "string", "string"]
}`.trim();

      const speakingFilePath = path.join(
        process.cwd(),
        "public",
        `speakingData_${difficulty}.json`
      );
      const speakingData = await getJsonFromGemini(speakingPrompt, SpeakingOutputSchema);
  await appendJsonWithHistory(speakingFilePath, speakingData);
      // const speakingFileContent = await fs.readFile(speakingFilePath, "utf-8");
      // const speakingData = JSON.parse(speakingFileContent);
      return speakingData;
      // return await getJsonFromGemini(prompt, SpeakingOutputSchema);
    }

    default:
      throw new Error(`Unknown section: ${section}`);
  }
}