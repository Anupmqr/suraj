'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MixedQuestion } from '@/components/question-components';

export function ReadingPlayer({ questions, onAnswerChange, userAnswers = [] }) {
  // Normalize: accept passages as array or object; fallback to legacy flat shape
  const passagesRaw = Array.isArray(questions?.passages)
    ? questions.passages
    : (questions?.passages && typeof questions.passages === 'object'
        ? Object.values(questions.passages)
        : null);

  const legacy = !passagesRaw || passagesRaw.length === 0;

  const passages = legacy
    ? [{
        passageTitle: 'Reading Passage',
        passageText: typeof questions?.passage === 'string' ? questions.passage : '',
        questions: Array.isArray(questions?.questions) ? questions.questions : [],
      }]
    : passagesRaw.map((p) => ({
        passageTitle: typeof p?.passageTitle === 'string' ? p.passageTitle : 'Reading Passage',
        passageText: typeof p?.passageText === 'string' ? p.passageText : '',
        questions: Array.isArray(p?.questions) ? p.questions : [],
      }));

  // Precompute global offsets so question indexes are unique across passages
  let running = 0;
  const offsets = passages.map(sec => {
    const current = running;
    running += sec.questions.length;
    return current;
  });

  const [activeIdx, setActiveIdx] = React.useState(0);
  const active = passages[activeIdx] || { passageTitle: `Reading Passage ${activeIdx + 1}`, passageText: '', questions: [] };
  const startIndex = offsets[activeIdx] ?? 0;

  const looksLikeHtml = /<[^>]+>/.test(active.passageText || '');

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>
            {active.passageTitle}{!legacy ? ` (${activeIdx + 1} of ${passages.length})` : ''}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="prose max-h-96 overflow-y-auto p-3 rounded-md border bg-background">
            {looksLikeHtml ? (
              <div dangerouslySetInnerHTML={{ __html: active.passageText }} />
            ) : (
              <p className="whitespace-pre-wrap">{active.passageText}</p>
            )}
          </div>

          <div className="space-y-4">
            {(Array.isArray(active.questions) ? active.questions : []).map((q, qIdx) => (
              <MixedQuestion
                key={`${activeIdx}-${qIdx}`}
                question={q}
                index={startIndex + qIdx}
                onAnswerChange={onAnswerChange}
                value={userAnswers[startIndex + qIdx] || ''}
              />
            ))}
          </div>

          {!legacy && (
            <div className="flex items-center justify-between pt-2">
              <Button
                variant="outline"
                onClick={() => setActiveIdx(i => Math.max(0, i - 1))}
                disabled={activeIdx === 0}
              >
                Previous Passage
              </Button>
              <Button
                onClick={() => setActiveIdx(i => Math.min(passages.length - 1, i + 1))}
                disabled={activeIdx >= passages.length - 1}
              >
                Next Passage
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}