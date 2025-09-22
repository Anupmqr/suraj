'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TextQuestion, QuestionCard } from '@/components/question-components';

function normalizeWritingData(data) {
  if (!data || typeof data !== 'object') return [];

  const mapItem = (item, idx) => {
    if (!item || typeof item !== 'object') item = {};
    const title =
      (typeof item.title === 'string' && item.title) ||
      (typeof item.taskType === 'string' && item.taskType) ||
      (typeof item.heading === 'string' && item.heading) ||
      `Writing Task ${idx + 1}`;
    const prompt =
      (typeof item.prompt === 'string' && item.prompt) ||
      (typeof item.task === 'string' && item.task) ||
      (typeof item.instructions === 'string' && item.instructions) ||
      (typeof item.question === 'string' && item.question) ||
      '';
    const wordLimit =
      (typeof item.wordLimit === 'string' || typeof item.wordLimit === 'number')
        ? item.wordLimit
        : (typeof item.minWords === 'number' ? item.minWords : null);
    const criteria = Array.isArray(item.evaluationCriteria)
      ? item.evaluationCriteria
      : (Array.isArray(item.criteria) ? item.criteria : []);
    return { title, prompt, wordLimit, criteria };
  };

  if (Array.isArray(data.tasks)) return data.tasks.map(mapItem);
  if (data.tasks && typeof data.tasks === 'object') return Object.values(data.tasks).map(mapItem);
  if (Array.isArray(data.sections)) return data.sections.map(mapItem);
  if (data.sections && typeof data.sections === 'object') return Object.values(data.sections).map(mapItem);
  if (Array.isArray(data.prompts)) return data.prompts.map((p, i) => mapItem({ prompt: typeof p === 'string' ? p : '' }, i));

  // New schema: { task1: { taskPrompt, wordLimit }, task2: {...}, evaluationCriteria: [...] }
  if (data.task1 || data.task2) {
    const tasks = [];
    if (data.task1) tasks.push({
      title: 'Writing Task 1',
      prompt: typeof data.task1.taskPrompt === 'string' ? data.task1.taskPrompt : '',
      wordLimit: data.task1.wordLimit ?? null,
      evaluationCriteria: Array.isArray(data.evaluationCriteria) ? data.evaluationCriteria : [],
    });
    if (data.task2) tasks.push({
      title: 'Writing Task 2',
      prompt: typeof data.task2.taskPrompt === 'string' ? data.task2.taskPrompt : '',
      wordLimit: data.task2.wordLimit ?? null,
      evaluationCriteria: Array.isArray(data.evaluationCriteria) ? data.evaluationCriteria : [],
    });
    return tasks.map((t, i) => mapItem({
      title: t.title,
      prompt: t.prompt,
      wordLimit: t.wordLimit,
      evaluationCriteria: t.evaluationCriteria,
    }, i));
  }

  // Legacy single shape
  if (typeof data.task === 'string' || typeof data.wordLimit === 'string' || Array.isArray(data.evaluationCriteria)) {
    return [mapItem({
      title: 'Writing Task',
      prompt: data.task || '',
      wordLimit: data.wordLimit || null,
      evaluationCriteria: Array.isArray(data.evaluationCriteria) ? data.evaluationCriteria : [],
    }, 0)];
  }

  return [];
}

export function WritingPlayer({ questions, onAnswerChange, userAnswers = [] }) {
  const tasks = normalizeWritingData(questions);
  const legacy = tasks.length === 0;

  const normalized = legacy
    ? [{ title: 'Writing Task', prompt: typeof questions?.task === 'string' ? questions.task : '', wordLimit: questions?.wordLimit ?? null, criteria: Array.isArray(questions?.evaluationCriteria) ? questions.evaluationCriteria : [] }]
    : tasks;

  const [activeIdx, setActiveIdx] = React.useState(0);

  // One answer per task; compute offsets
  const offsets = normalized.map((_, i) => i);
  const active = normalized[activeIdx] || { title: `Writing Task ${activeIdx + 1}`, prompt: '', wordLimit: null, criteria: [] };
  const answerIndex = offsets[activeIdx] ?? activeIdx;

  // Handle navigation with clearing for task 2
  const handleNext = () => {
    const nextIdx = Math.min(normalized.length - 1, activeIdx + 1);
    setActiveIdx(nextIdx);
    
    // Clear the answer box when moving to task 2 (index 1)
    if (nextIdx === 1) {
      onAnswerChange(1, '');
    }
  };

  const wordHint = (() => {
    const wl = active.wordLimit;
    if (wl == null || wl === '') return '';
    if (typeof wl === 'number') return `Write at least ${wl} words.`;
    const digits = String(wl).match(/\d+/)?.[0];
    return digits ? `Write at least ${digits} words.` : String(wl);
  })();

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>
            {active.title}{!legacy ? ` (${activeIdx + 1} of ${normalized.length})` : ''}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {active.prompt && (
            <div className="rounded-md border p-3 bg-background whitespace-pre-wrap">
              {active.prompt}
            </div>
          )}

          {wordHint && (
            <p className="text-sm text-muted-foreground">{wordHint}</p>
          )}

          {Array.isArray(active.criteria) && active.criteria.length > 0 && (
            <div className="space-y-1">
              <p className="text-sm font-medium">Evaluation criteria:</p>
              <ul className="list-disc pl-5 text-sm text-muted-foreground">
                {active.criteria.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
          )}

          <QuestionCard question="Your response" index={answerIndex}>
            <TextQuestion
              placeholder="Begin writing your response here..."
              rows={20}
              questionIndex={answerIndex}
              onAnswerChange={onAnswerChange}
              value={userAnswers[answerIndex] || ''}
            />
          </QuestionCard>

          {normalized.length > 1 && (
            <div className="flex items-center justify-between pt-2">
              <Button
                variant="outline"
                onClick={() => setActiveIdx(i => Math.max(0, i - 1))}
                disabled={activeIdx === 0}
              >
                Previous Task
              </Button>
              <Button
                onClick={handleNext}
                disabled={activeIdx >= normalized.length - 1}
              >
                Next Task
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default WritingPlayer;