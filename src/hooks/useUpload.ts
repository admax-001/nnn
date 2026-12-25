import { useState } from 'react';

export interface VideoPreviewData {
  name: string;
  sizeBytes: number;
  durationSec: number;
  width: number;
  height: number;
  mimeType: string;
  timestamps: number[];
  frames: string[];
}

export interface ImagePreviewData {
  name: string;
  sizeBytes: number;
  mimeType: string;
  dataUrl: string;
}

export interface DocumentPreviewData {
  name: string;
  sizeBytes: number;
  mimeType: string;
  previewText: string;
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('读取文件失败'));
    reader.readAsDataURL(file);
  });
}

function compressImage(dataUrl: string, maxEdge = 1280, quality = 0.8): Promise<string> {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const ratio = Math.min(1, maxEdge / Math.max(img.width, img.height, 1));
      const w = Math.max(1, Math.round(img.width * ratio));
      const h = Math.max(1, Math.round(img.height * ratio));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(dataUrl);
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export function useUpload() {
  const [videoData, setVideoData] = useState<VideoPreviewData | null>(null);
  const [imageData, setImageData] = useState<ImagePreviewData | null>(null);
  const [docData, setDocData] = useState<DocumentPreviewData | null>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleVideoFile = async (file: File) => {
    setError(null);
    setProcessing(true);
    try {
      const objectUrl = URL.createObjectURL(file);
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.preload = 'metadata';
      video.src = objectUrl;

      await new Promise<void>((resolve, reject) => {
        video.onloadedmetadata = () => resolve();
        video.onerror = () => reject(new Error('无法读取该视频元数据'));
      });

      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      const width = video.videoWidth || 0;
      const height = video.videoHeight || 0;
      const timestamps =
        duration > 0.5
          ? [0.12, 0.36, 0.64, 0.86].map(r => Number((duration * r).toFixed(1)))
          : [0];

      const frames: string[] = [];
      const canvas = document.createElement('canvas');
      const ratio = width && height ? Math.min(1, 640 / Math.max(width, height)) : 1;
      canvas.width = Math.max(160, Math.round((width || 640) * ratio));
      canvas.height = Math.max(90, Math.round((height || 360) * ratio));
      const ctx = canvas.getContext('2d');

      for (const ts of timestamps) {
        await new Promise<void>(resolve => {
          const onSeeked = () => {
            if (ctx) {
              try {
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                frames.push(canvas.toDataURL('image/jpeg', 0.72));
              } catch {
                // ignore frame draw errors
              }
            }
            resolve();
          };
          video.addEventListener('seeked', onSeeked, { once: true });
          try {
            video.currentTime = Math.min(ts, Math.max(0, duration - 0.1));
          } catch {
            resolve();
          }
          setTimeout(resolve, 600);
        });
      }

      URL.revokeObjectURL(objectUrl);
      setVideoData({
        name: file.name,
        sizeBytes: file.size,
        durationSec: Number(duration.toFixed(1)),
        width,
        height,
        mimeType: file.type,
        timestamps,
        frames,
      });
    } catch {
      setError('解析视频失败，请尝试 MP4 / WebM / MOV 等常见格式。');
    } finally {
      setProcessing(false);
    }
  };

  const handleImageFile = async (file: File) => {
    setError(null);
    setProcessing(true);
    try {
      const raw = await readAsDataUrl(file);
      const compressed = await compressImage(raw, 1280, 0.8);
      setImageData({
        name: file.name,
        sizeBytes: file.size,
        mimeType: file.type || 'image/jpeg',
        dataUrl: compressed,
      });
    } catch {
      setError('读取图片失败，请选择有效的 PNG / JPG / WebP 文件。');
    } finally {
      setProcessing(false);
    }
  };

  const handleDocumentFile = async (file: File) => {
    setError(null);
    setProcessing(true);
    try {
      let previewText = '';
      if (/\.(txt|md|csv|json|log)$/i.test(file.name) || file.type.startsWith('text/')) {
        const text = await file.text();
        previewText = text.slice(0, 6000);
      } else {
        previewText = `已读取文档文件元数据：${file.name}（${file.type || '未知格式'}）。如需逐句核查，可将正文关键段落粘贴至下方补充说明框。`;
      }
      setDocData({
        name: file.name,
        sizeBytes: file.size,
        mimeType: file.type || 'application/octet-stream',
        previewText,
      });
    } catch {
      setError('读取文档失败，请尝试重新选择文件。');
    } finally {
      setProcessing(false);
    }
  };

  const clearVideo = () => setVideoData(null);
  const clearImage = () => setImageData(null);
  const clearDoc = () => setDocData(null);

  return {
    videoData,
    imageData,
    docData,
    processing,
    error,
    setError,
    handleVideoFile,
    handleImageFile,
    handleDocumentFile,
    clearVideo,
    clearImage,
    clearDoc,
  };
}
