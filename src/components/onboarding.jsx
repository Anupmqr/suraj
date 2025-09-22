'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { Label } from '@/components/ui/label';
import { Target, BookOpen, Mic, Pencil, Ear } from 'lucide-react';

export function Onboarding({ onComplete, initialScores }) {
  const [targetScores, setTargetScores] = React.useState({
    listening: 7.5,
    reading: 7.5,
    writing: 7.0,
    speaking: 7.0,
  });

  const handleScoreChange = (section, value) => {
    setTargetScores(prev => ({ ...prev, [section]: value[0] }));
  };

  const calculateOverall = () => {
    const scores = Object.values(targetScores);
    const sum = scores.reduce((total, score) => total + score, 0);
    const avg = sum / scores.length;
    return (Math.round(avg * 2) / 2).toFixed(1);
  };

  const sections = [
    { id: 'listening', name: 'Listening', icon: Ear, score: initialScores.listening },
    { id: 'reading', name: 'Reading', icon: BookOpen, score: initialScores.reading },
    { id: 'writing', name: 'Writing', icon: Pencil, score: initialScores.writing },
    { id: 'speaking', name: 'Speaking', icon: Mic, score: initialScores.speaking },
  ];

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center p-4">
      <Card className="w-full max-w-2xl shadow-lg">
        <CardHeader className="items-center text-center">
          <Target className="mb-4 h-12 w-12 text-primary" />
          <CardTitle className="text-2xl font-headline">
            Set Your Target Scores
          </CardTitle>
          <CardDescription>
            Based on your initial test, let's set your goals for each section.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            {sections.map(section => (
              <div key={section.id} className="space-y-3 rounded-lg border p-4">
                <Label htmlFor={section.id} className="flex items-center gap-2 text-lg font-medium">
                  <section.icon className="h-5 w-5" />
                  {section.name}
                </Label>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Initial: {section.score.toFixed(1)}</span>
                  <span className="text-xl font-bold text-primary tabular-nums">
                    {targetScores[section.id].toFixed(1)}
                  </span>
                </div>
                <Slider
                  id={section.id}
                  value={[targetScores[section.id]]}
                  onValueChange={(value) => handleScoreChange(section.id, value)}
                  min={0}
                  max={9}
                  step={0.5}
                />
              </div>
            ))}
          </div>
          <div className="mt-6 flex items-center justify-center gap-4 rounded-lg bg-secondary p-4">
            <h3 className="text-lg font-semibold">Overall Target Band Score:</h3>
            <p className="text-4xl font-bold text-primary tabular-nums">{calculateOverall()}</p>
          </div>
        </CardContent>
        <CardFooter>
          <Button
            onClick={() => onComplete({ ...targetScores, overall: parseFloat(calculateOverall()) })}
            className="w-full"
            size="lg"
          >
            Confirm Targets & Go to Dashboard
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
