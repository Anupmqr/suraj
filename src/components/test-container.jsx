
import * as React from 'react';
import { TestFlow } from '@/components/test-flow';
import { useFullscreen } from '@/hooks/use-fullscreen';

export function TestContainer({ 
  children, 
  onTestStart, 
  onTestFinish, 
  isInitialTest = false,
  className = ""
}) {
  const [isTestStarted, setIsTestStarted] = React.useState(false);
  const [exitCount, setExitCount] = React.useState(0);
  const testContainerRef = React.useRef(null);
  
  const { enterFullscreen } = useFullscreen(testContainerRef);
  
  const startTest = async () => {
    try {
      const success = await enterFullscreen();
      if (success) {
        setIsTestStarted(true);
        onTestStart?.();
      } else {
        alert("This test requires full-screen mode. Please enable it and try again.");
      }
    } catch (err) {
      console.error("Failed to enter fullscreen:", err);
      alert("This test requires full-screen mode. Please enable it and try again.");
    }
  };

  const handleFullscreenExit = React.useCallback(() => {
    if (isTestStarted) {
      setExitCount(prev => prev + 1);
    }
  }, [isTestStarted]);

  const handleTestFinish = React.useCallback((autoSubmit = false) => {
    setIsTestStarted(false);
    setExitCount(0);
    onTestFinish?.(autoSubmit);
  }, [onTestFinish]);

  return (
    <div ref={testContainerRef} className={`h-screen w-screen ${className}`}>
      {!isTestStarted ? (
        children({ onStartTest: startTest })
      ) : (
        <TestFlow 
          onFinish={handleTestFinish}
          isInitialTest={isInitialTest}
          exitCount={exitCount}
          onFullscreenExit={handleFullscreenExit}
          testContainerRef={testContainerRef}
        />
      )}
    </div>
  );
}
