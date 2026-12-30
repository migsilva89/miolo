import { Dialog, DialogClose, DialogContent } from '@miolo/ui';
import { X } from 'lucide-react';
import { useState } from 'react';
import styles from './chat-lightbox.module.css';

interface ChatLightboxProps {
  src: string;
  alt: string;
  className?: string;
  onFailed?: () => void;
}

export function ChatLightbox({ src, alt, className, onFailed }: ChatLightboxProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        aria-label={`Open ${alt || 'image'} large`}
        className={styles.trigger}
        type="button"
        onClick={() => setIsOpen(true)}
      >
        <img
          alt={alt}
          className={className}
          src={src}
          onError={onFailed}
        />
      </button>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent
          bare
          className={styles.content}
          overlayClassName={styles.backdrop}
          title={alt || 'Image'}
          onClick={() => setIsOpen(false)}
        >
          <img
            alt={alt}
            className={styles.large}
            src={src}
          />
          <DialogClose aria-label="Close image" className={styles.close}>
            <X size={18} />
          </DialogClose>
        </DialogContent>
      </Dialog>
    </>
  );
}
