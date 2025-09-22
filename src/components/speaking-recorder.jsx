'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Mic, VideoOff, Play, Square, RefreshCw } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

function SpeakingPart({ partNumber, questions, isActive, children }) {
  if (!isActive) return null;

  let partTitle, questionContent;

  if (partNumber === 1) {
    partTitle = "Part 1: Introduction and Interview";
    questionContent = (
      <ul className="list-disc list-inside text-muted-foreground">
        {questions.map((q, i) => <li key={i}>{q}</li>)}
      </ul>
    );
  } else if (partNumber === 2) {
    partTitle = "Part 2: Cue Card";
    questionContent = (
      <Card className="text-left p-4 my-2 bg-secondary">
        <p className="font-semibold">{questions.topic}</p>
        <ul className="list-disc list-inside text-muted-foreground ml-4">
          {questions.points.map((p, i) => <li key={i}>{p}</li>)}
        </ul>
      </Card>
    );
  } else if (partNumber === 3) {
    partTitle = "Part 3: Discussion";
    questionContent = (
      <ul className="list-disc list-inside text-muted-foreground">
        {questions.map((q, i) => <li key={i}>{q}</li>)}
      </ul>
    );
  }

  return (
    <div className="text-center space-y-2 my-4">
      <h4 className="font-bold text-lg">{partTitle}</h4>
      {questionContent}
      {children}
    </div>
  );
}


