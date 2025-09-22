import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Loader2 } from 'lucide-react';
import { MCQQuestion, MixedQuestion, QuestionCard } from '@/components/question-components';
import { SpeakingRecorder } from '@/components/speaking-recorder';
import { ListeningPlayer } from '@/components/listening-player';
import { ReadingPlayer } from '@/components/reading-player';
import { WritingPlayer } from '@/components/writing-player';

export function SectionRenderer({ 
  section, 
  questions, 
  isLoading, 
  onAnswerChange,
  userAnswers = [], // Add userAnswers prop
  speakingRecorderRef, // optional
}) {
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[400px]">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="mt-4 text-muted-foreground">Generating {section} questions...</p>
      </div>
    );
  }

  if (!questions) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[400px]">
        <p className="text-destructive">Failed to load questions. Please try refreshing.</p>
      </div>
    );
  }

  switch(section) {
    case 'listening': {
      return (
        <ListeningPlayer
          questions={questions}
          onAnswerChange={onAnswerChange}
          userAnswers={userAnswers}
        />
      );
    }

    case 'reading':
      return (
        <ReadingPlayer
          questions={questions}
          onAnswerChange={onAnswerChange}
          userAnswers={userAnswers}
        />
      );

    case 'writing':
      return (
        <WritingPlayer
          questions={questions}
          onAnswerChange={onAnswerChange}
          userAnswers={userAnswers}
        />
      );

    case 'speaking':
      return (
        <SpeakingRecorder 
          ref={speakingRecorderRef}
          questions={questions} 
          onAnswerChange={onAnswerChange} 
        />
      );

    default:
      return <p>Section content not implemented.</p>;
  }
}