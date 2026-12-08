import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Flashlight,
  ImagePlus,
  RefreshCw,
  RotateCcw,
  SwitchCamera,
  Upload,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { CapturePipelineStepper } from '@/components/documents/CapturePipelineStepper';
import { Button, Card, CardContent, PageHeader } from '@/components/ui';
import { useDocumentCapture, useToast } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';
import { generateQuickPreview, validateCaptureFile } from '@/utils';

export function ScanDocumentPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { setFileCapture } = useDocumentCapture();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const mountedRef = useRef(true);
  const cameraRequestIdRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraState, setCameraState] = useState<'initializing' | 'ready' | 'error'>('initializing');
  const [cameraError, setCameraError] = useState<string>('');
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
  const [capturedFile, setCapturedFile] = useState<File | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user') => {
      const requestId = ++cameraRequestIdRef.current;
      stopStream();
      setCameraState('initializing');
      setCameraError('');
      setTorchOn(false);
      setTorchSupported(false);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraState('error');
        setCameraError('Browser camera capture is unavailable here. Use gallery image upload instead.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });

        // Prevent leaked camera track if component unmounted or user switched camera mid-request
        if (!mountedRef.current || requestId !== cameraRequestIdRef.current) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }

        const track = stream.getVideoTracks()[0];
        if (track && typeof track.getCapabilities === 'function') {
          const caps = track.getCapabilities() as MediaTrackCapabilities & { torch?: boolean };
          setTorchSupported(Boolean(caps.torch));
        }

        setCameraState('ready');
      } catch (err) {
        if (!mountedRef.current || requestId !== cameraRequestIdRef.current) return;
        const msg =
          err instanceof Error && err.name === 'NotAllowedError'
            ? 'Camera permission was denied. Allow camera access in browser settings or pick an image file.'
            : 'No live camera detected or camera is in use by another app.';
        setCameraState('error');
        setCameraError(msg);
      }
    },
    [stopStream]
  );

  useEffect(() => {
    if (capturedUrl) return;
    let active = true;

    const timer = window.setTimeout(() => {
      if (active) {
        void startCamera(facingMode);
      }
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
      stopStream();
    };
  }, [capturedUrl, facingMode, startCamera, stopStream]);

  const handleToggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || !torchSupported) {
      toast.info('Camera flash/torch is not supported on this device.');
      return;
    }
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      toast.warning('Unable to toggle torch on this camera.');
    }
  };

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video || cameraState !== 'ready' || video.videoWidth === 0) {
      toast.warning('Camera is still initializing. Please wait a moment.');
      return;
    }

    setIsCapturing(true);
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      setIsCapturing(false);
      toast.error('Unable to capture frame.');
      return;
    }

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/png');

    canvas.toBlob((blob) => {
      setIsCapturing(false);
      if (!blob) {
        toast.error('Failed to encode captured document photo.');
        return;
      }
      const file = new File([blob], `Scanned_Notice_${Date.now()}.png`, { type: 'image/png' });
      stopStream();
      setCapturedFile(file);
      setCapturedUrl(dataUrl);
      toast.success('Photo captured successfully');
    }, 'image/png');
  };

  const handleRetake = () => {
    setCapturedFile(null);
    setCapturedUrl(null);
  };

  const handleGallerySelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateCaptureFile(file);
    if (validationError) {
      toast.error(validationError);
      return;
    }

    stopStream();
    const quick = await generateQuickPreview(file);
    setCapturedFile(file);
    setCapturedUrl(quick.previewUrls[0] || null);
    toast.success(`Selected "${file.name}"`);
  };

  const handleContinueToPreview = async () => {
    if (!capturedFile) {
      toast.warning('Capture a photo or choose an image first.');
      return;
    }

    const preview = capturedUrl
      ? { previewUrls: [capturedUrl], pageCount: 1 }
      : await generateQuickPreview(capturedFile);
    setFileCapture(capturedFile, preview);
    navigate(ROUTES.PREVIEW);
  };

  return (
    <div className="space-y-5 animate-n2a-fade">
      <PageHeader
        eyebrow="Document Capture"
        title="Scan Notice Document"
        description="Align your notice inside the frame or pick a photo for instant OCR extraction."
        backTo={ROUTES.DASHBOARD}
        actions={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Upload size={15} />}
            onClick={() => navigate(ROUTES.UPLOAD)}
          >
            Upload File Instead
          </Button>
        }
      />

      <CapturePipelineStepper activeStep="capture" />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main Dark Camera Viewfinder */}
        <div className="lg:col-span-8">
          <Card padding="none" className="overflow-hidden border-slate-800 bg-slate-950 text-white">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <div>
                <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                  Document Scanner
                </p>
                <p className="text-sm font-bold text-white">
                  {capturedUrl ? 'Preview Captured Notice' : 'Live Camera Viewfinder'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {!capturedUrl && (
                  <>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
                      }
                      className="text-slate-200 hover:bg-slate-800"
                      title="Switch camera"
                    >
                      <SwitchCamera size={16} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleToggleTorch}
                      className={
                        torchOn
                          ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
                          : 'text-slate-200 hover:bg-slate-800'
                      }
                      title="Toggle torch"
                    >
                      <Flashlight size={16} />
                    </Button>
                  </>
                )}
              </div>
            </div>

            <div className="relative flex min-h-[380px] items-center justify-center bg-slate-900 sm:min-h-[440px]">
              {capturedUrl ? (
                <>
                  <img
                    src={capturedUrl}
                    alt="Captured notice document"
                    loading="lazy"
                    decoding="async"
                    className="max-h-[440px] w-full object-contain p-3"
                  />
                  <div className="absolute top-4 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 rounded-full bg-emerald-600/95 px-3.5 py-1.5 text-xs font-bold text-white shadow-lg">
                    <CheckCircle2 size={14} />
                    Photo Captured Successfully
                  </div>
                </>
              ) : cameraState === 'error' ? (
                <div className="mx-auto max-w-md space-y-4 p-6 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-500/15 text-blue-400">
                    <Camera size={28} />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-base font-bold text-white">Camera Access Unavailable</h3>
                    <p className="text-xs leading-relaxed text-slate-300">{cameraError}</p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                    <Button
                      size="sm"
                      leftIcon={<RefreshCw size={14} />}
                      onClick={() => void startCamera(facingMode)}
                    >
                      Retry Camera
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={<ImagePlus size={14} />}
                      onClick={() => galleryInputRef.current?.click()}
                      className="border-slate-700 bg-slate-800 text-white hover:bg-slate-700"
                    >
                      Choose Photo
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="h-full max-h-[440px] w-full object-cover"
                  />
                  {/* Corner Alignment Guides mirroring Android DocumentScannerCornerGuides */}
                  <div className="pointer-events-none absolute inset-6 sm:inset-10">
                    <span className="absolute top-0 left-0 h-8 w-8 rounded-tl-lg border-t-4 border-l-4 border-sky-400" />
                    <span className="absolute top-0 right-0 h-8 w-8 rounded-tr-lg border-t-4 border-r-4 border-sky-400" />
                    <span className="absolute bottom-0 left-0 h-8 w-8 rounded-bl-lg border-b-4 border-l-4 border-sky-400" />
                    <span className="absolute right-0 bottom-0 h-8 w-8 rounded-br-lg border-r-4 border-b-4 border-sky-400" />
                    <div className="absolute right-0 bottom-2 left-0 text-center">
                      <span className="rounded-full bg-slate-950/75 px-3 py-1 text-[11px] font-medium text-sky-200">
                        {cameraState === 'initializing'
                          ? 'Starting camera stream...'
                          : 'Position full notice page inside frame'}
                      </span>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Bottom Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-slate-950 px-4 py-3.5">
              <Button
                variant="outline"
                size="sm"
                leftIcon={<ImagePlus size={15} />}
                onClick={() => galleryInputRef.current?.click()}
                className="border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800"
              >
                Photo Gallery
              </Button>

              {capturedUrl ? (
                <div className="flex items-center gap-2.5">
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<RotateCcw size={15} />}
                    onClick={handleRetake}
                    className="border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800"
                  >
                    Retake
                  </Button>
                  <Button
                    size="sm"
                    rightIcon={<ArrowRight size={15} />}
                    onClick={() => void handleContinueToPreview()}
                  >
                    Use Photo &amp; Preview
                  </Button>
                </div>
              ) : (
                <Button
                  size="md"
                  leftIcon={<Camera size={16} />}
                  isLoading={isCapturing}
                  disabled={cameraState !== 'ready'}
                  onClick={handleCapturePhoto}
                >
                  Capture Notice
                </Button>
              )}
            </div>
          </Card>
        </div>

        {/* Scanner Tips & Quick Upload Alternative */}
        <div className="space-y-4 lg:col-span-4">
          <Card>
            <CardContent className="mt-0 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Scanning Tips for Clear OCR
              </h3>
              <ul className="space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />
                  Place the paper notice flat under bright, even lighting.
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />
                  Keep headers, reference codes, and deadline dates inside the cyan guides.
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />
                  Already have a digital PDF or screenshot? Upload it directly without using the webcam.
                </li>
              </ul>
              <Button
                variant="outline"
                fullWidth
                leftIcon={<Upload size={15} />}
                onClick={() => navigate(ROUTES.UPLOAD)}
              >
                Open File Upload Dropzone
              </Button>
            </CardContent>
          </Card>

          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => void handleGallerySelect(e)}
            className="hidden"
          />
        </div>
      </div>
    </div>
  );
}
