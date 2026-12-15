'use client';

import { useEffect, useState } from 'react';
import { Bus as BusIcon, ImagePlus, Pencil, RefreshCw, Trash2 } from 'lucide-react';
import { useStore } from '../../lib/store';
import { createBus, deleteBus, setBusStatus, updateBus } from '../../lib/buses';
import { ApiBus, BUS_TYPES, BusStatus, BusType } from '../../lib/types';
import { AddButton, Badge, confirmDelete, Empty, Field, FormModal, PageHeader } from '../ui';

const MAX_IMAGE_MB = 5;

export default function Fleet() {
  // Buses come from the shared store (loaded from the API), so Bookings sees changes right away.
  const { data, setData, remoteError, reloadRemote } = useStore();
  const buses = data.buses;
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editing, setEditing] = useState<ApiBus | 'new' | null>(null);
  const [retrying, setRetrying] = useState(false);

  const setBuses = (fn: (list: ApiBus[]) => ApiBus[]) => setData((d) => ({ ...d, buses: fn(d.buses) }));
  const replace = (bus: ApiBus) => setBuses((list) => list.map((b) => (b.id === bus.id ? bus : b)));
  const load = async () => {
    setRetrying(true);
    await reloadRemote();
    setRetrying(false);
  };

  const toggleStatus = async (bus: ApiBus) => {
    setBusyId(bus.id);
    const r = await setBusStatus(bus.id, bus.status === 'ACTIVE' ? 'MAINTENANCE' : 'ACTIVE');
    setBusyId(null);
    if (r.ok) replace(r.data);
    else window.alert(r.error);
  };

  const remove = async (bus: ApiBus) => {
    if (!confirmDelete(bus.name)) return;
    setBusyId(bus.id);
    const r = await deleteBus(bus.id);
    setBusyId(null);
    if (r.ok) setBuses((list) => list.filter((b) => b.id !== bus.id));
    else window.alert(r.error);
  };

  return (
    <>
      <PageHeader
        title="Fleet / Buses"
        subtitle="Buses are saved on the server; photos are stored on Cloudinary."
        action={
          <>
            <button className="btn btn-ghost" onClick={load} disabled={retrying} title="Reload from server">
              <RefreshCw size={15} className={retrying ? 'animate-spin' : ''} /> Refresh
            </button>
            <AddButton label="Add bus" onClick={() => setEditing('new')} />
          </>
        }
      />

      {remoteError && buses.length === 0 ? (
        <Empty icon={RefreshCw} title="Couldn't load buses" text="The API server didn't respond. Check that it's running, then try again." action={<button className="btn btn-ghost" onClick={load}><RefreshCw size={15} /> Retry</button>} />
      ) : buses.length === 0 ? (
        <Empty
          icon={BusIcon}
          title="No buses yet"
          text="Add your first bus with its type, registration number and a photo. Active buses show on the website."
          action={<AddButton label="Add bus" onClick={() => setEditing('new')} />}
        />
      ) : (
        <div className="bus-grid">
          {buses.map((bus) => (
            <article key={bus.id} className={`bus-card ${busyId === bus.id ? 'opacity-60' : ''}`}>
              <div className="bus-photo">
                {bus.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={bus.imageUrl} alt={bus.name} />
                ) : (
                  <span>No photo</span>
                )}
              </div>
              <div className="bus-body">
                <div className="bus-title">
                  <div>
                    <h3>{bus.name}</h3>
                    <div className="muted">
                      {bus.busType} · {bus.registrationNumber}
                    </div>
                  </div>
                  <Badge value={bus.status} />
                </div>
                <div className="bus-actions">
                  <button className="btn btn-ghost btn-sm" disabled={busyId === bus.id} onClick={() => toggleStatus(bus)}>
                    {bus.status === 'ACTIVE' ? 'Mark maintenance' : 'Mark active'}
                  </button>
                  <button className="icon-btn" title="Edit" disabled={busyId === bus.id} onClick={() => setEditing(bus)}>
                    <Pencil size={15} />
                  </button>
                  <button className="icon-btn icon-btn-danger" title="Delete" disabled={busyId === bus.id} onClick={() => remove(bus)}>
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {editing && (
        <BusForm
          initial={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(bus) => {
            setBuses((list) => (list.some((b) => b.id === bus.id) ? list.map((b) => (b.id === bus.id ? bus : b)) : [...list, bus]));
            setEditing(null);
          }}
        />
      )}
    </>
  );
}

function BusForm({ initial, onClose, onSaved }: { initial: ApiBus | null; onClose: () => void; onSaved: (b: ApiBus) => void }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [busType, setBusType] = useState<BusType>(initial?.busType ?? 'AC Seater');
  const [status, setStatus] = useState<BusStatus>(initial?.status ?? 'ACTIVE');
  const [reg, setReg] = useState(initial?.registrationNumber ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(initial?.imageUrl ?? null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Free the temporary preview URL when it changes or the form closes.
  useEffect(() => () => {
    if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview);
  }, [preview]);

  const pickFile = (f: File | undefined) => {
    setError('');
    if (!f) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) return setError('Only JPG, PNG or WEBP images are allowed.');
    if (f.size > MAX_IMAGE_MB * 1024 * 1024) return setError(`Image must be smaller than ${MAX_IMAGE_MB}MB.`);
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const save = async () => {
    setSaving(true);
    setError('');
    const fd = new FormData();
    fd.set('name', name.trim());
    fd.set('busType', busType);
    fd.set('status', status);
    fd.set('registrationNumber', reg.trim());
    if (file) fd.set('image', file);

    const r = initial ? await updateBus(initial.id, fd) : await createBus(fd);
    setSaving(false);
    if (r.ok) onSaved(r.data);
    else setError(r.error);
  };

  return (
    <FormModal title={initial ? `Edit ${initial.name}` : 'Add bus'} onClose={onClose} onSave={save} saving={saving} wide>
      {error && <div className="alert alert-error field-full">{error}</div>}
      <Field label="Bus name">
        <input className="input" required value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Bus type">
        <select className="input" value={busType} onChange={(e) => setBusType(e.target.value as BusType)}>
          {BUS_TYPES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </Field>
      <Field label="Status">
        <select className="input" value={status} onChange={(e) => setStatus(e.target.value as BusStatus)}>
          <option value="ACTIVE">Active (shown on website)</option>
          <option value="MAINTENANCE">Maintenance (hidden)</option>
        </select>
      </Field>
      <Field label="Registration number">
        <input className="input" required value={reg} onChange={(e) => setReg(e.target.value.toUpperCase())} placeholder="TN 00 AA 0000" />
      </Field>
      <Field label="Photo" full hint={`JPG, PNG or WEBP, up to ${MAX_IMAGE_MB}MB. ${initial ? 'Choosing a new photo replaces the old one.' : ''}`}>
        <span className="flex items-center gap-4">
          <span className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-xl border border-dashed border-brand-300 bg-brand-50 text-brand-500">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="" className="size-full object-cover" />
            ) : (
              <ImagePlus size={26} />
            )}
          </span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:font-semibold file:text-brand-600 hover:file:bg-brand-100"
            onChange={(e) => pickFile(e.target.files?.[0])}
          />
        </span>
      </Field>
    </FormModal>
  );
}
