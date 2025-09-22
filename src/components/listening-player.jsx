'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { QuestionCard, MCQQuestion, TextQuestion } from '@/components/question-components';

export function ListeningPlayer({ questions, onAnswerChange, userAnswers = [] }) {
  // Normalize sections: accept array or object; fallback to legacy flat shape
  const sectionsRaw = Array.isArray(questions?.sections)
    ? questions.sections
    : (questions?.sections && typeof questions.sections === 'object'
        ? Object.values(questions.sections)
        : null);

  const legacy = !sectionsRaw || sectionsRaw.length === 0;

  const sections = legacy
    ? [{
        sectionNumber: 1,
        audioTranscript: '',
        audioUrl: typeof questions?.audioUrl === 'string' ? questions.audioUrl : '',
        questions: Array.isArray(questions?.questions) ? questions.questions : [],
      }]
    : sectionsRaw.map((s, i) => ({
        sectionNumber: Number.isFinite(Number(s?.sectionNumber)) ? Number(s.sectionNumber) : i + 1,
        audioTranscript: typeof s?.audioTranscript === 'string' ? s.audioTranscript : '',
        audioUrl: typeof s?.audioUrl === 'string' ? s.audioUrl : '',
        questions: Array.isArray(s?.questions) ? s.questions : [],
      }));

  // Precompute global offsets so questionIndex is unique across all sections
  let running = 0;
  const offsets = sections.map(sec => {
    const current = running;
    running += sec.questions.length;
    return current;
  });

  const [activeIdx, setActiveIdx] = React.useState(0);
  const active = sections[activeIdx] || { sectionNumber: activeIdx + 1, audioUrl: '', questions: [] };
  const startIndex = offsets[activeIdx] ?? 0;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>
            Listening Section {active.sectionNumber} {legacy ? '' : `of ${sections.length}`}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {active.audioUrl ? (
            <audio controls src={active.audioUrl} className="w-full">
              Your browser does not support the audio element.
            </audio>
          ) : (
            <p className="text-sm text-muted-foreground">Audio not available.</p>
          )}

          {/* {active.audioTranscript && (
            <details className="text-sm text-muted-foreground">
              <summary className="cursor-pointer">Show transcript</summary>
              <p className="mt-2 whitespace-pre-wrap">{active.audioTranscript}</p>
            </details>
          )} */}

          <div className="space-y-4">
            {(Array.isArray(active.questions) ? active.questions : []).map((q, qIdx) => (
              <QuestionCard
                key={`${activeIdx}-${qIdx}`}
                question={`${q?.question ?? 'Question'}${q?.type ? ` (${q.type})` : ''}`}
                index={startIndex + qIdx}
              >
                {Array.isArray(q?.options) && q.options.length > 0 ? (
                  <MCQQuestion
                    options={q.options}
                    questionIndex={startIndex + qIdx}
                    onAnswerChange={onAnswerChange}
                  />
                ) : (
                  <TextQuestion
                    placeholder="Your answer..."
                    questionIndex={startIndex + qIdx}
                    onAnswerChange={onAnswerChange}
                    value={userAnswers[startIndex + qIdx] || ''}
                  />
                )}
              </QuestionCard>
            ))}
          </div>

          {!legacy && (
            <div className="flex items-center justify-between pt-2">
              <Button
                variant="outline"
                onClick={() => setActiveIdx(i => Math.max(0, i - 1))}
                disabled={activeIdx === 0}
              >
                Previous Section
              </Button>
              <Button
                onClick={() => setActiveIdx(i => Math.min(sections.length - 1, i + 1))}
                disabled={activeIdx >= sections.length - 1}
              >
                Next Section
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}