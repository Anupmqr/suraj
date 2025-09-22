import * as React from 'react';

export function useTestEvents({ onFullscreenExit, onTabSwitch, isTestActive = true }) {
  const lastEventTimeRef = React.useRef(0);
  const warningTriggeredRef = React.useRef(false);

  const triggerEvent = React.useCallback((eventType) => {
    const now = Date.now();
    
    // Prevent multiple triggers within 1 second
    if (now - lastEventTimeRef.current < 1000) {
      console.log(`${eventType} event debounced`);
      return;
    }
    
    // Prevent triggering if already triggered
    if (warningTriggeredRef.current) {
      console.log(`${eventType} - Warning already active, skipping`);
      return;
    }
    
    console.log(`=== ${eventType} DETECTED ===`);
    
    lastEventTimeRef.current = now;
    warningTriggeredRef.current = true;
    
    if (eventType === 'TAB_SWITCH' && typeof onTabSwitch === 'function') {
      onTabSwitch();
    } else if (eventType === 'FULLSCREEN_EXIT' && typeof onFullscreenExit === 'function') {
      onFullscreenExit();
    }
  }, [onFullscreenExit, onTabSwitch]);

  const resetWarningState = React.useCallback(() => {
    warningTriggeredRef.current = false;
  }, []);

  React.useEffect(() => {
    if (!isTestActive) return;

    const handleVisibilityChange = () => {
      console.log('Visibility change:', document.visibilityState);
      if (document.visibilityState === 'hidden') {
        triggerEvent('TAB_SWITCH');
      } else if (document.visibilityState === 'visible') {
        console.log('Tab visible again - resetting warning state');
        setTimeout(() => {
          warningTriggeredRef.current = false;
        }, 500);
      }
    };

    const handleFullscreenChange = () => {
      console.log('Fullscreen change:', !!document.fullscreenElement);
      if (!document.fullscreenElement) {
        // Only trigger if it's not already triggered by tab switch
        if (!warningTriggeredRef.current) {
          triggerEvent('FULLSCREEN_EXIT');
        } else {
          console.log('Fullscreen exit caused by tab switch, not triggering separate warning');
        }
      }
    };

    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = 'Are you sure you want to leave? Your test progress will be lost.';
      return e.returnValue;
    };

    // Add event listeners
    document.addEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isTestActive, triggerEvent]);

  return { resetWarningState };
}
