
'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Award, Target, Ear, BookOpen, Pencil, Mic } from 'lucide-react';

export function InitialTestResults({ scores, onProceed }) {
  
  const calculateOverall = () => {
    const scoreValues = Object.values(scores);
    const sum = scoreValues.reduce((total, score) => total + score, 0);
    const avg = sum / scoreValues.length;
    return (Math.round(avg * 2) / 2).toFixed(1);
  };
  
  const overallScore = calculateOverall();

  const sections = [
    { name: 'Listening', score: scores.listening, icon: Ear },
    { name: 'Reading', score: scores.reading, icon: BookOpen },
    { name: 'Writing', score: scores.writing, icon: Pencil },
    { name: 'Speaking', score: scores.speaking, icon: Mic },
  ];

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center p-4">
      <Card className="w-full max-w-2xl text-center">
        <CardHeader>
          <Award className="mx-auto h-16 w-16 text-yellow-500 mb-4" />
          <CardTitle className="text-3xl font-headline">Initial Test Complete!</CardTitle>
          <CardDescription>Here's your baseline score. This will help us tailor your study plan.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-center gap-4 rounded-lg bg-secondary p-6">
            <h3 className="text-xl font-semibold">Overall Estimated Band Score:</h3>
            <p className="text-5xl font-bold text-primary tabular-nums">{overallScore}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {sections.map(section => (
              <div key={section.name} className="p-4 bg-background/50 border rounded-lg text-center">
                <div className="flex items-center justify-center gap-2 text-muted-foreground">
                    <section.icon className="h-5 w-5" />
                    <p className="font-medium">{section.name}</p>
                </div>
                <p className="text-3xl font-bold text-primary tabular-nums">{section.score.toFixed(1)}</p>
              </div>
            ))}
          </div>
        </CardContent>
        <CardFooter className="flex-col">
          <Button onClick={onProceed} size="lg">
            <Target className="mr-2 h-5 w-5" />
            Continue to Set Your Targets
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
