import { useEffect, useRef, ReactNode } from 'react';
import Icon from './Icon';

export default function Modal({
  title,
  icon,
  size,
  onClose,
  closeOnOverlay = true,
  confirmBeforeClose = false,
  children,
  className = '',
  overlayClassName = '',
}: {
  title?: string;
  icon?: string;
  size?: 'sm' | 'lg';
  onClose?: () => void;
  closeOnOverlay?: boolean;
  confirmBeforeClose?: boolean;
  children: ReactNode;
  className?: string;
  overlayClassName?: string;
}) {
  const mouseDownOnOverlay = useRef(false);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose, confirmBeforeClose]);

  const handleClose = () => {
    if (confirmBeforeClose && !window.confirm('有未保存的修改，确定放弃吗？')) return;
    if (onClose) onClose();
  };

  const sizeClass = size === 'sm' ? ' modal-sm' : size === 'lg' ? ' modal-lg' : '';

  const handleMouseDown = (e: React.MouseEvent) => {
    mouseDownOnOverlay.current = (e.target === e.currentTarget);
  };

  const handleOverlayClick = (e: React.MouseEvent) => {
    if (closeOnOverlay && mouseDownOnOverlay.current && e.target === e.currentTarget) {
      handleClose();
    }
    mouseDownOnOverlay.current = false;
  };

  return (
    <div
      className={`modal-overlay${overlayClassName ? ' ' + overlayClassName : ''}`}
      onMouseDown={handleMouseDown}
      onClick={handleOverlayClick}
    >
      <div className={`modal${sizeClass}${className ? ' ' + className : ''}`}>
        {onClose && (
          <button className="modal-close" onClick={handleClose} title="关闭" aria-label="关闭">
            <Icon name="x" size={16} />
          </button>
        )}
        {title && (
          <h3 className="modal-title">
            {icon && <Icon name={icon} size={18} />}
            <span>{title}</span>
          </h3>
        )}
        {children}
      </div>
    </div>
  );
}