export const SpeakingRecorder = React.forwardRef(function SpeakingRecorder({ questions, onAnswerChange }, ref) {
  const videoRef = React.useRef(null);
  const mediaRecorderRef = React.useRef(null);
  const chunksRef = React.useRef([]);
  
  const [mediaStream, setMediaStream] = React.useState(null);
  const [hasPermission, setHasPermission] = React.useState(true);
  
  const [currentPart, setCurrentPart] = React.useState(1); // 1, 2, or 3
  const [recordingStatus, setRecordingStatus] = React.useState('idle'); // idle, recording, finished
  const [recordings, setRecordings] = React.useState({}); // { part1: Blob, part2: Blob, ... }
  const [audioUrls, setAudioUrls] = React.useState({}); // { part1: url, part2: url, ... }

  const initRef = React.useRef(false);
  const { toast } = useToast();

  React.useEffect(() => {
    // Call onAnswerChange whenever the recordings object is updated.
    // This is now an effect, so it runs after render.
    if (Object.keys(recordings).length > 0 || recordings === null) {
      onAnswerChange(1, recordings);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recordings]);


  React.useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;

    let localStream;
    (async () => {
      try {
        // Check if browser supports getUserMedia
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('getUserMedia is not supported in this browser');
        }
        
        localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        setHasPermission(true);
        setMediaStream(localStream);
        if (videoRef.current) videoRef.current.srcObject = localStream;
        
        console.log('Media stream initialized successfully');
      } catch (err) {
        console.error('Media access error:', err);
        setHasPermission(false);
        toast({ 
          variant: 'destructive', 
          title: 'Camera/Mic access denied', 
          description: `${err?.message || err}. Please click the camera icon in your browser's address bar to allow access.`
        });
      }
    })();

    return () => {
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {}
      if (videoRef.current) videoRef.current.srcObject = null;
      localStream?.getTracks()?.forEach(t => t.stop());
      Object.values(audioUrls).forEach(url => URL.revokeObjectURL(url));
      initRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startRecording = () => {
    if (!hasPermission) {
      toast({ 
        variant: 'destructive', 
        title: 'Permissions required', 
        description: 'Please allow camera and microphone access, then refresh the page and try again.' 
      });
      return;
    }
    
    if (!mediaStream) {
      toast({ 
        variant: 'destructive', 
        title: 'No media stream', 
        description: 'Media stream not available. Please refresh the page and allow camera/mic access.' 
      });
      return;
    }
    
    // Clear previous recording for the current part if retrying
    if (audioUrls[`part${currentPart}`]) {
      URL.revokeObjectURL(audioUrls[`part${currentPart}`]);
    }

    const audioOnlyStream = new MediaStream(mediaStream.getAudioTracks());
    
    // Check if we have audio tracks
    if (audioOnlyStream.getAudioTracks().length === 0) {
      toast({ 
        variant: 'destructive', 
        title: 'No audio track', 
        description: 'No microphone detected. Please ensure your microphone is connected and try again.' 
      });
      return;
    }
    
    const mimeType = 'audio/webm;codecs=opus';

    try {
      // Check if the browser supports the MIME type
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        console.warn('audio/webm;codecs=opus not supported, trying fallback');
        const fallbackType = 'audio/webm';
        if (!MediaRecorder.isTypeSupported(fallbackType)) {
          throw new Error('Browser does not support audio recording');
        }
      }
      
      const mr = new MediaRecorder(audioOnlyStream, { mimeType });
      mediaRecorderRef.current = mr;

      chunksRef.current = [];
      mr.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunksRef.current.push(e.data); };
      
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const url = URL.createObjectURL(blob);
        
        setRecordings(prev => ({...prev, [`part${currentPart}`]: blob }));
        setAudioUrls(prev => ({...prev, [`part${currentPart}`]: url }));
        setRecordingStatus('finished');
        toast({ title: `Part ${currentPart} recording saved!` });
      };

      mr.onerror = (event) => {
        console.error('MediaRecorder error:', event);
        toast({ 
          variant: 'destructive', 
          title: 'Recording error', 
          description: 'An error occurred while recording. Please try again.' 
        });
        setRecordingStatus('idle');
      };

      mr.start();
      setRecordingStatus('recording');
      console.log('Recording started successfully');
    } catch (err) {
      console.error('Recording start error:', err);
      toast({ variant: 'destructive', title: 'Recorder error', description: String(err?.message || err) });
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
  };
  
  const handleNextPart = () => {
      if (currentPart < 3) {
          setCurrentPart(prev => prev + 1);
          setRecordingStatus('idle');
      } else {
          toast({ title: 'All parts complete!', description: 'You can now submit your answers.'})
      }
  }
  
  const handleRecordAgain = () => {
      setRecordingStatus('idle');
      setAudioUrls(prev => {
          const newUrls = {...prev};
          if (newUrls[`part${currentPart}`]) {
              URL.revokeObjectURL(newUrls[`part${currentPart}`]);
              delete newUrls[`part${currentPart}`];
          }
          return newUrls;
      });
      setRecordings(prev => {
          const newRecordings = {...prev};
          delete newRecordings[`part${currentPart}`];
          return newRecordings;
      })
  }

  const renderCurrentPart = () => {
    const partKey = `part${currentPart}`;
    const partQuestions = questions[partKey];

    if (!partQuestions) return <p>Loading questions...</p>;

    return (
        <SpeakingPart partNumber={currentPart} questions={partQuestions} isActive={true}>
            {recordingStatus === 'finished' && audioUrls[partKey] && (
                 <div className="w-full max-w-md mx-auto space-y-2 mt-4">
                    <p className="text-sm text-muted-foreground">Your recording for Part {currentPart}</p>
                    <audio controls src={audioUrls[partKey]} className="w-full rounded-md" />
                </div>
            )}
        </SpeakingPart>
    )
  }

  const clearPart = React.useCallback((partNum) => {
    const key = `part${partNum}`;
    setAudioUrls(prev => {
      const next = { ...prev };
      if (next[key]) {
        URL.revokeObjectURL(next[key]);
        delete next[key];
      }
      return next;
    });
    setRecordings(prev => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    if (currentPart === partNum) setRecordingStatus('idle');
    onAnswerChange(1, {}); // update parent answers map
  }, [currentPart, onAnswerChange]);

  const clearRecordings = React.useCallback(() => {
    setRecordingStatus('idle');
    setAudioUrls(prev => {
      try { Object.values(prev || {}).forEach((u) => u && URL.revokeObjectURL(u)); } catch {}
      return {};
    });
    setRecordings({});
    setCurrentPart(1);
    onAnswerChange(1, {}); // clear submitted recordings in parent
  }, [onAnswerChange]);

  React.useImperativeHandle(ref, () => ({
    clearRecordings,
    clearPart,
  }), [clearRecordings, clearPart]);

  return (
    <div className="flex flex-col items-center justify-center h-full border-2 border-dashed rounded-md p-4 space-y-4">
      
      {renderCurrentPart()}
      
      <div className="relative w-full max-w-md aspect-video bg-muted rounded-md overflow-hidden">
        <video ref={videoRef} className="w-full h-full object-cover" autoPlay muted playsInline />
        {!hasPermission && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-muted text-muted-foreground">
            <VideoOff className="h-12 w-12" />
            <p className="mt-2">Camera access denied.</p>
          </div>
        )}
      </div>

      <div className="flex flex-col items-center gap-4 w-full max-w-md">
        {recordingStatus !== 'recording' && (
            <Button
              onClick={startRecording}
              disabled={!hasPermission || !mediaStream || recordingStatus === 'recording'}
              className={cn(
                "w-24 h-24 rounded-full text-white shadow-lg focus:ring-4 transition-all duration-300 ease-in-out",
                hasPermission && mediaStream 
                  ? "bg-green-500 hover:bg-green-600 ring-green-300" 
                  : "bg-gray-400 cursor-not-allowed"
              )}
              aria-label="Start Recording"
            >
              <Mic className="h-10 w-10" />
            </Button>
        )}
        
        {!hasPermission && (
          <p className="text-sm text-destructive text-center">
            Microphone access is required. Please allow permissions and refresh the page.
          </p>
        )}
        
        {hasPermission && !mediaStream && (
          <p className="text-sm text-yellow-600 text-center">
            Setting up microphone...
          </p>
        )}
        
        {recordingStatus === 'recording' && (
             <Button
                onClick={stopRecording}
                className="w-24 h-24 rounded-full bg-red-500 hover:bg-red-600 text-white shadow-lg focus:ring-4 ring-red-300 transition-all duration-300 ease-in-out relative group"
                aria-label="Stop Recording"
            >
                <span className="absolute inset-0 bg-red-400 rounded-full animate-ping -z-10"></span>
                <Square className="h-8 w-8" />
            </Button>
        )}

        {recordingStatus === 'finished' && (
          <div className="flex gap-4">
            <Button onClick={handleRecordAgain} variant="outline">
                <RefreshCw className="mr-2 h-4 w-4"/> Record Again
            </Button>
            {currentPart < 3 ? (
                <Button onClick={handleNextPart}>
                    Next Part <Play className="ml-2 h-4 w-4"/>
                </Button>
            ): (
                <Button disabled>All parts complete</Button>
            )}
          </div>
        )}
      </div>

      <Textarea 
        placeholder="You can optionally jot down notes here. They will be submitted with your recording."
        onChange={(e) => onAnswerChange(0, e.target.value)}
        className="max-w-md"
      />
    </div>
  );
});