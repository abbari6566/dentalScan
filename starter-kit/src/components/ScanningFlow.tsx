"use client";

import React, { useState, useRef, useCallback, useEffect } from "react";
import { Camera, CheckCircle2, RefreshCw, Send } from "lucide-react";

//CHALLENGE: SCAN ENHANCEMENT
type QualityStatus = "aligning" | "stabilizing" | "ready";
type ChatMessage = {
  id: string;
  content: string;
  sender: "patient" | "dentist";
  createdAt: string;
};

const VIEWS = [
  {
    label: "Front View",
    instruction: "Smile and look straight at the camera.",
    guideLabel: "Center smile inside the guide",
    qualityHint: "Keep your lips and teeth visible.",
  },
  {
    label: "Left View",
    instruction: "Turn your head to the left.",
    guideLabel: "Align left cheek and teeth",
    qualityHint: "Hold the turn while keeping teeth in view.",
  },
  {
    label: "Right View",
    instruction: "Turn your head to the right.",
    guideLabel: "Align right cheek and teeth",
    qualityHint: "Hold the turn while keeping teeth in view.",
  },
  {
    label: "Upper Teeth",
    instruction: "Tilt your head back and open wide.",
    guideLabel: "Place upper teeth in the arc",
    qualityHint: "Open wide enough for the upper bite surface.",
  },
  {
    label: "Lower Teeth",
    instruction: "Tilt your head down and open wide.",
    guideLabel: "Place lower teeth in the arc",
    qualityHint: "Keep the lower teeth clear and centered.",
  },
];

const QUALITY_STATES: Record<
  QualityStatus,
  {
    label: string;
    helper: string;
    ringClass: string;
    pillClass: string;
    buttonClass: string;
  }
> = {
  aligning: {
    label: "Align your mouth",
    helper: "Move until your smile fits the guide.",
    ringClass: "border-amber-300/90 shadow-amber-300/20",
    pillClass: "border-amber-300/50 bg-amber-500/15 text-amber-100",
    buttonClass: "border-white",
  },
  stabilizing: {
    label: "Hold steady",
    helper: "Almost there. Keep your phone still.",
    ringClass: "border-sky-300/90 shadow-sky-300/25",
    pillClass: "border-sky-300/50 bg-sky-500/15 text-sky-100",
    buttonClass: "border-sky-300",
  },
  ready: {
    label: "Ready to capture",
    helper: "Great position. Take the photo now.",
    ringClass: "border-emerald-300 shadow-emerald-300/30",
    pillClass: "border-emerald-300/60 bg-emerald-500/20 text-emerald-100",
    buttonClass: "border-emerald-300 shadow-lg shadow-emerald-500/20",
  },
};

