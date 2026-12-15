'use client';

import React, { useEffect, useState } from 'react';
import { Inbox, Plus, Search, X } from 'lucide-react';

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action && <div className="page-header-actions">{action}</div>}
    </div>
  );
}

export function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button className="btn btn-primary" onClick={onClick}>
      <Plus size={16} /> {label}
    </button>
  );
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="search-box">
      <Search size={16} />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </label>
  );
}

export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`card ${className}`}>{children}</div>;
}

const badgeTones: Record<string, string> = {
  PENDING: 'yellow',
  CONFIRMED: 'green',
  COMPLETED: 'blue',
  CANCELLED: 'red',
  ACTIVE: 'green',
  MAINTENANCE: 'yellow',
  UNPAID: 'red',
  ADVANCE: 'yellow',
  PAID: 'green',
  REFUNDED: 'gray',
  LIVE: 'green',
  HIDDEN: 'gray',
};

export function Badge({ value, label }: { value: string; label?: string }) {
  return <span className={`badge badge-${badgeTones[value] ?? 'gray'}`}>{label ?? value.toLowerCase()}</span>;
}

// Empty state: soft icon badge, optional title, message and action button.
export function Empty({
  text,
  title,
  icon: Icon = Inbox,
  action,
}: {
  text: string;
  title?: string;
  icon?: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center animate-fade-in">
      <div className="relative mb-5 grid size-20 place-items-center">
        <span className="absolute inset-0 rounded-full bg-brand-100/70" />
        <span className="absolute inset-2 rounded-full bg-gradient-to-br from-brand-50 to-white ring-1 ring-brand-200" />
        <span className="relative text-brand-500">
          <Icon size={30} strokeWidth={1.75} />
        </span>
        <span className="absolute -top-1 right-1 size-2.5 rounded-full bg-brand-300" />
        <span className="absolute bottom-2 -left-1 size-1.5 rounded-full bg-brand-200" />
      </div>
      {title && <h3 className="text-lg font-semibold text-zinc-900">{title}</h3>}
      <p className={`max-w-sm text-sm text-zinc-500 ${title ? 'mt-1.5' : ''}`}>{text}</p>
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export function Modal({
  title,
  onClose,
  children,
  footer,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal animate-slide-up ${wide ? 'modal-wide' : ''}`} role="dialog" aria-label={title}>
        <div className="modal-header">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

// Modal with a form: Save submits, so browser validation (required, min…) runs first.
export function FormModal({
  title,
  onClose,
  onSave,
  children,
  wide,
  saving,
}: {
  title: string;
  onClose: () => void;
  onSave: () => void;
  children: React.ReactNode;
  wide?: boolean;
  saving?: boolean;
}) {
  return (
    <Modal title={title} onClose={onClose} wide={wide}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave();
        }}
      >
        <div className="form-grid">{children}</div>
        <div className="modal-footer modal-footer-inline">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function Field({
  label,
  hint,
  full,
  children,
}: {
  label: string;
  hint?: string;
  full?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className={`field ${full ? 'field-full' : ''}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

// Editable list of short strings (features, image URLs, cities…).
export function ListEditor({
  values,
  onChange,
  placeholder,
}: {
  values: string[];
  onChange: (v: string[]) => void;
  placeholder: string;
}) {
  const [draft, setDraft] = useState('');
  const add = () => {
    const v = draft.trim();
    if (v && !values.includes(v)) onChange([...values, v]);
    setDraft('');
  };
  return (
    <div className="list-editor">
      {values.length > 0 && (
        <div className="chips">
          {values.map((v) => (
            <span key={v} className="chip">
              {v}
              <button type="button" onClick={() => onChange(values.filter((x) => x !== v))} aria-label={`Remove ${v}`}>
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="list-editor-row">
        <input
          className="input"
          value={draft}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
        />
        <button type="button" className="btn btn-ghost" onClick={add}>
          Add
        </button>
      </div>
    </div>
  );
}

// Checkbox group for picking several options.
export function CheckGroup<T extends string>({
  options,
  values,
  onChange,
}: {
  options: { id: T; label: string }[];
  values: T[];
  onChange: (v: T[]) => void;
}) {
  return (
    <div className="check-group">
      {options.map((o) => {
        const checked = values.includes(o.id);
        return (
          <label key={o.id} className={`check ${checked ? 'check-on' : ''}`}>
            <input
              type="checkbox"
              checked={checked}
              onChange={() => onChange(checked ? values.filter((v) => v !== o.id) : [...values, o.id])}
            />
            {o.label}
          </label>
        );
      })}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle-track" />
      <span>{label}</span>
    </label>
  );
}

export function confirmDelete(what: string) {
  return window.confirm(`Delete ${what}? This can't be undone.`);
}
