
'use server';

import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import wav from 'wav';
import { Buffer } from 'buffer';

const GenerateAudioFeedbackInputSchema = z.string();

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

async function saveWaveFile(pcmBuffer, channels = 1, sampleRate = 24000, sampleWidth = 2) {
  return new Promise((resolve, reject) => {
    try {
      const writer = new wav.Writer({
        channels,
        sampleRate,
        bitDepth: sampleWidth * 8,
      });

      const bufs = [];
      writer.on('data', (chunk) => bufs.push(chunk));
      writer.on('end', () => resolve(Buffer.concat(bufs).toString('base64')));
      writer.on('error', reject);

      writer.write(pcmBuffer);
      writer.end();
    } catch (err) {
      reject(err);
    }
  });
}

export async function generateAudioFeedback(text) {
  const validatedText = GenerateAudioFeedbackInputSchema.parse(text);

  try {
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-preview-tts',
        contents: [{ parts: [{ text: validatedText }] }],
        config: {
            responseModalities: ["AUDIO"],
            speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName: "Algenib" } },
            },
        },
    });

    const data = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!data) throw new Error('No audio data from Gemini TTS');

    const pcmBuffer = Buffer.from(data, 'base64');
    const wavBase64 = await saveWaveFile(pcmBuffer);

    return wavBase64;
  } catch (error) {
    console.error('ERROR generating audio feedback:', error);
    throw new Error('Failed to synthesize speech with Gemini.');
  }
}
