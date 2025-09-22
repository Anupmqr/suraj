
'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { useRouter } from 'next/navigation';
import { ScreenShare, AlertTriangle } from 'lucide-react';
import { useLocalStorage } from '@/hooks/use-local-storage';

export default function TestPage() {
    const router = useRouter();
    const [isTestUnlocked, setIsTestUnlocked] = React.useState(false);
    
    // In a real implementation, this would be based on server-side logic
    // checking the unlock conditions from Step 1 of the prompt.
    React.useEffect(() => {
        // Placeholder logic: Unlock if there's any test history.
        const history = JSON.parse(localStorage.getItem('test-history') || '[]');
        if (history.length > 0) {
            setIsTestUnlocked(true);
        }
    }, []);

    const startTest = () => {
        router.push('/full-test');
    };

    return (
        <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center p-4">
            <Card className="w-full max-w-lg text-center">
                <CardHeader>
                    <CardTitle className="text-2xl font-headline">Final Test Simulation</CardTitle>
                    <CardDescription>
                       {isTestUnlocked 
                         ? "You've unlocked the final test! This is a full-length IELTS simulation."
                         : "The final test is currently locked. Keep practicing to unlock it."}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                   <div className="space-y-4">
                        <ScreenShare className="mx-auto h-16 w-16 text-primary" />
                        <div className="rounded-md border border-yellow-500/50 bg-yellow-50 p-4 text-yellow-900 dark:bg-yellow-900/10 dark:text-yellow-500">
                           <div className="flex items-start gap-3">
                                <AlertTriangle className="h-6 w-6 flex-shrink-0"/>
                                <div>
                                    <h3 className="font-semibold">Important Rules</h3>
                                    <ul className="list-disc list-inside text-sm text-left mt-2">
                                        <li>The test must be completed in one sitting.</li>
                                        <li>It will run in mandatory full-screen mode.</li>
                                        <li>Leaving full-screen 3 times will end the test automatically.</li>
                                    </ul>
                                </div>
                           </div>
                        </div>
                   </div>
                </CardContent>
                <CardFooter>
                    <Button onClick={startTest} className="w-full" size="lg" disabled={!isTestUnlocked}>
                       {isTestUnlocked ? "Start Final Test" : "Test Locked"}
                    </Button>
                </CardFooter>
            </Card>
        </div>
    );
}
