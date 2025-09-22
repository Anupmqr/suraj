
'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { TestFlow } from '@/components/test-flow';
import { useLocalStorage } from '@/hooks/use-local-storage';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export default function FullTestPage() {
    const router = useRouter();
    const testContainerRef = React.useRef(null);
    const [isMounted, setIsMounted] = React.useState(false);
    const [isTestFinished, setIsTestFinished] = React.useState(false);
    const [finalScore, setFinalScore] = React.useState(null);
    const [history, setHistory] = useLocalStorage('test-history', []);

    React.useEffect(() => {
        setIsMounted(true);
        const enterFullscreen = async () => {
            if (testContainerRef.current) {
                try {
                    await testContainerRef.current.requestFullscreen();
                } catch (err) {
                    console.error("Failed to enter fullscreen mode:", err);
                    alert("Please enable fullscreen mode to start the test.");
                }
            }
        };
        enterFullscreen();
    }, []);
    
    const onFinishTest = (isAutoSubmit) => {
        if (document.fullscreenElement) {
            document.exitFullscreen();
        }

        const score = parseFloat((Math.random() * 5 + 4).toFixed(1));
        setFinalScore(score);
        const newResult = {
          date: new Date().toLocaleDateString('en-CA'),
          score: score,
        };
        setHistory([...history, newResult]);
        setIsTestFinished(true);
    }
    
    if (!isMounted) {
        return null;
    }

    return (
        <div ref={testContainerRef} className="bg-background">
            <TestFlow onFinish={onFinishTest} isInitialTest={false} />
            
            <Dialog open={isTestFinished} onOpenChange={() => router.push('/')}>
                <DialogContent>
                <DialogHeader>
                    <DialogTitle>Test Finished!</DialogTitle>
                    <DialogDescription>
                    Here is your simulated score. Check the dashboard to see your updated progress.
                    </DialogDescription>
                </DialogHeader>
                <div className="my-8 flex flex-col items-center justify-center">
                    <p className="text-sm text-muted-foreground">Your Simulated Score</p>
                    <p className="text-7xl font-bold text-primary tabular-nums">{finalScore?.toFixed(1)}</p>
                </div>
                <DialogFooter>
                    <Button onClick={() => router.push('/')}>Back to Dashboard</Button>
                </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
