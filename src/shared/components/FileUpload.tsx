import React, { useRef, useState } from 'react';
import {
  Camera,
  Eye,
  File as FileIcon,
  FileAudio,
  FileText,
  FileVideo,
  Image as ImageIcon,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import type { Evidence, EvidenceTypeTag } from '@/shared/types/models';
import { EVIDENCE_LIMITS } from '@/shared/constants/config';
import { formatFileSize } from '@/shared/utils/formatters';
import { cn } from '@/shared/utils/cn';
import { Badge, Modal } from './ui';
import { Button, IconButton } from './ui/Button';

export const EVIDENCE_TYPE_TAGS: EvidenceTypeTag[] = [
  'Screenshot',
  'Chat log',
  'Transaction proof',
  'Email',
  'Call recording',
  'Log file',
  'Other',
];

export interface FileDropzoneProps {
  onFilesSelected: (files: FileList | File[]) => void;
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  hint?: string;
  showCameraOption?: boolean;
  className?: string;
}

export const FileDropzone: React.FC<FileDropzoneProps> = ({
  onFilesSelected,
  accept = EVIDENCE_LIMITS.acceptedExtensions.join(','),
  multiple = true,
  disabled = false,
  hint = `Up to ${EVIDENCE_LIMITS.maxFileSizeLabel} per file (${EVIDENCE_LIMITS.maxFiles} files, ${EVIDENCE_LIMITS.maxTotalSizeLabel} total)`,
  showCameraOption = true,
  className,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (disabled || !e.dataTransfer.files?.length) return;
    onFilesSelected(e.dataTransfer.files);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={cn(
        'flex flex-col items-center justify-center rounded-card border-2 border-dashed p-6 text-center transition-colors',
        dragging
          ? 'border-brand-primary bg-brand-primary-soft/40'
          : 'border-border-strong bg-bg-surface hover:border-brand-primary/60',
        disabled && 'opacity-50 pointer-events-none',
        className
      )}
    >
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brand-primary-soft text-brand-primary">
        <UploadCloud className="h-6 w-6" aria-hidden="true" />
      </div>
      <p className="text-sm font-semibold text-text-primary">
        Drag and drop files here, or browse from your device
      </p>
      <p className="mt-1 text-xs text-text-muted">{hint}</p>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
        <Button
          variant="primary"
          size="sm"
          onClick={() => inputRef.current?.click()}
          disabled={disabled}
        >
          Browse files
        </Button>
        {showCameraOption && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => cameraRef.current?.click()}
            disabled={disabled}
            leftIcon={<Camera className="h-4 w-4" />}
            className="sm:hidden"
          >
            Take photo
          </Button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="sr-only"
        aria-label="Browse files"
        onChange={(e) => {
          if (e.target.files?.length) {
            onFilesSelected(e.target.files);
            e.target.value = '';
          }
        }}
      />
      {showCameraOption && (
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          aria-label="Take photo"
          onChange={(e) => {
            if (e.target.files?.length) {
              onFilesSelected(e.target.files);
              e.target.value = '';
            }
          }}
        />
      )}
    </div>
  );
};

function getFileIcon(mime: string) {
  if (mime.startsWith('image/')) return ImageIcon;
  if (mime.startsWith('audio/')) return FileAudio;
  if (mime.startsWith('video/')) return FileVideo;
  if (mime === 'application/pdf' || mime.startsWith('text/')) return FileText;
  return FileIcon;
}

export interface FileListProps {
  files: Evidence[];
  editable?: boolean;
  onRemove?: (id: string) => void;
  onRetry?: (id: string) => void;
  onUpdateMeta?: (id: string, patch: Partial<Pick<Evidence, 'caption' | 'evidenceType'>>) => void;
  onPreview?: (file: Evidence) => void;
}

export const FileList: React.FC<FileListProps> = ({
  files,
  editable = true,
  onRemove,
  onRetry,
  onUpdateMeta,
  onPreview,
}) => {
  if (files.length === 0) return null;

  return (
    <ul className="flex flex-col gap-3" aria-label="Uploaded evidence files">
      {files.map((item) => {
        const Icon = getFileIcon(item.mimeType);
        const canPreview =
          Boolean(item.previewUrl) &&
          (item.mimeType.startsWith('image/') || item.mimeType === 'application/pdf');

        return (
          <li
            key={item.id}
            className="flex flex-col gap-3 rounded-card border border-border bg-bg-surface p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                {item.previewUrl && item.mimeType.startsWith('image/') ? (
                  <img
                    src={item.previewUrl}
                    alt={item.fileName}
                    className="h-12 w-12 shrink-0 rounded-control object-cover border border-border"
                  />
                ) : (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-control bg-bg-muted text-text-secondary">
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </div>
                )}

                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-text-primary">
                    {item.fileName}
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-text-muted">
                    <span>{formatFileSize(item.sizeBytes)}</span>
                    <span>•</span>
                    {item.status === 'ready' && <Badge tone="success">Ready</Badge>}
                    {item.status === 'uploading' && <Badge tone="info">Uploading…</Badge>}
                    {item.status === 'failed' && <Badge tone="danger">Failed</Badge>}
                    {item.status === 'rejected' && <Badge tone="danger">Rejected</Badge>}
                  </div>
                  {item.errorReason && (
                    <p className="mt-1 text-xs text-semantic-danger">{item.errorReason}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {canPreview && onPreview && (
                  <IconButton
                    label={`Preview ${item.fileName}`}
                    size="sm"
                    onClick={() => onPreview(item)}
                  >
                    <Eye className="h-4 w-4" />
                  </IconButton>
                )}
                {item.status === 'failed' && onRetry && (
                  <IconButton
                    label={`Retry ${item.fileName}`}
                    size="sm"
                    onClick={() => onRetry(item.id)}
                  >
                    <RefreshCw className="h-4 w-4" />
                  </IconButton>
                )}
                {editable && onRemove && (
                  <IconButton
                    label={`Remove ${item.fileName}`}
                    size="sm"
                    onClick={() => onRemove(item.id)}
                  >
                    <Trash2 className="h-4 w-4 text-semantic-danger" />
                  </IconButton>
                )}
              </div>
            </div>

            {item.status === 'uploading' && (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg-muted">
                <div className="h-full w-2/3 animate-pulse rounded-full bg-brand-primary" />
              </div>
            )}

            {editable && onUpdateMeta && item.status === 'ready' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="mb-1 block text-xs font-medium text-text-muted">
                    Evidence type
                  </label>
                  <select
                    value={item.evidenceType}
                    onChange={(e) =>
                      onUpdateMeta(item.id, { evidenceType: e.target.value as EvidenceTypeTag })
                    }
                    className="min-h-[38px] w-full rounded-control border border-border bg-bg-surface px-2.5 py-1 text-sm text-text-primary"
                  >
                    {EVIDENCE_TYPE_TAGS.map((tag) => (
                      <option key={tag} value={tag}>
                        {tag}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-text-muted">
                    Short caption (optional)
                  </label>
                  <input
                    type="text"
                    value={item.caption ?? ''}
                    onChange={(e) => onUpdateMeta(item.id, { caption: e.target.value })}
                    placeholder="e.g., Screenshot of UPI transaction"
                    className="min-h-[38px] w-full rounded-control border border-border bg-bg-surface px-2.5 py-1 text-sm text-text-primary placeholder:text-text-muted"
                  />
                </div>
              </div>
            )}

            {!editable && (item.evidenceType || item.caption) && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary">
                <Badge tone="neutral">{item.evidenceType}</Badge>
                {item.caption && <span>{item.caption}</span>}
              </div>
            )}

            {item.sha256 && (
              <div className="flex items-center gap-1.5 rounded-control bg-bg-muted/70 px-2.5 py-1.5 text-[11px] text-text-muted font-mono break-all">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-brand-accent" aria-hidden="true" />
                <span>Integrity fingerprint (SHA-256): {item.sha256}</span>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
};

export const FilePreviewModal: React.FC<{
  file: Evidence | null;
  onClose: () => void;
}> = ({ file, onClose }) => {
  if (!file) return null;

  return (
    <Modal
      open={Boolean(file)}
      onClose={onClose}
      title={file.fileName}
      description={`${formatFileSize(file.sizeBytes)} • ${file.evidenceType}`}
      size="lg"
    >
      {file.previewUrl && file.mimeType.startsWith('image/') ? (
        <div className="flex justify-center rounded-control bg-bg-muted p-2">
          <img
            src={file.previewUrl}
            alt={file.fileName}
            className="max-h-[65vh] rounded object-contain"
          />
        </div>
      ) : file.previewUrl && file.mimeType === 'application/pdf' ? (
        <iframe
          src={file.previewUrl}
          title={file.fileName}
          className="h-[65vh] w-full rounded border border-border"
        />
      ) : (
        <p className="text-sm text-text-muted">
          Preview is not available for this file type.
        </p>
      )}
    </Modal>
  );
};

