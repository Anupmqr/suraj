
'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { SectionRenderer } from '@/components/section-renderer';
import { Loader2 } from 'lucide-react';

export function PracticeSessionDisplay({ session, onSubmit, isSubmitting }) {
  const { section, questions } = session;
  const [userAnswers, setUserAnswers] = React.useState([]);

  const handleAnswerChange = (index, value) => {
    setUserAnswers(prev => {
      const next = Array.isArray(prev) ? [...prev] : [];
      next[index] = value;
      return next;
    });
  };

  const handleSubmit = async () => {
    const answersArray = Array.isArray(userAnswers) ? [...userAnswers] : [];
    await onSubmit?.(answersArray);
  };

  const renderQuestions = () => {
    return (
      <SectionRenderer 
        section={section}
        questions={questions}
        isLoading={false}
        onAnswerChange={handleAnswerChange}
        userAnswers={userAnswers}
      />
    );
  };

  return (
        <Card className="w-full max-w-4xl mx-auto my-8">
            <CardHeader>
                <CardTitle className="text-2xl font-headline capitalize">{section} Practice Session</CardTitle>
            </CardHeader>
            <CardContent>
                {renderQuestions()}
            </CardContent>
            <CardFooter>
                <Button onClick={handleSubmit} disabled={isSubmitting} size="lg">
                    {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {isSubmitting ? 'Submitting...' : 'Submit Answers'}
                </Button>
            </CardFooter>
        </Card>
    );
}
