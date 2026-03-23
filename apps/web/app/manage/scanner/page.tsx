"use client";

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

export default function ScannerPage() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [scanned, setScanned] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [checkedInCount, setCheckedInCount] = useState(0);
  const [userRole, setUserRole] = useState<string | null>(null);

  useEffect(() => {
    const userRaw = typeof window !== 'undefined' ? localStorage.getItem('clubin.currentUser') : null;
    if (userRaw) {
      try {
        const user = JSON.parse(userRaw) as { role: string };
        setUserRole(user.role);

        // Only allow Secretary and Admin to access scanner
        if (user.role !== 'SECRETARY' && user.role !== 'ADMIN' && user.role !== 'PATRON') {
          router.replace('/');
        }
      } catch {
        router.replace('/login');
      }
    } else {
      router.replace('/login');
    }
  }, [router]);

  useEffect(() => {
    if (!isScanning) return;

    const initCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
        }
      } catch {
        setToastMessage('Unable to access camera');
        setIsScanning(false);
        setTimeout(() => setToastMessage(null), 3000);
      }
    };

    void initCamera();

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, [isScanning]);

  useEffect(() => {
    if (!isScanning || !videoRef.current || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let stopped = false;

    const scanFrame = async () => {
      if (stopped || !videoRef.current) return;

      try {
        canvas.width = videoRef.current.videoWidth;
        canvas.height = videoRef.current.videoHeight;

        ctx.drawImage(videoRef.current, 0, 0);

        // Simple QR detection: scan frame for attendance
        // For production, integrate jsQR or zxing.js library

        // Continue scanning
        setTimeout(scanFrame, 100);
      } catch {
        setTimeout(scanFrame, 100);
      }
    };

    void scanFrame();

    return () => {
      stopped = true;
    };
  }, [isScanning]);

  const handleManualQRInput = async () => {
    const eventId = prompt('Enter Event ID or scan code:');
    if (!eventId) return;

    await submitCheckIn(eventId);
  };

  const submitCheckIn = async (eventId: string) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('clubin.accessToken') : null;
    if (!token) {
      setToastMessage('Not authenticated');
      setTimeout(() => setToastMessage(null), 3000);
      return;
    }

    try {
      const res = await fetch(`${API_URL}/events/${eventId}/check-in`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({}),
      });

      if (!res.ok) {
        const error = (await res.json()) as { message?: string };
        throw new Error(error.message ?? 'Check-in failed');
      }

      const result = (await res.json()) as { message: string };
      setCheckedInCount((prev) => prev + 1);
      setToastMessage(`✓ ${result.message}`);
      setScanned(null);
      setTimeout(() => setToastMessage(null), 3000);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Check-in failed';
      setToastMessage(message);
      setTimeout(() => setToastMessage(null), 3000);
    }
  };

  if (!userRole || (userRole !== 'SECRETARY' && userRole !== 'ADMIN' && userRole !== 'PATRON')) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-white/60">
        <p>Unauthorized. Only staff can access this page.</p>
      </div>
    );
  }

  return (
    <section className="space-y-8">
      <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 shadow-glow backdrop-blur-sm sm:p-8">
        <h1 className="font-[var(--font-heading)] text-3xl font-bold text-white sm:text-4xl">
          Event Check-In Scanner
        </h1>
        <p className="mt-2 text-sm text-white/60">Scan QR codes to mark attendance.</p>
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-md">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex-1">
            {!isScanning ? (
              <Button variant="mint" className="w-full" onClick={() => setIsScanning(true)}>
                Start Camera
              </Button>
            ) : (
              <Button variant="outline" className="w-full border-red-500/40 text-red-400" onClick={() => setIsScanning(false)}>
                Stop Camera
              </Button>
            )}
          </div>
          <Button variant="outline" className="h-10 px-3" onClick={() => void handleManualQRInput()}>
            Manual Input
          </Button>
        </div>

        {isScanning ? (
          <div className="space-y-3">
            <div className="relative aspect-video overflow-hidden rounded-xl border border-white/10 bg-black">
              <video
                ref={videoRef}
                className="h-full w-full object-cover"
                autoPlay
                playsInline
                muted
              />
              <canvas ref={canvasRef} className="hidden" />

              {scanned && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/60 backdrop-blur-sm">
                  <div className="rounded-xl bg-emerald-500/20 border border-emerald-300/50 p-4 text-center">
                    <p className="text-sm text-emerald-200">Scanned: {scanned}</p>
                  </div>
                </div>
              )}
            </div>

            <div className="text-center text-sm text-white/60">
              Position QR code within frame to scan
            </div>
          </div>
        ) : (
          <div className="aspect-video rounded-xl border border-dashed border-white/20 flex items-center justify-center bg-white/[0.02]">
            <p className="text-white/50">Camera is off</p>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-md">
        <h2 className="text-lg font-semibold text-white">Check-In Summary</h2>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-accent/30 bg-accent/10 p-4">
            <p className="text-xs text-accent/70">Total Checked In</p>
            <p className="mt-1 text-3xl font-bold text-accent">{checkedInCount}</p>
          </div>
          <div className="rounded-xl border border-white/20 bg-white/5 p-4">
            <p className="text-xs text-white/50">Status</p>
            <p className="mt-1 text-sm text-white/70">{isScanning ? '🔴 Scanning' : '⚫ Idle'}</p>
          </div>
          <div className="rounded-xl border border-white/20 bg-white/5 p-4">
            <p className="text-xs text-white/50">Last Scan</p>
            <p className="mt-1 text-sm text-white/70">{scanned ?? 'None'}</p>
          </div>
        </div>
      </div>

      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-4 py-3 text-sm font-semibold text-emerald-300 shadow-lg backdrop-blur-sm flex items-center gap-2">
          {toastMessage}
        </div>
      )}
    </section>
  );
}
