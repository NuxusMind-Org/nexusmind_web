import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '@/components';

interface ShareButtonProps {
  title: string;
  text?: string;
  url?: string;
  iconSize?: number;
  className?: string;
}

const copyUrlToClipboard = async (value: string): Promise<boolean> => {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      // Fall through to legacy textarea copy
    }
  }

  if (typeof document === 'undefined') return false;

  try {
    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, value.length);
    const copied = document.execCommand('copy');
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
};

export const ShareButton = ({
  title,
  text,
  url,
  iconSize = 18,
  className = 'w-10 h-10 rounded-full bg-white/20 hover:bg-white/35 text-white flex items-center justify-center backdrop-blur-md transition-all cursor-pointer shadow-lg border border-white/20 select-none',
}: ShareButtonProps) => {
  const { t } = useTranslation();
  const [isCopied, setIsCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const showCopiedFeedback = () => {
    setIsCopied(true);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setIsCopied(false);
      timerRef.current = null;
    }, 2200);
  };

  const handleShare = async () => {
    const shareUrl = url || (typeof window !== 'undefined' ? window.location.href : '');
    if (!shareUrl) return;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title,
          text: text || title,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        // Fall back to clipboard copy if Web Share fails or is unsupported for this payload
      }
    }

    const copied = await copyUrlToClipboard(shareUrl);
    if (copied) {
      showCopiedFeedback();
    }
  };

  const shareLabel = t('common.share', 'Paylaş');
  const copiedLabel = t('common.linkCopied', 'Link kopyalandı');

  return (
    <div className="relative inline-flex items-center">
      {isCopied && (
        <span
          role="status"
          aria-live="polite"
          className="absolute right-full mr-2.5 whitespace-nowrap px-3 py-1.5 rounded-full bg-black/80 backdrop-blur-md border border-white/20 text-white text-xs font-medium shadow-lg pointer-events-none"
        >
          {copiedLabel}
        </span>
      )}
      <button
        type="button"
        onClick={handleShare}
        aria-label={isCopied ? copiedLabel : shareLabel}
        title={isCopied ? copiedLabel : shareLabel}
        className={className}
      >
        <AppIcon
          icon={isCopied ? 'lucide:check' : 'lucide:share-2'}
          size={iconSize}
          className={isCopied ? 'text-emerald-300' : undefined}
        />
      </button>
    </div>
  );
};
