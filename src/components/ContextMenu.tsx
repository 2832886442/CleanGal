import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';

interface MenuItem {
  label: string;
  icon?: string;
  danger?: boolean;
  onClick: () => void;
  divider?: boolean;
}

interface ContextMenuProps {
  x: number;
  y: number;
  items: MenuItem[];
  onClose: () => void;
}

export default function ContextMenu({ x, y, items, onClose }: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ left: x, top: y });

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && menuRef.current.contains(e.target as Node)) return;
      onClose();
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  useEffect(() => {
    if (!menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    const padding = 8;
    let newX = x;
    let newY = y;

    if (newX + rect.width > window.innerWidth) {
      newX = window.innerWidth - rect.width - padding;
    }
    if (newY + rect.height > window.innerHeight) {
      newY = window.innerHeight - rect.height - padding;
    }
    if (newX < padding) newX = padding;
    if (newY < padding) newY = padding;

    setPosition({ left: newX, top: newY });
  }, [x, y]);

  return createPortal(
    <div
      className="context-menu"
      ref={menuRef}
      style={{ left: `${position.left}px`, top: `${position.top}px` }}
    >
      {items.map((item, index) => (
        item.divider ? (
          <div key={`divider-${index}`} className="context-menu-divider" />
        ) : (
          <button
            key={index}
            className={`context-menu-item ${item.danger ? 'context-menu-item-danger' : ''}`}
            onClick={(e) => { e.stopPropagation(); item.onClick(); }}
          >
            {item.icon && <Icon name={item.icon} size={14} />}
            <span>{item.label}</span>
          </button>
        )
      ))}
    </div>,
    document.body
  );
}