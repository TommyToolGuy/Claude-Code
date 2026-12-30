"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";

const MAX = 95 * 1024 * 1024;
const TYPES = ["video/mp4", "video/quicktime", "video/webm"];

/** Sends the file straight to /api/portal/video, with a progress bar. */
export function VideoUploader() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  function choose(f: File | undefined) {
    setError(null);
    setDone(false);
    if (!f) return setFile(null);
    if (!TYPES.includes(f.type)) return setError("Please choose an MP4, MOV or WebM video."), setFile(null);
    if (f.size > MAX) return setError(`That video is ${(f.size / 1048576).toFixed(0)} MB. Please keep it under 95 MB (about 1 minute of phone video).`), setFile(null);
    setFile(f);
  }

  function upload() {
    if (!file || !agreed) return;
    setError(null);
    setProgress(0);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/portal/video");
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.setRequestHeader("X-No-Patients", "yes");
    xhr.upload.onprogress = (e) => e.lengthComputable && setProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      setProgress(null);
      let body: { ok?: boolean; error?: string } = {};
      try {
        body = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status === 200 && body.ok) {
        setDone(true);
        setFile(null);
        setAgreed(false);
        if (input.current) input.current.value = "";
        router.refresh();
      } else setError(body.error ?? "The upload didn't finish. Please try again.");
    };
    xhr.onerror = () => {
      setProgress(null);
      setError("The upload didn't finish. Please check your connection and try again.");
    };
    xhr.send(file);
  }

  const busy = progress !== null;
  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="video-file" className="block text-sm font-bold text-navy">
          Video file
        </label>
        <input
          ref={input}
          id="video-file"
          type="file"
          accept="video/mp4,video/quicktime,video/webm"
          disabled={busy}
          onChange={(e) => choose(e.target.files?.[0])}
          className="mt-2 block w-full text-sm file:mr-4 file:rounded-full file:border-0 file:bg-sky file:px-4 file:py-2 file:font-bold file:text-navy"
        />
        <p className="mt-1.5 text-sm text-ink-muted">MP4, MOV or WebM, up to 95 MB. About 30 to 60 seconds works best.</p>
      </div>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="noPatients" checked={agreed} disabled={busy} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 size-4 accent-brand" />
        <span>No patients appear or can be identified in this video (faces, voices, names, charts or X-rays), and we have permission from everyone who does appear.</span>
      </label>
      {busy && (
        <div role="progressbar" aria-label="Upload progress" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} className="h-3 overflow-hidden rounded-full bg-sky">
          <div className="h-full bg-brand transition-[width]" style={{ width: `${progress}%` }} />
        </div>
      )}
      {error && (
        <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 text-sm font-semibold text-danger">
          {error}
        </p>
      )}
      {done && (
        <p role="status" className="rounded-2xl bg-teal-100 px-4 py-3 text-sm font-semibold text-teal-700">
          Thanks! Your video was uploaded. We&apos;ll review it, usually within a business day.
        </p>
      )}
      <Button type="button" onClick={upload} disabled={!file || !agreed || busy}>
        <Upload aria-hidden="true" /> {busy ? `Uploading… ${progress}%` : "Upload video"}
      </Button>
    </div>
  );
}
