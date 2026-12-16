import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { createShipment } from '../lib/shipments';
import {
  buildLocation,
  fromDateTimeLocalValue,
  toDateTimeLocalValue,
} from '../utils/formatters';

interface MilestoneDraft {
  key: string;
  name: string;
  locationName: string;
  plannedTime: string;
}

function defaultTrackingId(): string {
  return `TW-${Math.floor(1000 + Math.random() * 9000)}`;
}

function addHoursLocal(hours: number): string {
  return toDateTimeLocalValue(new Date(Date.now() + hours * 3_600_000));
}

export function NewShipmentPage() {
  const navigate = useNavigate();

  const [trackingId, setTrackingId] = useState(defaultTrackingId);
  const [reference, setReference] = useState('');
  const [carrier, setCarrier] = useState('');
  const [supplier, setSupplier] = useState('');
  const [originName, setOriginName] = useState('');
  const [destinationName, setDestinationName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [promisedDate, setPromisedDate] = useState(() => addHoursLocal(48));

  const [milestones, setMilestones] = useState<MilestoneDraft[]>(() => [
    {
      key: 'm-1',
      name: 'Origin pickup',
      locationName: '',
      plannedTime: addHoursLocal(2),
    },
    {
      key: 'm-2',
      name: 'Transit hub arrival',
      locationName: '',
      plannedTime: addHoursLocal(20),
    },
    {
      key: 'm-3',
      name: 'Final delivery',
      locationName: '',
      plannedTime: addHoursLocal(44),
    },
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAddMilestoneRow = () => {
    setMilestones((prev) => [
      ...prev,
      {
        key: `m-${Date.now()}-${prev.length + 1}`,
        name: '',
        locationName: '',
        plannedTime: prev.length > 0 ? prev[prev.length - 1].plannedTime : promisedDate,
      },
    ]);
  };

  const handleRemoveMilestoneRow = (key: string) => {
    setMilestones((prev) => (prev.length > 1 ? prev.filter((m) => m.key !== key) : prev));
  };

  const handleMilestoneChange = (
    key: string,
    field: keyof Omit<MilestoneDraft, 'key'>,
    value: string,
  ) => {
    setMilestones((prev) =>
      prev.map((row) => (row.key === key ? { ...row, [field]: value } : row)),
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!trackingId.trim() || !reference.trim() || !carrier.trim()) {
      setError('Tracking ID, reference, and carrier are required.');
      return;
    }
    if (!originName.trim() || !destinationName.trim()) {
      setError('Origin and destination are required.');
      return;
    }

    const validMilestones = milestones.filter(
      (m) => m.name.trim() && m.locationName.trim() && m.plannedTime,
    );
    if (validMilestones.length === 0) {
      setError('Add at least one complete planned milestone (name, location, and time).');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createShipment({
        trackingId: trackingId.trim(),
        reference: reference.trim(),
        carrier: carrier.trim(),
        supplier: supplier.trim() || 'Direct Supplier',
        origin: buildLocation(originName),
        destination: buildLocation(destinationName),
        customerEmail: customerEmail.trim(),
        promisedDate: fromDateTimeLocalValue(promisedDate),
        plannedMilestones: validMilestones.map((m) => ({
          name: m.name.trim(),
          location: buildLocation(m.locationName),
          plannedTime: fromDateTimeLocalValue(m.plannedTime),
        })),
      });
      navigate(`/shipments/${created.id ?? created.trackingId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create shipment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1B1B24]">
          Register new shipment
        </h1>
        <p className="mt-1 text-sm text-[#464555]">
          Enter shipment details and planned corridor milestones to start tracking.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]">
          {error}
        </div>
      )}

      {/* Shipment details */}
      <div className="rounded-2xl border border-[#E4E1EE] bg-white p-6 shadow-2xs">
        <div className="border-b border-[#E4E1EE] pb-4">
          <h2 className="text-lg font-semibold text-[#1B1B24]">Shipment details</h2>
          <p className="mt-0.5 text-xs text-[#777587]">
            Core route, carrier, and promised delivery window.
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-semibold text-[#464555]">Reference</span>
            <input
              type="text"
              required
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="PO-2099"
              className="mt-1.5 w-full rounded-xl border border-[#C7C4D8] bg-white px-3.5 py-2.5 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:ring-2 focus:ring-[#3525CD]/15 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-[#464555]">Tracking ID</span>
            <input
              type="text"
              required
              value={trackingId}
              onChange={(e) => setTrackingId(e.target.value)}
              placeholder="TW-849215"
              className="mt-1.5 w-full rounded-xl border border-[#C7C4D8] bg-white px-3.5 py-2.5 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:ring-2 focus:ring-[#3525CD]/15 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-[#464555]">Carrier</span>
            <input
              type="text"
              required
              list="carrier-options"
              value={carrier}
              onChange={(e) => setCarrier(e.target.value)}
              placeholder="Delhivery / FedEx Freight"
              className="mt-1.5 w-full rounded-xl border border-[#C7C4D8] bg-white px-3.5 py-2.5 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:ring-2 focus:ring-[#3525CD]/15 focus:outline-none"
            />
            <datalist id="carrier-options">
              <option value="Delhivery" />
              <option value="Blue Dart" />
              <option value="TCI Express" />
              <option value="FedEx Freight" />
              <option value="DHL Express" />
              <option value="UPS Supply Chain" />
            </datalist>
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-[#464555]">Supplier</span>
            <input
              type="text"
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              placeholder="Deccan Pharma Pvt Ltd"
              className="mt-1.5 w-full rounded-xl border border-[#C7C4D8] bg-white px-3.5 py-2.5 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:ring-2 focus:ring-[#3525CD]/15 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-[#464555]">Origin</span>
            <input
              type="text"
              required
              value={originName}
              onChange={(e) => setOriginName(e.target.value)}
              placeholder="Hyderabad"
              className="mt-1.5 w-full rounded-xl border border-[#C7C4D8] bg-white px-3.5 py-2.5 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:ring-2 focus:ring-[#3525CD]/15 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-[#464555]">Destination</span>
            <input
              type="text"
              required
              value={destinationName}
              onChange={(e) => setDestinationName(e.target.value)}
              placeholder="Chennai"
              className="mt-1.5 w-full rounded-xl border border-[#C7C4D8] bg-white px-3.5 py-2.5 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:ring-2 focus:ring-[#3525CD]/15 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-[#464555]">
              Customer email
            </span>
            <input
              type="email"
              required
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder="receiving@example.com"
              className="mt-1.5 w-full rounded-xl border border-[#C7C4D8] bg-white px-3.5 py-2.5 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:ring-2 focus:ring-[#3525CD]/15 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-[#464555]">
              Promised date
            </span>
            <input
              type="datetime-local"
              required
              value={promisedDate}
              onChange={(e) => setPromisedDate(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#C7C4D8] bg-white px-3.5 py-2.5 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:ring-2 focus:ring-[#3525CD]/15 focus:outline-none"
            />
          </label>
        </div>
      </div>

      {/* Planned milestones */}
      <div className="rounded-2xl border border-[#E4E1EE] bg-white p-6 shadow-2xs">
        <div className="flex flex-col justify-between gap-3 border-b border-[#E4E1EE] pb-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold text-[#1B1B24]">
              Planned milestones
            </h2>
            <p className="mt-0.5 text-xs text-[#777587]">
              Define expected checkpoints in order to track schedule adherence.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddMilestoneRow}
            className="inline-flex items-center justify-center rounded-xl border border-[#C7C4D8] bg-white px-3.5 py-2 text-xs font-semibold text-[#1B1B24] transition-colors hover:bg-[#F5F2FF]"
          >
            + Add milestone
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div className="hidden grid-cols-[1fr_1fr_220px_76px] gap-3 px-2 text-xs font-semibold text-[#777587] md:grid">
            <span>Milestone name</span>
            <span>Location</span>
            <span>Planned time</span>
            <span className="text-right">Action</span>
          </div>

          {milestones.map((row) => (
            <div
              key={row.key}
              className="grid grid-cols-1 gap-3 rounded-xl border border-[#E4E1EE] bg-[#FCF8FF] p-3 md:grid-cols-[1fr_1fr_220px_76px] md:items-center"
            >
              <input
                type="text"
                required
                value={row.name}
                onChange={(e) =>
                  handleMilestoneChange(row.key, 'name', e.target.value)
                }
                placeholder="Milestone name"
                aria-label="Milestone name"
                className="w-full rounded-lg border border-[#C7C4D8] bg-white px-3 py-2 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:outline-none"
              />
              <input
                type="text"
                required
                value={row.locationName}
                onChange={(e) =>
                  handleMilestoneChange(row.key, 'locationName', e.target.value)
                }
                placeholder="City / Hub"
                aria-label="Milestone location"
                className="w-full rounded-lg border border-[#C7C4D8] bg-white px-3 py-2 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:outline-none"
              />
              <input
                type="datetime-local"
                required
                value={row.plannedTime}
                onChange={(e) =>
                  handleMilestoneChange(row.key, 'plannedTime', e.target.value)
                }
                aria-label="Planned time"
                className="w-full rounded-lg border border-[#C7C4D8] bg-white px-3 py-2 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:outline-none"
              />
              <button
                type="button"
                disabled={milestones.length <= 1}
                onClick={() => handleRemoveMilestoneRow(row.key)}
                className="rounded-lg px-2.5 py-2 text-xs font-medium text-[#464555] transition-colors hover:bg-red-50 hover:text-[#991B1B] disabled:cursor-not-allowed disabled:opacity-40 md:text-right"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Footer actions */}
      <div className="flex flex-col-reverse justify-end gap-3 sm:flex-row">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="rounded-xl border border-[#C7C4D8] bg-white px-5 py-2.5 text-sm font-semibold text-[#1B1B24] transition-colors hover:bg-[#F0ECF9]"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="rounded-xl bg-[#3525CD] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#4F46E5] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Creating shipment...' : 'Create shipment'}
        </button>
      </div>
    </form>
  );
}
