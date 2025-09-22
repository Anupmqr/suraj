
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
import { useLocalStorage } from '@/hooks/use-local-storage';
import { useRouter } from 'next/navigation';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import { saveTargetsAction } from '@/lib/actions';

export default function TargetsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [profile, setProfile] = useLocalStorage('user-profile', null);
  const [isClient, setIsClient] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);
  
  const [targetScores, setTargetScores] = React.useState({
    listening: 7.0,
    reading: 7.0,
    writing: 7.0,
    speaking: 7.0,
  });

  React.useEffect(() => {
    setIsClient(true);
    if (profile && profile.targetScores) {
      setTargetScores(profile.targetScores);
    }
  }, [profile]);
  
  const handleScoreChange = (section, value) => {
    setTargetScores(prev => ({ ...prev, [section]: value[0] }));
  };

  const calculateOverall = () => {
    const scores = Object.values(targetScores);
    const sum = scores.reduce((total, score) => total + score, 0);
    const avg = sum / scores.length;
    // IELTS rounds to the nearest .5
    return (Math.round(avg * 2) / 2).toFixed(1);
  };
  
  const handleSave = async () => {
    setIsSaving(true);
    const overall = parseFloat(calculateOverall());
    const finalTargetScores = { ...targetScores, overall };
    
    // Save to local storage for quick access
    const updatedProfile = { ...profile, targetScores: finalTargetScores };
    setProfile(updatedProfile);

    // Save to backend
    try {
      const result = await saveTargetsAction({ sessionId: profile.sessionId, targetScores: finalTargetScores });
      if (!result.ok) throw new Error(result.error);
      
      toast({
        title: 'Targets Saved',
        description: 'Let’s start adaptive practice.',
      });
      router.push('/practice');
    } catch (error) {
       toast({
        variant: 'destructive',
        title: 'Error Saving Targets',
        description: 'Could not save targets to the server. Please try again.',
      });
    } finally {
        setIsSaving(false);
    }
  };

  if (!isClient) {
    return (
      <div className="flex flex-col space-y-4 p-4 md:p-8">
        <Skeleton className="h-12 w-1/2 self-center" />
        <Skeleton className="h-8 w-3/4 self-center" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mt-8">
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
        </div>
        <Skeleton className="h-20 w-full mt-4" />
        <Skeleton className="h-12 w-full mt-4" />
      </div>
    );
  }
  
  if (!profile || !profile.initialScores) {
    // If user somehow lands here without completing the initial test, send them back.
    if (isClient) {
        router.push('/');
    }
    return null;
  }
  
  const sections = [
    { id: 'listening', name: 'Listening', icon: Ear, score: profile.initialScores.listening },
    { id: 'reading', name: 'Reading', icon: BookOpen, score: profile.initialScores.reading },
    { id: 'writing', name: 'Writing', icon: Pencil, score: profile.initialScores.writing },
    { id: 'speaking', name: 'Speaking', icon: Mic, score: profile.initialScores.speaking },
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
                  min={4.0}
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
        <CardFooter className="flex flex-col">
          <Button
            onClick={handleSave}
            className="w-full"
            size="lg"
            disabled={isSaving}
          >
            {isSaving ? 'Saving...' : 'Save Targets & Start Practice'}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
