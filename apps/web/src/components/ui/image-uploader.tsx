"use client";

import { ChangeEvent, DragEvent, useRef, useState } from "react";
import { uploadItemImageToS3 } from "@/lib/api";

export interface UploadedImageItem {
  fileKey: string;
  previewUrl: string;
  name: string;
}

interface ImageUploaderProps {
  value: UploadedImageItem[];
  onChange: (images: UploadedImageItem[]) => void;
  maxImages?: number;
  disabled?: boolean;
}

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const MAX_SIZE_BYTES = 10 * 1024 * 1024;

export function ImageUploader({
  value,
  onChange,
  maxImages = 8,
  disabled = false,
}: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState("");

  async function processFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0 || disabled) return;
    setError("");

    const remaining = maxImages - value.length;
    if (remaining <= 0) {
      setError(`Maximum ${maxImages} images allowed per listing.`);
      return;
    }

    const candidates = Array.from(fileList).slice(0, remaining);
    const validFiles: File[] = [];

    for (const file of candidates) {
      if (!ALLOWED_TYPES.has(file.type.toLowerCase())) {
        setError(`"${file.name}" is not a supported image (JPEG, PNG, WebP, or GIF).`);
        continue;
      }
      if (file.size <= 0 || file.size > MAX_SIZE_BYTES) {
        setError(`"${file.name}" exceeds the 10 MB size limit.`);
        continue;
      }
      validFiles.push(file);
    }

    if (validFiles.length === 0) return;

    setUploadingCount((c) => c + validFiles.length);
    const uploaded: UploadedImageItem[] = [];

    for (const file of validFiles) {
      try {
        const res = await uploadItemImageToS3(file);
        const previewUrl = URL.createObjectURL(file);
        uploaded.push({
          fileKey: res.fileKey,
          previewUrl,
          name: file.name,
        });
      } catch (err) {
        setError(
          err instanceof Error ? err.message : `Failed to upload "${file.name}"`
        );
      } finally {
        setUploadingCount((c) => Math.max(0, c - 1));
      }
    }

    if (uploaded.length > 0) {
      onChange([...value, ...uploaded]);
    }
  }

  function handleInputChange(e: ChangeEvent<HTMLInputElement>) {
    void processFiles(e.target.files);
    e.target.value = "";
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragActive(false);
    void processFiles(e.dataTransfer.files);
  }

  function handleRemove(index: number) {
    const target = value[index];
    if (target?.previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(target.previewUrl);
    }
    onChange(value.filter((_, i) => i !== index));
  }

  return (
    <div className="space-y-2.5">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        onClick={() => !disabled && inputRef.current?.click()}
        className="cursor-pointer rounded-lg border-2 border-dashed p-4 text-center transition"
        style={{
          borderColor: dragActive ? "#42604e" : "#d5ded2",
          background: dragActive ? "#e9eee2" : "#f7f7f3",
          opacity: disabled ? 0.6 : 1,
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          multiple
          disabled={disabled}
          onChange={handleInputChange}
          className="hidden"
        />
        <p className="text-xs font-semibold" style={{ color: "#2d4035" }}>
          {uploadingCount > 0
            ? `Uploading ${uploadingCount} image${uploadingCount > 1 ? "s" : ""} to S3...`
            : `Drop item images here or click to browse (${value.length}/${maxImages})`}
        </p>
        <p className="mt-1 text-[11px]" style={{ color: "#5e6b65" }}>
          JPEG, PNG, WebP, or GIF up to 10 MB · EXIF metadata stripped automatically
        </p>
      </div>

      {error && (
        <p className="text-xs font-medium" style={{ color: "#b42318" }}>
          {error}
        </p>
      )}

      {value.length > 0 && (
        <div className="grid grid-cols-4 gap-2">
          {value.map((img, idx) => (
            <div
              key={img.fileKey}
              className="group relative aspect-square overflow-hidden rounded-lg border"
              style={{ borderColor: "#d5ded2", background: "#fff" }}
            >
              <img
                src={img.previewUrl}
                alt={img.name}
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleRemove(idx);
                }}
                aria-label={`Remove ${img.name}`}
                className="absolute right-1 top-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold text-white opacity-90 hover:opacity-100"
                style={{ background: "rgba(31, 41, 35, 0.8)" }}
              >
                ✕
              </button>
              {idx === 0 && (
                <span
                  className="absolute bottom-1 left-1 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase text-white"
                  style={{ background: "#42604e" }}
                >
                  Cover
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
