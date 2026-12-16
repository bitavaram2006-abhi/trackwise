import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AiDelayInsightCard } from '../components/AiDelayInsightCard';
import { PasteUpdateBox } from '../components/PasteUpdateBox';
import { ShipmentRouteMap } from '../components/ShipmentRouteMap';
import {
  SimulatedBadge,
  SourceChip,
  StalledBadge,
  StatusChip,
} from '../components/StatusBadge';
import {
  addMilestone,
  getShipmentByTrackingId,
  getShipmentMilestones,
  listShipments,
} from '../lib/shipments';
import { runAutoSimulation, simulateNextMilestone } from '../lib/simulator';
import type { Milestone, Shipment } from '../lib/types';
import {
  buildLocation,
  formatShortDateTime,
  formatSlipLabel,
  fromDateTimeLocalValue,
  toDateTimeLocalValue,
} from '../utils/formatters';

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

export function ShipmentDetailPage() {
  const { id } = useParams<{ id: string }>();

  const [shipment, setShipment] = useState<Shipment | null>(null);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Add manual milestone form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [milestoneName, setMilestoneName] = useState('');
  const [locationName, setLocationName] = useState('');
  const [actualTime, setActualTime] = useState(() => toDateTimeLocalValue());
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Simulator state
  const [simulatingStep, setSimulatingStep] = useState(false);
  const [autoSimulating, setAutoSimulating] = useState(false);
  const [simStatusMessage, setSimStatusMessage] = useState<string | null>(null);
  const autoStopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      autoStopRef.current?.();
      autoStopRef.current = null;
    };
  }, []);

  // Real-time subscription to shipment metadata
  useEffect(() => {
    if (!id) return;
    let active = true;

    const unsubscribe = listShipments(
      (items) => {
        if (!active) return;
        const match = items.find((s) => s.id === id || s.trackingId === id);
        if (match) {
          setShipment(match);
          setLoading(false);
          setError(null);
        } else {
          void getShipmentByTrackingId(id)
            .then((byTracking) => {
              if (!active) return;
              setShipment(byTracking);
              setLoading(false);
            })
            .catch((err) => {
              if (!active) return;
              setError(err instanceof Error ? err.message : 'Failed to load shipment.');
              setLoading(false);
            });
        }
      },
      (err) => {
        if (!active) return;
        setError(err.message);
        setLoading(false);
      },
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [id]);

  useEffect(() => {
    if (!shipment?.id) return;
    let active = true;

    void getShipmentMilestones(shipment.id)
      .then((rows) => {
        if (active) setMilestones(rows);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load milestones.');
        }
      });

    return () => {
      active = false;
    };
  }, [
    shipment?.id,
    shipment?.eta,
    shipment?.slipMinutes,
    shipment?.dataSource,
  ]);

  const hasSimulatedData =
    (shipment?.dataSource !== undefined && shipment.dataSource !== 'manual') ||
    milestones.some((m) => m.source === 'simulated');

  // Pair planned milestones with recorded actual milestones
  const timelineRows = useMemo(() => {
    if (!shipment) return [];

    const actualByName = new Map<string, Milestone>();
    for (const m of milestones) {
      actualByName.set(normalize(m.name), m);
    }

    const usedNames = new Set<string>();
    const plannedRows = shipment.plannedMilestones.map((planned) => {
      const key = normalize(planned.name);
      const actual = actualByName.get(key);
      if (actual) usedNames.add(key);

      const delayMinutes = actual
        ? Math.round(
            (Date.parse(actual.actualTime) - Date.parse(planned.plannedTime)) / 60_000,
          )
        : null;

      return {
        key: `${planned.name}-${planned.plannedTime}`,
        name: planned.name,
        locationName: actual?.location?.name || planned.location.name,
        plannedTime: planned.plannedTime,
        actual,
        delayMinutes,
      };
    });

    const extraRows = milestones
      .filter((m) => !usedNames.has(normalize(m.name)))
      .map((m) => ({
        key: m.id ?? `${m.name}-${m.actualTime}`,
        name: m.name,
        locationName: m.location.name,
        plannedTime: m.plannedTime,
        actual: m,
        delayMinutes: m.plannedTime
          ? Math.round(
              (Date.parse(m.actualTime) - Date.parse(m.plannedTime)) / 60_000,
            )
          : null,
      }));

    return [...plannedRows, ...extraRows];
  }, [shipment, milestones]);

  const nextUncompleted = useMemo(
    () => timelineRows.find((r) => !r.actual) ?? null,
    [timelineRows],
  );

  const completionPct = useMemo(() => {
    if (!shipment || shipment.plannedMilestones.length === 0) return 0;
    const completed = timelineRows.filter((r) => Boolean(r.actual)).length;
    return Math.min(
      100,
      Math.round((completed / shipment.plannedMilestones.length) * 100),
    );
  }, [shipment, timelineRows]);

  const refreshMilestones = async () => {
    if (!shipment?.id) return;
    const refreshed = await getShipmentMilestones(shipment.id);
    setMilestones(refreshed);
  };

  const handleSimulateNext = async () => {
    if (!shipment || simulatingStep) return;
    setSimulatingStep(true);
    setSimStatusMessage('Simulating next milestone...');
    try {
      const result = await simulateNextMilestone(shipment);
      setSimStatusMessage(result.message);
      if (result.added) {
        await refreshMilestones();
      }
    } catch (err) {
      setSimStatusMessage(
        err instanceof Error ? err.message : 'Simulation failed.',
      );
    } finally {
      setSimulatingStep(false);
    }
  };

  const handleToggleAutoSimulate = () => {
    if (autoSimulating) {
      autoStopRef.current?.();
      autoStopRef.current = null;
      setAutoSimulating(false);
      return;
    }

    if (!shipment?.id) return;
    setAutoSimulating(true);
    setSimStatusMessage('Auto-simulation running every 3 seconds...');
    autoStopRef.current = runAutoSimulation(shipment.id, 3000, (reason) => {
      autoStopRef.current = null;
      setAutoSimulating(false);
      setSimStatusMessage(reason);
    });
  };

  const openAddForm = () => {
    if (nextUncompleted && !milestoneName) {
      setMilestoneName(nextUncompleted.name);
      setLocationName(nextUncompleted.locationName);
    }
    setActualTime(toDateTimeLocalValue());
    setFormError(null);
    setShowPasteBox(false);
    setShowAddForm(true);
  };

  const openPasteBox = () => {
    setShowAddForm(false);
    setShowPasteBox((prev) => !prev);
  };

  const handleSelectPlannedMilestone = (selectedName: string) => {
    setMilestoneName(selectedName);
    const matched = shipment?.plannedMilestones.find(
      (p) => normalize(p.name) === normalize(selectedName),
    );
    if (matched) {
      setLocationName(matched.location.name);
    }
  };

  const handleAddMilestoneSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!shipment?.id) return;
    setFormError(null);

    if (!milestoneName.trim() || !locationName.trim() || !actualTime) {
      setFormError('Milestone name, location, and actual time are required.');
      return;
    }

    const matchedPlanned = shipment.plannedMilestones.find(
      (p) => normalize(p.name) === normalize(milestoneName),
    );
    const isoActual = fromDateTimeLocalValue(actualTime);

    setSubmitting(true);
    try {
      await addMilestone(shipment.id, {
        name: milestoneName.trim(),
        location: matchedPlanned?.location ?? buildLocation(locationName),
        plannedTime: matchedPlanned?.plannedTime ?? isoActual,
        actualTime: isoActual,
        source: 'manual',
        note: note.trim(),
      });
      const refreshed = await getShipmentMilestones(shipment.id);
      setMilestones(refreshed);
      setMilestoneName('');
      setLocationName('');
      setNote('');
      setShowAddForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save milestone.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#E4E1EE] bg-white p-8 text-center text-sm text-[#777587]">
        Loading shipment details...
      </div>
    );
  }

  if (error || !shipment) {
    return (
      <div className="space-y-4">
        <Link
          to="/"
          className="inline-flex items-center text-sm font-medium text-[#3525CD] hover:underline"
        >
          ← Back to Dashboard
        </Link>
        <div className="rounded-2xl border border-red-200 bg-[#FEF2F2] p-6 text-sm text-[#991B1B]">
          {error ?? `Shipment "${id}" was not found.`}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Simulator banner while simulating */}
      {(simulatingStep || autoSimulating) && (
        <div
          role="status"
          className="flex flex-col justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900 sm:flex-row sm:items-center"
        >
          <span>SIMULATED DATA: not live tracking</span>
          {simStatusMessage && (
            <span className="text-xs font-medium text-amber-800">
              {simStatusMessage}
            </span>
          )}
        </div>
      )}

      {/* Header card */}
      <div className="rounded-2xl border border-[#E4E1EE] bg-white p-6 shadow-2xs">
        <div className="flex flex-col justify-between gap-2 text-xs text-[#777587] sm:flex-row sm:items-center">
          <Link
            to="/"
            className="font-medium text-[#464555] transition-colors hover:text-[#3525CD]"
          >
            ← Back to Dashboard
          </Link>
          <span>
            {shipment.carrier} · {shipment.origin.name} → {shipment.destination.name}
          </span>
        </div>

        <div className="mt-4 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-[#1B1B24]">
                {shipment.trackingId}
              </h1>
              <StatusChip status={shipment.status} />
              {shipment.stalled && <StalledBadge />}
              {hasSimulatedData && (
                <SimulatedBadge dataSource="simulated" fullLabel />
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#777587]">
              <span>Ref: {shipment.reference}</span>
              <span>Supplier: {shipment.supplier}</span>
              <Link
                to={`/track/${shipment.trackingId}`}
                className="font-medium text-[#3525CD] hover:underline"
              >
                Public tracking link →
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6 border-t border-[#E4E1EE] pt-4 sm:grid-cols-3 lg:border-t-0 lg:pt-0">
            <div>
              <p className="text-xs font-medium text-[#777587]">ETA</p>
              <p className="mt-0.5 text-base font-bold text-[#1B1B24]">
                {formatShortDateTime(shipment.eta)}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-[#777587]">Promised date</p>
              <p className="mt-0.5 text-base font-bold text-[#1B1B24]">
                {formatShortDateTime(shipment.promisedDate)}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-[#777587]">Current slip</p>
              <p className="mt-0.5 text-base font-bold text-[#1B1B24]">
                {formatSlipLabel(shipment.slipMinutes)}
              </p>
            </div>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E1EE] pt-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleSimulateNext()}
              disabled={
                simulatingStep ||
                autoSimulating ||
                shipment.status === 'DELIVERED'
              }
              className="inline-flex items-center justify-center rounded-xl border border-[#C7C4D8] bg-white px-3.5 py-2 text-xs font-semibold text-[#1B1B24] transition-colors hover:bg-[#F5F2FF] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {simulatingStep ? 'Simulating...' : 'Simulate next milestone'}
            </button>
            <button
              type="button"
              onClick={handleToggleAutoSimulate}
              disabled={
                !autoSimulating &&
                (simulatingStep || shipment.status === 'DELIVERED')
              }
              className={`inline-flex items-center justify-center rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                autoSimulating
                  ? 'bg-amber-500 text-white hover:bg-amber-600'
                  : 'border border-[#C7C4D8] bg-white text-[#1B1B24] hover:bg-[#F5F2FF]'
              }`}
            >
              {autoSimulating ? 'Stop auto-simulate' : 'Auto-simulate'}
            </button>
          </div>
          {simStatusMessage && !(simulatingStep || autoSimulating) && (
            <span className="text-xs font-medium text-[#464555]">
              {simStatusMessage}
            </span>
          )}
        </div>
      </div>

      {/* Main grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: Vertical timeline + Add milestone form */}
        <div className="rounded-2xl border border-[#E4E1EE] bg-white p-6 shadow-2xs lg:col-span-2">
          <div className="flex flex-col justify-between gap-3 border-b border-[#E4E1EE] pb-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-semibold text-[#1B1B24]">Milestones</h2>
              <p className="mt-0.5 text-xs text-[#777587]">
                Planned vs. actual checkpoints along the corridor.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openPasteBox}
                className="inline-flex items-center justify-center rounded-xl border border-[#C7C4D8] bg-white px-3.5 py-2 text-xs font-semibold text-[#1B1B24] transition-colors hover:bg-[#F5F2FF]"
              >
                {showPasteBox ? 'Close paste box' : 'Paste update text'}
              </button>
              <button
                type="button"
                onClick={() => (showAddForm ? setShowAddForm(false) : openAddForm())}
                className="inline-flex items-center justify-center rounded-xl bg-[#3525CD] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#4F46E5]"
              >
                {showAddForm ? 'Close form' : '+ Add milestone'}
              </button>
            </div>
          </div>

          {showPasteBox && (
            <PasteUpdateBox
              shipment={shipment}
              onSaved={refreshMilestones}
              onClose={() => setShowPasteBox(false)}
            />
          )}

          {showAddForm && (
            <form
              onSubmit={handleAddMilestoneSubmit}
              className="mt-4 space-y-4 rounded-xl border border-indigo-200 bg-[#F5F2FF]/60 p-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#1B1B24]">
                  Record manual milestone
                </h3>
                <span className="text-xs font-medium text-[#3525CD]">
                  source: manual
                </span>
              </div>

              {formError && (
                <div className="rounded-lg border border-red-200 bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-[#464555]">
                    Milestone
                  </span>
                  <input
                    type="text"
                    required
                    list="planned-milestone-names"
                    value={milestoneName}
                    onChange={(e) => handleSelectPlannedMilestone(e.target.value)}
                    placeholder="Select or enter checkpoint"
                    className="mt-1 w-full rounded-lg border border-[#C7C4D8] bg-white px-3 py-2 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:outline-none"
                  />
                  <datalist id="planned-milestone-names">
                    {shipment.plannedMilestones.map((p) => (
                      <option key={p.name} value={p.name} />
                    ))}
                  </datalist>
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-[#464555]">
                    Location
                  </span>
                  <input
                    type="text"
                    required
                    value={locationName}
                    onChange={(e) => setLocationName(e.target.value)}
                    placeholder="City or hub"
                    className="mt-1 w-full rounded-lg border border-[#C7C4D8] bg-white px-3 py-2 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-[#464555]">
                    Actual time
                  </span>
                  <input
                    type="datetime-local"
                    required
                    value={actualTime}
                    onChange={(e) => setActualTime(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#C7C4D8] bg-white px-3 py-2 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-[#464555]">
                    Note (optional)
                  </span>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Dispatch scan or delay reason"
                    className="mt-1 w-full rounded-lg border border-[#C7C4D8] bg-white px-3 py-2 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:outline-none"
                  />
                </label>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="rounded-lg border border-[#C7C4D8] bg-white px-3.5 py-2 text-xs font-semibold text-[#464555] hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#3525CD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4F46E5] disabled:opacity-60"
                >
                  {submitting ? 'Saving...' : 'Save milestone'}
                </button>
              </div>
            </form>
          )}

          {/* Vertical Timeline */}
          <div className="mt-6">
            {timelineRows.length === 0 ? (
              <p className="text-sm text-[#777587]">No milestones defined.</p>
            ) : (
              <ol className="space-y-0">
                {timelineRows.map((row, idx) => {
                  const isCompleted = Boolean(row.actual);
                  const isLast = idx === timelineRows.length - 1;
                  const delayed =
                    row.delayMinutes !== null && row.delayMinutes > 0;
                  const ahead =
                    row.delayMinutes !== null && row.delayMinutes < 0;

                  return (
                    <li key={row.key} className="relative flex gap-4 pb-6 last:pb-0">
                      {!isLast && (
                        <span
                          aria-hidden="true"
                          className={`absolute top-8 left-4 h-[calc(100%-2rem)] w-0.5 ${
                            isCompleted ? 'bg-[#3525CD]/30' : 'bg-[#E4E1EE]'
                          }`}
                        />
                      )}

                      <div
                        className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                          isCompleted
                            ? delayed
                              ? 'border-amber-300 bg-[#FFFBEB] text-[#92400E]'
                              : 'border-emerald-300 bg-[#ECFDF5] text-[#065F46]'
                            : 'border-[#E4E1EE] bg-[#F5F2FF] text-[#777587]'
                        }`}
                      >
                        {isCompleted ? (delayed ? '!' : '✓') : idx + 1}
                      </div>

                      <div className="min-w-0 flex-1 pt-0.5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-[#1B1B24]">
                              {row.name} — {row.locationName}
                            </p>
                            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#464555]">
                              <span>
                                Planned:{' '}
                                <strong className="font-medium text-[#1B1B24]">
                                  {formatShortDateTime(row.plannedTime)}
                                </strong>
                              </span>
                              <span>
                                Actual:{' '}
                                <strong className="font-medium text-[#1B1B24]">
                                  {row.actual
                                    ? formatShortDateTime(row.actual.actualTime)
                                    : 'Pending'}
                                </strong>
                              </span>
                            </div>
                            {row.actual?.note && (
                              <p className="mt-1 text-xs text-[#777587]">
                                {row.actual.note}
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {row.delayMinutes !== null && (
                              <span
                                className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                                  delayed
                                    ? row.delayMinutes >= 120
                                      ? 'bg-[#FEF2F2] text-[#991B1B]'
                                      : 'bg-[#FFFBEB] text-[#92400E]'
                                    : ahead
                                      ? 'bg-[#ECFDF5] text-[#065F46]'
                                      : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {row.delayMinutes > 0
                                  ? `+${row.delayMinutes} min`
                                  : `${row.delayMinutes} min`}
                              </span>
                            )}
                            {row.actual && <SourceChip source={row.actual.source} />}
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </div>

        {/* Right: Route map + AI delay insight + Risk assessment */}
        <div className="space-y-6">
          <ShipmentRouteMap
            shipment={shipment}
            milestones={milestones}
            completionPct={completionPct}
          />

          <AiDelayInsightCard shipment={shipment} />

          <div className="rounded-2xl border border-[#E4E1EE] bg-white p-6 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#1B1B24]">
                Risk assessment
              </h2>
              <span className="rounded-md bg-[#E2DFFF]/70 px-2.5 py-0.5 text-xs font-semibold text-[#3525CD]">
                {formatSlipLabel(shipment.slipMinutes)}
              </span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#464555]">
              {shipment.riskReason}
            </p>
            <dl className="mt-4 space-y-2 border-t border-[#E4E1EE] pt-4 text-xs">
              <div className="flex justify-between">
                <dt className="text-[#777587]">Status</dt>
                <dd className="font-semibold text-[#1B1B24]">{shipment.status}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#777587]">Stalled</dt>
                <dd className="font-semibold text-[#1B1B24]">
                  {shipment.stalled ? 'Yes' : 'No'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#777587]">Data source</dt>
                <dd className="font-semibold text-[#1B1B24]">{shipment.dataSource}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
