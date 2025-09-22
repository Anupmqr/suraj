
'use client';

import * as React from 'react';
import { Onboarding } from '@/components/onboarding';
import { Dashboard } from '@/components/dashboard';
import { InitialTest } from '@/components/initial-test';
import { InitialTestResults } from '@/components/initial-test-results';
import { useLocalStorage } from '@/hooks/use-local-storage';
import { Skeleton } from '@/components/ui/skeleton';
import { useRouter } from 'next/navigation';
import { getDashboardDataAction, saveInitialScoresAction } from '@/lib/actions';
import { useToast } from '@/hooks/use-toast';

export default function HomePage() {
  const [profile, setProfile] = useLocalStorage('user-profile', null);
  const [history, setHistory] = useLocalStorage('test-history', []);
  const [dashboardData, setDashboardData] = React.useState(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isClient, setIsClient] = React.useState(false);
  const [pendingInitialScores, setPendingInitialScores] = React.useState(null);
  const router = useRouter();
  const { toast } = useToast();

  React.useEffect(() => {
    setIsClient(true);
    let sessionId = localStorage.getItem('sessionId');
    if (!sessionId) {
      sessionId = `TEMP_SESSION_${Date.now()}`;
      localStorage.setItem('sessionId', sessionId);
      setProfile(null);
      setHistory([]);
      setIsLoading(false);
    } else {
       if (profile?.targetScores) { // only fetch data if setup is complete
            getDashboardDataAction(sessionId)
                .then(setDashboardData)
                .catch(err => {
                    console.error('Failed to fetch dashboard data:', err);
                    toast({ variant: 'destructive', title: 'Error', description: 'Could not load dashboard data.' });
                })
                .finally(() => setIsLoading(false));
        } else {
            setIsLoading(false);
        }
    }
  }, []);
  
  React.useEffect(() => {
    // This effect runs when profile changes, especially after initial test or target setting.
    if (profile?.sessionId && profile?.targetScores && !dashboardData) {
        setIsLoading(true);
         getDashboardDataAction(profile.sessionId)
            .then(setDashboardData)
            .catch(err => {
                console.error('Failed to fetch dashboard data:', err);
                toast({ variant: 'destructive', title: 'Error', description: 'Could not load dashboard data.' });
            })
            .finally(() => setIsLoading(false));
    }
  }, [profile, dashboardData, toast]);

  React.useEffect(() => {
    // Redirect logic moved into useEffect to prevent render-time side effects
    if (isClient && !isLoading && profile && profile.initialScores && !profile.targetScores) {
      router.push('/targets');
    }
  }, [isClient, isLoading, profile, router]);


  const handleInitialTestComplete = (scores) => {
    // Show results summary first; save on proceed
    setPendingInitialScores(scores);
  };

  const handleProceedAfterResults = async () => {
    if (!pendingInitialScores) return;
    const sessionId = localStorage.getItem('sessionId');
    try {
      await saveInitialScoresAction({ sessionId, scores: pendingInitialScores });
      toast({ title: 'Initial Scores Saved!', description: "Now let's set your targets." });
      const newProfile = {
        sessionId,
        initialScores: pendingInitialScores,
        targetScores: null,
        createdAt: new Date().toISOString(),
      };
      setProfile(newProfile);
      setPendingInitialScores(null);
      // Redirect handled by useEffect once profile is updated
    } catch (error) {
      console.error('Failed to save initial scores:', error);
      toast({ variant: 'destructive', title: 'Error', description: 'Could not save your test scores. Please try again.' });
    }
  };

  const handleTestComplete = (newResult) => {
    setHistory(prevHistory => [...prevHistory, newResult]);
  }

  if (!isClient || isLoading) {
    return (
      <div className="flex flex-col space-y-8 p-4 md:p-8">
        <Skeleton className="h-32 w-full" />
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  if (!profile || !profile.initialScores) {
    if (pendingInitialScores) {
      return <InitialTestResults scores={pendingInitialScores} onProceed={handleProceedAfterResults} />;
    }
    return <InitialTest onComplete={handleInitialTestComplete} />;
  }

  // If we are supposed to redirect, show a loader to prevent flicker
  if (!profile.targetScores) {
    return (
      <div className="flex flex-col space-y-8 p-4 md:p-8">
        <Skeleton className="h-32 w-full" />
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  return <Dashboard dashboardData={dashboardData} history={history} />;
}
