
'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';

const TabSwitchWarning = ({
  isActive = true,
  maxWarnings = 3,
  onWarningLimitReached,
  onCountChange,
  testContainerRef,
}) => {
  const [count, setCount] = useState(0);
  const { toast } = useToast();
  const lastEventRef = useRef(0);
  const hasReachedLimit = useRef(false);
  const [showFullscreenModal, setShowFullscreenModal] = useState(false);

  useEffect(() => {
    onCountChange?.(count);
  }, [count, onCountChange]);

  const showWarning = useCallback(
    (warningType) => {
      if (hasReachedLimit.current) return;
      const now = Date.now();
      if (now - lastEventRef.current < 1200) return; // Debounce events
      lastEventRef.current = now;

      setCount((prevCount) => {
        const nextCount = prevCount + 1;
        // If fullscreen was exited and warnings are still below the limit, attempt to re-enter fullscreen immediately
        if (warningType === 'fullscreen' && nextCount < maxWarnings) {
          const el = (testContainerRef && testContainerRef.current) || document.documentElement;
          const tryRequest = async () => {
            try {
              if (el && el.requestFullscreen) {
                await el.requestFullscreen();
                setShowFullscreenModal(false);
              }
            } catch (e) {
              // Browser requires a user gesture: show blocking modal to prompt user
              setShowFullscreenModal(true);
            }
          };
          // Fire and forget re-entry attempt
          tryRequest();
        }
        
        // Schedule toast notifications to run after state update
        setTimeout(() => {
          if (nextCount >= maxWarnings) {
            if (!hasReachedLimit.current) {
              toast({
                variant: 'destructive',
                title: 'Test Ended',
                description: 'You have exceeded the maximum number of warnings.',
              });
              hasReachedLimit.current = true;
              onWarningLimitReached?.();
            }
          } else {
            const remaining = Math.max(0, maxWarnings - nextCount);
            toast({
              variant: 'destructive',
              title: `${warningType === 'fullscreen' ? 'Fullscreen Exit' : 'Tab Switch'} Detected`,
              description: `Please remain in the test. You have ${remaining} warning${remaining !== 1 ? 's' : ''} remaining.`,
            });
          }
        }, 0);
        
        return nextCount;
      });
    },
    [maxWarnings, onWarningLimitReached, toast, testContainerRef]
  );
  
  useEffect(() => {
    if (!isActive) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        showWarning('tab');
      }
    };

    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        showWarning('fullscreen');
      } else {
        // Hide modal once we are back in fullscreen
        setShowFullscreenModal(false);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange);
    
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange);
    };
  }, [isActive, showWarning]);

  const handleReenterFullscreen = async () => {
    try {
      const el = (testContainerRef && testContainerRef.current) || document.documentElement;
      if (el && el.requestFullscreen) {
        await el.requestFullscreen();
        setShowFullscreenModal(false);
      }
    } catch (e) {
      // Keep modal open; user can try again
    }
  };

  // Render blocking modal when we need explicit user action to re-enter fullscreen
  return (
    <>
      {showFullscreenModal && !hasReachedLimit.current && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center">
          <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-lg">
            <div className="flex items-center gap-2 text-red-600 mb-2">
              <AlertTriangle className="h-5 w-5" />
              <span className="font-semibold">Fullscreen required</span>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              To continue the test, please return to fullscreen mode.
              You have {Math.max(0, maxWarnings - count)} warning{Math.max(0, maxWarnings - count) !== 1 ? 's' : ''} remaining.
            </p>
            <div className="flex justify-end">
              <Button onClick={handleReenterFullscreen}>
                Return to Fullscreen
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default TabSwitchWarning;
export { TabSwitchWarning };
