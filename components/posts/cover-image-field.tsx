"use client";

import {
  AlertCircle,
  Image as LibraryIcon,
  ImagePlus,
  Loader2,
  Trash2,
  Undo2,
  UploadCloud,
} from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { MediaLibraryDialog } from "@/components/posts/media-library-dialog";
import { PostCoverImage } from "@/components/posts/post-cover-image";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  POST_IMAGE_ACCEPT,
  uploadPostImage,
  validatePostImageFile,
} from "@/lib/post-media-client";
import { normalizeImageUrl } from "@/lib/post-display";
import { cn } from "@/lib/utils";

interface CoverImageFieldProps {
  value: string;
  onChange: (imageUrl: string) => void;
  /** Called with the public URL after a file upload finishes, so unused uploads can be cleaned up. */
  onUploaded?: (imageUrl: string) => void;
  /** Validation message from the form. */
  error?: string;
  disabled?: boolean;
}

/** Cover image control: drop or choose a file, or reuse one from the library. */
export function CoverImageField({
  value,
  onChange,
  onUploaded,
  error,
  disabled = false,
}: CoverImageFieldProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  // The cover that Remove took off, so it can be put back.
  const [removedUrl, setRemovedUrl] = useState("");
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const previewUrl = normalizeImageUrl(value);
  const previewFailed = Boolean(previewUrl) && failedUrl === previewUrl;

  const handleFile = useCallback(
    async (file: File | undefined) => {
      if (!file || disabled) return;

      const validationMessage = validatePostImageFile(file);
      if (validationMessage) {
        setUploadError(validationMessage);
        return;
      }

      setUploadError(null);
      setUploadPercent(0);
      setIsUploading(true);
      try {
        const url = await uploadPostImage(file, setUploadPercent);
        onUploaded?.(url);
        onChange(url);
      } catch (uploadFailure) {
        setUploadError(
          uploadFailure instanceof Error
            ? uploadFailure.message
            : "The image could not be uploaded."
        );
      } finally {
        setIsUploading(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    },
    [disabled, onChange, onUploaded]
  );

  const hasPreview = Boolean(previewUrl) && !previewFailed;
  const message = uploadError || error;

  return (
    <div className="space-y-3">
      <Label className="flex items-center gap-2 text-sm font-medium sm:text-base">
        <ImagePlus className="h-4 w-4 flex-shrink-0 sm:h-5 sm:w-5" />
        Cover image <span className="text-destructive">*</span>
      </Label>

      <div
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled && !isUploading) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          void handleFile(event.dataTransfer.files?.[0]);
        }}
        className={cn(
          "relative overflow-hidden rounded-lg border-2 border-dashed transition-colors",
          isDragging ? "border-primary bg-primary/5" : "border-border",
          (error || uploadError) && "border-destructive/60"
        )}
      >
        {hasPreview ? (
          <div className="relative aspect-video w-full bg-muted">
            <PostCoverImage
              key={previewUrl}
              imageUrl={previewUrl}
              alt="Cover image preview"
              sizes="320px"
              fallback={false}
              onLoadError={() => setFailedUrl(previewUrl)}
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled || isUploading}
            aria-describedby={message ? "imageUrl-error" : undefined}
            className="flex aspect-video w-full flex-col items-center justify-center gap-2 px-4 text-center text-muted-foreground transition-colors hover:bg-muted/40 disabled:cursor-not-allowed touch-manipulation"
          >
            <UploadCloud className="h-8 w-8" aria-hidden="true" />
            <span className="text-sm font-medium text-foreground">
              Drop an image here or choose a file
            </span>
            <span className="text-xs">JPEG, PNG, WebP, or GIF up to 4MB</span>
          </button>
        )}

        {/* Laid over the drop zone, which is itself a button and cannot hold one. */}
        {removedUrl && !value && !isUploading ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={disabled}
            onClick={() => {
              onChange(removedUrl);
              setRemovedUrl("");
            }}
            className="absolute right-2 top-2 min-h-[2.75rem] touch-manipulation sm:min-h-0"
          >
            <Undo2 className="h-4 w-4" aria-hidden="true" />
            Undo remove
          </Button>
        ) : null}

        {isUploading ? (
          <div
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/85 px-6"
            role="status"
            aria-live="polite"
          >
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <div className="h-2 w-full max-w-[220px] overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-primary transition-[width] duration-200"
                style={{ width: `${uploadPercent}%` }}
              />
            </div>
            <span className="text-xs text-muted-foreground">
              {/* The percentage covers sending the file; the server then cleans and stores it. */}
              {uploadPercent < 100 ? `Uploading ${uploadPercent}%` : "Processing image…"}
            </span>
          </div>
        ) : null}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept={POST_IMAGE_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-label="Upload cover image"
        onChange={(event) => void handleFile(event.target.files?.[0])}
      />

      {/* The empty drop zone is already the file picker, so "Replace image" only appears once an image is set. */}
      <div className="flex flex-wrap gap-2">
        {value ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || isUploading}
            onClick={() => fileInputRef.current?.click()}
          >
            <UploadCloud className="h-4 w-4" aria-hidden="true" />
            Replace
          </Button>
        ) : null}
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || isUploading}
          onClick={() => setIsLibraryOpen(true)}
        >
          <LibraryIcon className="h-4 w-4" aria-hidden="true" />
          {value ? "Library" : "Choose from library"}
        </Button>
        {value ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-red-400 hover:bg-red-500/15 hover:text-red-300"
            disabled={disabled || isUploading}
            onClick={() => {
              setRemovedUrl(value);
              onChange("");
              setUploadError(null);
            }}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Remove
          </Button>
        ) : null}
      </div>

      <MediaLibraryDialog
        open={isLibraryOpen}
        onOpenChange={setIsLibraryOpen}
        selectedUrl={value}
        onSelect={(imageUrl) => {
          setUploadError(null);
          onChange(imageUrl);
        }}
      />

      {previewFailed ? (
        <p className="flex items-center gap-1 text-xs text-destructive">
          <AlertCircle className="h-3 w-3" />
          This image could not be loaded. Choose another.
        </p>
      ) : null}
      {message ? (
        <p id="imageUrl-error" className="flex items-center gap-1 text-xs text-destructive">
          <AlertCircle className="h-3 w-3" />
          {message}
        </p>
      ) : null}
    </div>
  );
}
