'use client';

import * as React from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog';
import { Loader2, Mic, Video } from 'lucide-react';

export function MediaPermissionsGate({
  open = true,
  onGranted,
  onSkip,
}) {
  const [isOpen, setIsOpen] = React.useState(open);
  const [isRequesting, setIsRequesting] = React.useState(false);
  const [error, setError] = React.useState('');

  const stopTracks = (stream) => {
    try { stream?.getTracks()?.forEach((t) => t.stop()); } catch {}
  };

  const requestPermissions = async () => {
    setError('');
    setIsRequesting(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('getUserMedia is not supported in this browser');
      }
      // Request both mic and cam so future prompts won't break fullscreen
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      stopTracks(stream); // release until needed by speaking recorder
      setIsOpen(false);
      onGranted?.();
    } catch (e) {
      const msg = e?.message || 'Unable to get media permissions.';
      setError(msg);
    } finally {
      setIsRequesting(false);
    }
  };

  const handleSkip = () => {
    setIsOpen(false);
    onSkip?.();
  };

  return (
    <AlertDialog open={isOpen} onOpenChange={(v) => setIsOpen(v)}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <Video className="h-5 w-5" />
            <Mic className="h-5 w-5" />
            Enable Camera & Microphone
          </AlertDialogTitle>
          <AlertDialogDescription>
            Before we begin, please allow access to your camera and microphone. This prevents browser prompts from exiting fullscreen later during the Speaking section. We won't record until you reach that section.
          </AlertDialogDescription>
        </AlertDialogHeader>

        {error && (
          <div className="mt-2 rounded-md border border-destructive/40 bg-destructive/10 p-2 text-sm text-destructive">
            {error}
          </div>
        )}

        <div className="text-xs text-muted-foreground mt-3">
          Tip: If you previously blocked permissions, click the lock icon near the address bar to allow Camera and Microphone, then press Retry.
        </div>

        <AlertDialogFooter className="gap-2">
          <AlertDialogCancel onClick={handleSkip} disabled={isRequesting}>
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction onClick={requestPermissions} disabled={isRequesting} className="bg-blue-600 text-white">
            {isRequesting ? (
              <span className="inline-flex items-center"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Requesting…</span>
            ) : (
              'Allow access'
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export default MediaPermissionsGate;