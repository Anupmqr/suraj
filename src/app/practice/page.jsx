
'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Ear, BookOpen, Pencil, Mic, Sparkles, Loader2 } from 'lucide-react';
import * as React from 'react';
import { useLocalStorage } from '@/hooks/use-local-storage';
import { useToast } from '@/hooks/use-toast';
import { getPracticeQuestionsAction, submitPracticeAction } from '@/lib/actions';
import { PracticeSessionDisplay } from '@/components/practice-session-display';
import { PracticeResults } from '@/components/practice-results';
import MediaPermissionsGate from '@/components/media-permissions-gate';

export default function PracticePage() {
    const [profile] = useLocalStorage('user-profile', null);
    const [isLoading, setIsLoading] = React.useState(false);
    const [isSubmitting, setIsSubmitting] = React.useState(false);
    const [activeSession, setActiveSession] = React.useState(null);
    const [sessionResult, setSessionResult] = React.useState(null);
    const [showPermissionsGate, setShowPermissionsGate] = React.useState(false);
    const [pendingSpeakingSection, setPendingSpeakingSection] = React.useState(false);
    const { toast } = useToast();

    const sections = [
        { name: 'Listening', value: 'listening', icon: Ear },
        { name: 'Reading', value: 'reading', icon: BookOpen },
        { name: 'Writing', value: 'writing', icon: Pencil },
        { name: 'Speaking', value: 'speaking', icon: Mic },
    ];

    const startPracticeSession = async (section) => {
        setIsLoading(true);
        setActiveSession(null);
        setSessionResult(null);

        if (!profile?.sessionId) {
            toast({
                variant: 'destructive',
                title: 'Error',
                description: 'Could not identify user session. Please go back to the homepage.',
            });
            setIsLoading(false);
            return;
        }

        try {
            const practiceData = await getPracticeQuestionsAction({ sessionId: profile.sessionId, section });
            console.log('practiceData: ', practiceData);
            setActiveSession(practiceData);
        } catch (error) {
            console.error('Failed to start practice session:', error);
            toast({
                variant: 'destructive',
                title: 'Failed to start practice',
                description: error.message || 'There was an error generating practice questions.',
            });
        } finally {
            setIsLoading(false);
        }
    };

    const handleStartPractice = async (section) => {
        // If speaking section, request permissions first
        if (section === 'speaking') {
            setPendingSpeakingSection(true);
            setShowPermissionsGate(true);
            return;
        }

        await startPracticeSession(section);
    };

    const handlePermissionsGranted = async () => {
        setShowPermissionsGate(false);
        if (pendingSpeakingSection) {
            setPendingSpeakingSection(false);
            // Now start the speaking practice session
            await startPracticeSession('speaking');
        }
    };    const handlePermissionsSkipped = () => {
        setShowPermissionsGate(false);
        setPendingSpeakingSection(false);
        toast({
            variant: 'destructive',
            title: 'Permissions Required',
            description: 'Microphone and camera access are required for the speaking section.',
        });
    };
    
    const handleSubmitPractice = async (userAnswers) => {
        setIsSubmitting(true);
        try {
            const notes = Array.isArray(userAnswers) ? (userAnswers[0] || '') : '';
            const recordings = (Array.isArray(userAnswers) && userAnswers[1]) ? userAnswers[1] : {};

            let speakingAnalysis = null;
            if (activeSession?.section === 'speaking' && Object.keys(recordings).length > 0) {
                const fd = new FormData();
                fd.append('notes', notes);
                for (const partKey in recordings) {
                    if (recordings[partKey] instanceof Blob) {
                        fd.append(partKey, recordings[partKey], `${partKey}.webm`);
                    }
                }
                
                const res = await fetch('/api/speaking/analyze', { method: 'POST', body: fd });
                const data = await res.json();
                
                if (res.ok && data?.analysis) {
                    speakingAnalysis = data.analysis;
                } else {
                    console.warn('Speaking analyze failed:', data?.error || data);
                    toast({ variant: 'destructive', title: 'Speaking Analysis Failed', description: data?.error || 'Could not analyze your recorded audio.' });
                }
                console.log('Speaking analysis:', speakingAnalysis);
            }
            
            const result = await submitPracticeAction({
              practiceSessionId: activeSession.practiceSessionId,
              userAnswers: userAnswers,
              speakingAnalysis,
            });

            console.log('Practice submission result:', result);
            
            setSessionResult(result);
            setActiveSession(null);
            toast({ title: 'Practice Submitted!', description: `You scored ${result.scorePercent}%. Your predicted band is now ${result.predictedBand}.` });
        } catch (error) {
            console.error('Failed to submit practice:', error);
            toast({ variant: 'destructive', title: 'Submission Error', description: 'There was an error submitting your practice session.' });
        } finally {
            setIsSubmitting(false);
        }
    };
    
    const handleTryAgain = () => {
      // Restart the same section
      handleStartPractice(sessionResult.lastSection);
    }
    
    const handleNewSession = () => {
        setActiveSession(null);
        setSessionResult(null);
    }

    if (isLoading) {
        return (
             <div className="flex flex-col items-center justify-center p-4 space-y-4 text-center">
                <Loader2 className="h-12 w-12 animate-spin text-primary" />
                <h1 className="text-2xl font-bold font-headline">Generating Your Personalized Practice...</h1>
                <p className="text-muted-foreground">Our AI is crafting questions just for you. This might take a moment.</p>
            </div>
        )
    }

    if (isSubmitting) {
        return (
            <div className="flex flex-col items-center justify-center p-4 space-y-4 text-center">
                <Loader2 className="h-12 w-12 animate-spin text-primary" />
                <h1 className="text-2xl font-bold font-headline">Analyzing Your Answers...</h1>
                <p className="text-muted-foreground">Our AI is reviewing your submission. Please wait a moment for your feedback.</p>
            </div>
        )
    }
    
    if (activeSession) {
        return <PracticeSessionDisplay session={activeSession} onSubmit={handleSubmitPractice} isSubmitting={isSubmitting} />;
    }

    if (sessionResult) {
            return (
                <PracticeResults
                    result={sessionResult}
                    onTryAgain={() => handleStartPractice(sessionResult.lastSection)}
                    onNewSession={handleNewSession}
                />
            );
    }
    
    return (
        <div className="flex flex-col items-center justify-center p-4 space-y-8">
            {showPermissionsGate && (
                <MediaPermissionsGate
                    open={showPermissionsGate}
                    onGranted={handlePermissionsGranted}
                    onSkip={handlePermissionsSkipped}
                />
            )}
            
            <div className="text-center">
                <h1 className="text-3xl font-bold font-headline">Practice Center</h1>
                <p className="text-muted-foreground">Choose a section to practice or let our AI pick one for you.</p>
            </div>
            
            <div className="w-full max-w-4xl">
                <Button onClick={() => handleStartPractice()} size="lg" className="w-full mb-8">
                    <Sparkles className="mr-2 h-5 w-5" />
                    Smart Start (Practice Weakest Section)
                </Button>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {sections.map((section) => (
                        <Card key={section.name} className="hover:shadow-lg transition-shadow">
                            <CardHeader className="items-center">
                                <section.icon className="h-10 w-10 text-primary mb-2" />
                                <CardTitle>{section.name}</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <Button className="w-full" onClick={() => handleStartPractice(section.value)}>
                                    Practice {section.name}
                                </Button>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            </div>
        </div>
    );
}
