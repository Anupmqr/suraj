import * as React from 'react';
import { useToast } from '@/hooks/use-toast';

export function useFullscreen(elementRef) {
  const { toast } = useToast();

  const enterFullscreen = React.useCallback(async () => {
    const element = elementRef?.current || document.documentElement;
    
    try {
      if (element.requestFullscreen) {
        await element.requestFullscreen();
      } else if (element.webkitRequestFullscreen) {
        await element.webkitRequestFullscreen();
      } else if (element.mozRequestFullScreen) {
        await element.mozRequestFullScreen();
      } else if (element.msRequestFullscreen) {
        await element.msRequestFullscreen();
      } else {
        throw new Error('Fullscreen not supported');
      }
      
      // Focus the window after entering fullscreen
      window.focus();
      
      return true;
    } catch (err) {
      console.error('Failed to enter fullscreen:', err);
      toast({
        variant: 'destructive',
        title: 'Fullscreen Failed',
        description: 'Unable to enter fullscreen mode. Please try manually pressing F11.',
      });
      return false;
    }
  }, [elementRef, toast]);

  const exitFullscreen = React.useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
      return true;
    } catch (err) {
      console.error('Failed to exit fullscreen:', err);
      return false;
    }
  }, []);

  const isFullscreen = React.useMemo(() => {
    return !!document.fullscreenElement;
  }, []);

  return { 
    enterFullscreen, 
    exitFullscreen, 
    isFullscreen 
  };
}
