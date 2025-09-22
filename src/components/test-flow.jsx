'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Clock, Ear, BookOpen, Mic, Pencil, Loader2, Shield, PlayCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { getInitialTestQuestionsAction, submitFullTestSectionAction } from '@/lib/actions';
import { useLocalStorage } from '@/hooks/use-local-storage';
import { SpeakingRecorder } from '@/components/speaking-recorder';
import { QuestionCard, MCQQuestion, TextQuestion } from '@/components/question-components';
import { TabSwitchWarning } from '@/components/tab-switch-warning';
import { ListeningPlayer } from '@/components/listening-player';
import { ReadingPlayer } from '@/components/reading-player';
import { WritingPlayer } from '@/components/writing-player';

const SECTION_DURATIONS = {
  listening: 30 * 60,
  reading: 60 * 60,
  writing: 60 * 60,
  speaking: 15 * 60,
};

const testSections = [
  { value: 'listening', label: 'Listening', icon: Ear },
  { value: 'reading', label: 'Reading', icon: BookOpen },
  { value: 'writing', label: 'Writing', icon: Pencil },
  { value: 'speaking', label: 'Speaking', icon: Mic },
];

export function TestFlow({ onFinish, isInitialTest, exitCount, onFullscreenExit, testContainerRef }) {
  const [currentSectionIndex, setCurrentSectionIndex] = React.useState(0);
  const [timeLeft, setTimeLeft] = React.useState(SECTION_DURATIONS.listening);
  
  const [questions, setQuestions] = React.useState(null);
  const [isLoading, setIsLoading] = React.useState(false);
  const [sectionAnswers, setSectionAnswers] = React.useState({});
  const [warningCount, setWarningCount] = React.useState(0);
  const { toast } = useToast();
  const [profile] = useLocalStorage('user-profile', null);

  const currentSection = testSections[currentSectionIndex].value;
  const speakingRecorderRef = React.useRef(null);

  const fetchQuestions = React.useCallback(async (section) => {
    setIsLoading(true);
    setQuestions(null);
  try {
    const difficulty = isInitialTest ? 'medium' : 'hard'; // Final test is harder
    const result = await getInitialTestQuestionsAction({ section, difficulty, sessionId: profile?.sessionId || localStorage.getItem('sessionId') });
        setQuestions(result);
    } catch (error) {
        console.error(`Failed to fetch questions for ${section}:`, error);
        toast({
            variant: 'destructive',
            title: 'Error',
            description: `Could not load questions for the ${section} section. Please try again later.`,
        });
    } finally {
        setIsLoading(false);
    }
  }, [toast, isInitialTest]);

  const handleNextSection = React.useCallback(async () => {
    // Grade current section for FULL TEST (not initial test)
    if (!isInitialTest && profile?.sessionId) {
      const currentAnswers = sectionAnswers[currentSection];
      const answersArray = currentAnswers 
        ? Object.keys(currentAnswers).sort((a,b) => Number(a) - Number(b)).map(k => currentAnswers[k])
        : [];
      
      try {
        setIsLoading(true);
        const result = await submitFullTestSectionAction({
          sessionId: profile.sessionId,
          section: currentSection,
          questions,
          userAnswers: answersArray,
          speakingAnalysis: null // Add speaking analysis if you have recording
        });
        
        toast({ 
          title: `${currentSection.charAt(0).toUpperCase() + currentSection.slice(1)} section completed!`, 
          description: `Score: ${result.scorePercent}%. Predicted band: ${result.predictedBand}` 
        });
      } catch (error) {
        console.error('Failed to grade section:', error);
        toast({ 
          variant: 'destructive', 
          title: 'Grading failed', 
          description: 'There was an error grading this section.' 
        });
      } finally {
        setIsLoading(false);
      }
    }

    // If leaving the speaking section, cleanup recorded blobs/URLs
    if (currentSection === 'speaking') {
      try { speakingRecorderRef.current?.clearRecordings(); } catch {}
    }

    // Continue to next section or finish
    if (currentSectionIndex < testSections.length - 1) {
      const nextIndex = currentSectionIndex + 1;
      setCurrentSectionIndex(nextIndex);
      setTimeLeft(SECTION_DURATIONS[testSections[nextIndex].value]);
    } else {
      onFinish(false);
    }
  }, [currentSectionIndex, isInitialTest, profile?.sessionId, sectionAnswers, currentSection, questions, toast, onFinish]);

  React.useEffect(() => {
    fetchQuestions(currentSection);
  }, [currentSection, fetchQuestions]);

  React.useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft(prevTime => {
        if (prevTime <= 1) {
          clearInterval(timer);
          handleNextSection();
          return 0;
        }
        return prevTime - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [currentSectionIndex, handleNextSection]);

  const handleAnswerChange = (index, value) => {
    setSectionAnswers(prev => ({
      ...prev,
      [currentSection]: {
        ...prev[currentSection],
        [index]: value
      }
    }));
  };

  const formatTime = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const renderSectionContent = () => {
    if (isLoading) {
      return (
        <div className="flex flex-col items-center justify-center h-full min-h-[400px]">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
          <p className="mt-4 text-muted-foreground">Generating {currentSection} questions...</p>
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

    switch (currentSection) {
      case 'listening': {
        return (
          <ListeningPlayer
            questions={questions}
            onAnswerChange={handleAnswerChange}
          />
        );
      }
      case 'reading': {
        return (
          <ReadingPlayer
            questions={questions}
            onAnswerChange={handleAnswerChange}
          />
        );
      }
      case 'writing':
          return (
            <WritingPlayer
              questions={questions}
              onAnswerChange={handleAnswerChange}
            />
          );
      case 'speaking':
          return <SpeakingRecorder questions={questions} onAnswerChange={handleAnswerChange} />;
      default:
          return <p>Section content not implemented.</p>;
    }
  };

  const activeSectionInfo = testSections[currentSectionIndex];

  return (
    <div className="space-y-6 h-screen w-screen overflow-y-auto bg-background p-4 md:p-8">
      <Card>
        <CardHeader>
          <div className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="font-headline text-2xl">{isInitialTest ? 'Initial' : 'Final'} IELTS Assessment</CardTitle>
              <CardDescription>Focus and do your best. This helps tailor your learning plan.</CardDescription>
            </div>
            <div className="flex items-center gap-3">
              {warningCount > 0 && (
                <div className="flex items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/10 px-3 py-2 text-destructive">
                  <Shield className="h-5 w-5" />
                  <span className="text-sm font-medium">{warningCount}/3</span>
                </div>
              )}
              <div className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-primary-foreground">
                <Clock className="h-6 w-6" />
                <span className="text-lg font-bold tabular-nums">{formatTime(timeLeft)}</span>
              </div>
            </div>
          </div>
          <Progress value={((SECTION_DURATIONS[currentSection] - timeLeft) / SECTION_DURATIONS[currentSection]) * 100} className="mt-2" />
        </CardHeader>
        <CardContent>
          <Tabs value={currentSection} className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              {testSections.map(section => (
                <TabsTrigger key={section.value} value={section.value} disabled>
                  <section.icon className="mr-2 h-4 w-4" />
                  {section.label}
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value={activeSectionInfo.value} className="mt-4">
              <Card>
                <CardHeader>
                  <CardTitle>{activeSectionInfo.label} Section</CardTitle>
                </CardHeader>
                <CardContent>
                  {renderSectionContent()}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
      <div className="flex justify-end">
        <Button onClick={handleNextSection}>
          {currentSectionIndex === testSections.length - 1 ? 'Finish Test & See Scores' : 'Next Section'}
        </Button>
      </div>
      
      <TabSwitchWarning
        isActive={true}
        maxWarnings={3}
        onWarningLimitReached={() => onFinish(true)}
        testContainerRef={testContainerRef}
        onCountChange={setWarningCount}
      />
    </div>
  );
}

export default TestFlow;