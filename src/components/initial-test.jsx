'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { ScreenShare } from 'lucide-react';
import { TestFlow } from '@/components/test-flow';
import MediaPermissionsGate from '@/components/media-permissions-gate';


export function InitialTest({ onComplete }) {
  const [isTestStarted, setIsTestStarted] = React.useState(false);
  const [exitCount, setExitCount] = React.useState(0);
  const testContainerRef = React.useRef(null);
  const [showPermissionsGate, setShowPermissionsGate] = React.useState(false);

  const requestFsAndStart = async () => {
    if (!testContainerRef.current) return;
    try {
      await testContainerRef.current.requestFullscreen();
      setIsTestStarted(true);
    } catch (err) {
      console.error('Failed to enter fullscreen mode:', err);
      alert('This test requires full-screen mode. Please enable it in your browser and try again.');
    }
  };

  const startTest = () => {
    // First ask for mic/cam, then proceed to fullscreen on success/skip
    setShowPermissionsGate(true);
  };
  
  const handleFullscreenExit = () => {
    // This function will be called by TestFlow when fullscreen is exited.
    // It's important to only call this if the test is actually running.
    if(isTestStarted) {
      setExitCount(prev => prev + 1);
    }
  };
  
  const finishTest = (isAutoSubmit) => {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    }
   
    const scores = {
      listening: parseFloat((Math.random() * 2 + 4).toFixed(1)), // 4.0-6.0
      reading: parseFloat((Math.random() * 2 + 4).toFixed(1)),
      writing: parseFloat((Math.random() * 2 + 3.5).toFixed(1)), // 3.5-5.5
      speaking: parseFloat((Math.random() * 2 + 4).toFixed(1)),
    };
    
    if (isAutoSubmit) {
        console.log("Test submitted automatically due to leaving fullscreen/switching tabs.");
    }

    onComplete(scores);
  };
  
  return (
    <div ref={testContainerRef} className="bg-background">
      {showPermissionsGate && (
        <MediaPermissionsGate
          open={showPermissionsGate}
          onGranted={() => { setShowPermissionsGate(false); requestFsAndStart(); }}
          onSkip={() => { setShowPermissionsGate(false); /* do not start test without access */ }}
        />
      )}
      {!isTestStarted ? (
         <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center p-4">
            <Card className="w-full max-w-lg text-center">
            <CardHeader>
                <CardTitle className="text-2xl font-headline">Let's find your IELTS starting level</CardTitle>
                <CardDescription>
                Before starting your IELTS journey, let’s check your current skill level with a short full-screen test in all 4 sections.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <ScreenShare className="mx-auto h-16 w-16 text-primary mb-4" />
                <p className="text-sm text-muted-foreground mb-4">We’ll first ask for camera and microphone access, then enter full-screen mode. Please remain in full-screen until the test is complete. Exiting full-screen or switching tabs 3 times will end the test automatically.</p>
            </CardContent>
            <CardFooter>
                <Button onClick={startTest} className="w-full" size="lg">Start Initial Test</Button>
            </CardFooter>
            </Card>
        </div>
      ) : (
        <TestFlow 
          onFinish={finishTest} 
          isInitialTest={true} 
          exitCount={exitCount}
          onFullscreenExit={handleFullscreenExit}
          testContainerRef={testContainerRef}
        />
      )}
    </div>
  );
}