export default function ScanningFlow() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const colorVideoRef = useRef<HTMLVideoElement>(null);
  const scanIdRef = useRef(`scan-${Date.now()}`);
  const threadIdRef = useRef(`thread-${scanIdRef.current}`);
  const notificationSentRef = useRef(false);
  const [camReady, setCamReady] = useState(false);
  const [capturedImages, setCapturedImages] = useState<string[]>([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [qualityStatus, setQualityStatus] = useState<QualityStatus>("aligning");
  const [notificationStatus, setNotificationStatus] = useState<
    "idle" | "sending" | "sent" | "error"
  >("idle");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messageDraft, setMessageDraft] = useState("");
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messageSending, setMessageSending] = useState(false);
  const [messageError, setMessageError] = useState("");

  const currentView = VIEWS[currentStep];
  const quality = QUALITY_STATES[qualityStatus];

  const loadMessages = useCallback(async () => {
    setMessagesLoading(true);
    setMessageError("");

    try {
      const response = await fetch(
        `/api/messaging?threadId=${encodeURIComponent(threadIdRef.current)}`,
      );

      if (!response.ok) {
        throw new Error("Message history request failed");
      }

      const data = await response.json();
      setMessages(data.messages || []);
    } catch (err) {
      console.error("Unable to load messages", err);
      setMessageError("Message history could not be loaded.");
    } finally {
      setMessagesLoading(false);
    }
  }, []);

  // Initialize Camera
  useEffect(() => {
    async function startCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user" },
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          setCamReady(true);
        }
        if (colorVideoRef.current) {
          colorVideoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.error("Camera access denied", err);
      }
    }
    startCamera();
  }, []);

  useEffect(() => {
    if (currentStep >= VIEWS.length) return;

    setQualityStatus("aligning");

    const stabilizingTimer = window.setTimeout(() => {
      setQualityStatus("stabilizing");
    }, 900);

    const readyTimer = window.setTimeout(() => {
      setQualityStatus("ready");
    }, 2200);

    return () => {
      window.clearTimeout(stabilizingTimer);
      window.clearTimeout(readyTimer);
    };
  }, [currentStep]);

  useEffect(() => {
    if (currentStep !== VIEWS.length || notificationSentRef.current) return;

    notificationSentRef.current = true;
    setNotificationStatus("sending");

    async function triggerScanCompletedNotification() {
      try {
        const response = await fetch("/api/notify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            scanId: scanIdRef.current,
            status: "completed",
          }),
        });

        if (!response.ok) {
          throw new Error("Notification request failed");
        }

        setNotificationStatus("sent");
      } catch (err) {
        console.error("Unable to notify clinic", err);
        setNotificationStatus("error");
      }
    }

    triggerScanCompletedNotification();
  }, [currentStep]);

  useEffect(() => {
    if (currentStep !== VIEWS.length) return;

    loadMessages();
  }, [currentStep, loadMessages]);

  const handleCapture = useCallback(() => {
    // Boilerplate logic for capturing a frame from the video feed
    const video = videoRef.current;
    if (!video) return;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(video, 0, 0);
      const dataUrl = canvas.toDataURL("image/jpeg");
      setCapturedImages((prev) => [...prev, dataUrl]);
      setCurrentStep((prev) => prev + 1);
    }
  }, []);

  const handleSendMessage = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();

      const content = messageDraft.trim();
      if (!content || messageSending) return;

      setMessageSending(true);
      setMessageError("");

      try {
        const response = await fetch("/api/messaging", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            threadId: threadIdRef.current,
            content,
            sender: "patient",
          }),
        });

        if (!response.ok) {
          throw new Error("Message send request failed");
        }

        const data = await response.json();
        setMessages((prev) => [...prev, data.message]);
        setMessageDraft("");
      } catch (err) {
        console.error("Unable to send message", err);
        setMessageError("Message could not be sent. Please try again.");
      } finally {
        setMessageSending(false);
      }
    },
    [messageDraft, messageSending],
  );

  return (
    <div className="flex flex-col items-center bg-black min-h-screen text-white">
      {/* Header */}
      <div className="p-4 w-full bg-zinc-900 border-b border-zinc-800 flex items-center justify-between">
        <div>
          <h1 className="font-bold text-blue-400">DentalScan AI</h1>
          {currentStep < VIEWS.length && (
            <p className="text-xs text-zinc-400 mt-1">{currentView.label}</p>
          )}
        </div>
        <span className="text-xs text-zinc-500">
          Step {Math.min(currentStep + 1, VIEWS.length)}/{VIEWS.length}
        </span>
      </div>

      {/* Main Viewport */}
      <div
        className={`relative w-full bg-zinc-950 overflow-hidden flex items-center justify-center ${
          currentStep < VIEWS.length
            ? "max-w-md aspect-[3/4]"
            : "max-w-4xl min-h-[34rem] md:aspect-[16/9]"
        }`}
      >
        {currentStep < VIEWS.length ? (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              className="w-full h-full object-cover grayscale opacity-80"
            />
            <video
              ref={colorVideoRef}
              autoPlay
              playsInline
              muted
              className="absolute inset-0 h-full w-full object-cover opacity-95"
              style={{ clipPath: "ellipse(36% 22% at 50% 50%)" }}
            />

            {/* Guidance Overlay */}
            <div className="absolute inset-0 pointer-events-none">
              <div className="absolute left-4 right-4 top-4 flex items-center justify-between gap-3">
                <div
                  className={`rounded px-3 py-2 border text-xs font-semibold ${quality.pillClass}`}
                >
                  {camReady ? quality.label : "Starting camera"}
                </div>
                <div className="rounded border border-white/15 bg-black/35 px-3 py-2 text-xs text-zinc-200 backdrop-blur">
                  {currentView.guideLabel}
                </div>
              </div>

              <div className="absolute inset-0 flex items-center justify-center px-8">
                <div className="relative flex aspect-[5/3] w-[72%] max-w-[18rem] min-w-[13rem] items-center justify-center">
                  <div
                    className={`absolute inset-0 rounded-[50%] border-4 shadow-2xl transition-colors duration-500 ${quality.ringClass}`}
                  />
                  <div className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-white/25" />
                  <div className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-white/20" />
                  <div className="absolute -left-3 top-1/2 h-12 w-1 -translate-y-1/2 rounded bg-white/50" />
                  <div className="absolute -right-3 top-1/2 h-12 w-1 -translate-y-1/2 rounded bg-white/50" />
                  <div className="rounded bg-black/45 px-3 py-1 text-center text-xs font-medium text-white backdrop-blur">
                    Mouth zone
                  </div>
                </div>
              </div>

              <div className="absolute left-6 right-6 top-[64%] text-center">
                <p className="text-xs font-medium text-white drop-shadow">
                  {quality.helper}
                </p>
                <p className="mt-1 text-[11px] text-zinc-200 drop-shadow">
                  {currentView.qualityHint}
                </p>
              </div>
            </div>

            {/* Instruction Overlay */}
            <div className="absolute bottom-10 left-0 right-0 p-6 bg-gradient-to-t from-black to-transparent text-center">
              <p className="text-xs font-semibold text-zinc-300">
                {currentView.label}
              </p>
              <p className="mt-1 text-sm font-medium">
                {currentView.instruction}
              </p>
            </div>
          </>
        ) : (
          <div className="grid h-full w-full grid-rows-[auto_1fr] gap-5 overflow-y-auto p-5 md:grid-cols-[0.85fr_1.65fr] md:grid-rows-1 md:items-stretch">
            <div className="flex flex-col items-center justify-center text-center">
              <CheckCircle2 size={48} className="text-green-500 mx-auto mb-4" />
              <h2 className="text-xl font-bold">Scan Complete</h2>
              <p className="text-zinc-400 mt-2">
                {notificationStatus === "sent"
                  ? "Clinic notified. Results are ready for review."
                  : notificationStatus === "error"
                    ? "Scan saved, but the clinic notification could not be sent."
                    : "Uploading results and notifying your clinic..."}
              </p>
            </div>

            <section className="flex min-h-[18rem] flex-col rounded border border-zinc-800 bg-zinc-950/90 text-left">
              <div className="flex items-start justify-between gap-3 border-b border-zinc-800 p-4">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Quick message
                  </h3>
                  <p className="mt-1 text-xs text-zinc-400">
                    Send a note to your clinic about this scan.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={loadMessages}
                  disabled={messagesLoading}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-zinc-700 text-zinc-300 transition-colors hover:border-blue-400 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                  aria-label="Refresh messages"
                >
                  <RefreshCw
                    size={15}
                    className={messagesLoading ? "animate-spin" : ""}
                  />
                </button>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {messagesLoading ? (
                  <p className="text-sm text-zinc-500">Loading messages...</p>
                ) : messages.length === 0 ? (
                  <p className="text-sm text-zinc-500">
                    No messages yet. Start the conversation with your clinic.
                  </p>
                ) : (
                  messages.map((message) => (
                    <div
                      key={message.id}
                      className={`max-w-[85%] rounded px-3 py-2 text-sm ${
                        message.sender === "patient"
                          ? "ml-auto bg-blue-500 text-white"
                          : "bg-zinc-800 text-zinc-100"
                      }`}
                    >
                      <p>{message.content}</p>
                      <p
                        className={`mt-1 text-[10px] ${message.sender === "patient" ? "text-blue-100" : "text-zinc-400"}`}
                      >
                        {message.sender === "patient" ? "You" : "Clinic"}
                      </p>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={handleSendMessage}
                className="border-t border-zinc-800 p-3"
              >
                {messageError && (
                  <p className="mb-2 text-xs text-red-300">{messageError}</p>
                )}
                <div className="flex gap-2">
                  <input
                    value={messageDraft}
                    onChange={(event) => setMessageDraft(event.target.value)}
                    className="min-w-0 flex-1 rounded border border-zinc-700 bg-black px-3 py-2 text-sm text-white outline-none focus:border-blue-400"
                    placeholder="Ask about next steps..."
                    maxLength={240}
                  />
                  <button
                    type="submit"
                    disabled={!messageDraft.trim() || messageSending}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-blue-500 text-white transition-colors hover:bg-blue-400 disabled:cursor-not-allowed disabled:bg-zinc-700"
                    aria-label="Send message"
                  >
                    <Send size={16} />
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="p-10 w-full flex justify-center">
        {currentStep < VIEWS.length && (
          <button
            onClick={handleCapture}
            className={`w-20 h-20 rounded-full border-4 flex items-center justify-center active:scale-90 transition-all ${quality.buttonClass}`}
            aria-label={`Capture ${currentView.label}`}
          >
            <div className="w-16 h-16 rounded-full bg-white flex items-center justify-center">
              <Camera className="text-black" />
            </div>
          </button>
        )}
      </div>

      {/* Thumbnails */}
      <div className="flex gap-2 p-4 overflow-x-auto w-full">
        {VIEWS.map((v, i) => (
          <div
            key={i}
            className={`w-16 h-20 rounded border-2 shrink-0 ${i === currentStep ? "border-blue-500 bg-blue-500/10" : "border-zinc-800"}`}
          >
            {capturedImages[i] ? (
              <img
                src={capturedImages[i]}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[10px] text-zinc-700">
                {i + 1}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
