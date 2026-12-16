import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { SimulatedBadge } from '../components/StatusBadge';
import { getShipmentByTrackingId, getShipmentMilestones } from '../lib/shipments';
import type { Milestone, Shipment } from '../lib/types';
import { formatShortDateTime } from '../utils/formatters';

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

function formatBehindBanner(shipment: Shipment): {
  label: string;
  pillClasses: string;
  dotClasses: string;
} {
  if (shipment.status === 'DELIVERED') {
    return {
      label: 'Delivered',
      pillClasses: 'bg-[#EFF6FF] text-[#1E40AF]',
      dotClasses: 'bg-[#3B82F6]',
    };
  }
  if (shipment.status === 'DELAYED') {
    const mins = Math.max(0, shipment.slipMinutes);
    const hrs = Math.floor(mins / 60);
    const rem = mins % 60;
    const text =
      hrs > 0 ? `Delayed (~${hrs}h ${rem}m behind)` : `Delayed (${mins}m behind)`;
    return {
      label: text,
      pillClasses: 'bg-[#FEF2F2] text-[#991B1B]',
      dotClasses: 'bg-[#EF4444]',
    };
  }
  if (shipment.status === 'AT_RISK') {
    const mins = shipment.slipMinutes;
    const hrs = Math.floor(Math.abs(mins) / 60);
    const rem = Math.abs(mins) % 60;
    const text =
      mins > 0
        ? hrs > 0
          ? `Running ~${hrs}h ${rem}m behind`
          : `Running ~${mins}m behind`
        : 'At risk — tight buffer';
    return {
      label: text,
      pillClasses: 'bg-[#FFFBEB] text-[#92400E]',
      dotClasses: 'bg-[#F59E0B]',
    };
  }
  return {
    label: 'On schedule',
    pillClasses: 'bg-[#ECFDF5] text-[#065F46]',
    dotClasses: 'bg-[#10B981]',
  };
}

export function PublicTrackPage() {
  const { trackingId } = useParams<{ trackingId: string }>();

  const [shipment, setShipment] = useState<Shipment | null>(null);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!trackingId) return;
    let active = true;

    void getShipmentByTrackingId(trackingId)
      .then(async (found) => {
        if (!active) return;
        setShipment(found);
        if (found?.id) {
          const rows = await getShipmentMilestones(found.id);
          if (active) setMilestones(rows);
        } else {
          setMilestones([]);
        }
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : 'Unable to load tracking details.',
        );
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [trackingId]);

  const timeline = useMemo(() => {
    if (!shipment) return [];

    const actualByName = new Map<string, Milestone>();
    for (const m of milestones) {
      actualByName.set(normalize(m.name), m);
    }

    let lastCompletedIdx = -1;
    const rows = shipment.plannedMilestones.map((planned, idx) => {
      const actual = actualByName.get(normalize(planned.name));
      if (actual) lastCompletedIdx = idx;

      const plannedMs = Date.parse(planned.plannedTime);
      const estIso =
        !actual && !Number.isNaN(plannedMs)
          ? new Date(plannedMs + shipment.slipMinutes * 60_000).toISOString()
          : planned.plannedTime;

      return {
        key: `${planned.name}-${idx}`,
        name: planned.name,
        locationName: actual?.location?.name || planned.location.name,
        actual,
        estimatedTime: estIso,
      };
    });

    return rows.map((row, idx) => ({
      ...row,
      isCompleted: Boolean(row.actual),
      isCurrent: idx === lastCompletedIdx,
    }));
  }, [shipment, milestones]);

  const completedCount = timeline.filter((r) => r.isCompleted).length;
  const totalSteps = timeline.length;
  const currentLocationName =
    timeline.find((r) => r.isCurrent)?.locationName ??
    shipment?.origin.name ??
    '';
  const hasSimulatedData =
    (shipment?.dataSource !== undefined && shipment.dataSource !== 'manual') ||
    milestones.some((m) => m.source === 'simulated');

  return (
    <div className="min-h-screen bg-[#F5F2FF] text-[#1B1B24]">
      <header className="border-b border-[#E4E1EE] bg-white">
        <div className="mx-auto flex h-16 max-w-2xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#3525CD] text-xs font-bold text-white">
              TW
            </span>
            <span className="text-base font-bold text-[#1B1B24]">TrackWise</span>
          </Link>
          <div className="flex items-center gap-2">
            {hasSimulatedData && (
              <SimulatedBadge dataSource="simulated" fullLabel />
            )}
            <span className="text-sm font-semibold text-[#464555]">
              {shipment?.trackingId ?? trackingId}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-5 px-4 py-6 sm:px-6 sm:py-8">
        {loading ? (
          <div className="rounded-2xl border border-[#E4E1EE] bg-white p-8 text-center text-sm text-[#777587] shadow-2xs">
            Loading shipment status...
          </div>
        ) : error || !shipment ? (
          <div className="rounded-2xl border border-red-200 bg-white p-6 text-center shadow-2xs">
            <h1 className="text-lg font-bold text-[#1B1B24]">
              Tracking ID not found
            </h1>
            <p className="mt-1 text-sm text-[#464555]">
              {error ?? `No shipment found for "${trackingId}".`}
            </p>
          </div>
        ) : (
          <>
            {/* Big status banner */}
            {(() => {
              const banner = formatBehindBanner(shipment);
              const headline =
                shipment.status === 'DELIVERED'
                  ? `Delivered to ${shipment.destination.name}`
                  : `In transit to ${shipment.destination.name}`;

              return (
                <section className="rounded-2xl bg-[#3525CD] p-6 text-white shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${banner.pillClasses}`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${banner.dotClasses}`}
                      />
                      {banner.label}
                    </span>
                    <span className="text-xs font-medium text-indigo-100">
                      {shipment.carrier}
                    </span>
                  </div>

                  <h1 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
                    {headline}
                  </h1>
                  <p className="mt-1 text-sm text-indigo-100">
                    {shipment.origin.name} → {shipment.destination.name}
                    {shipment.stalled ? ' · Currently stalled' : ''}
                  </p>

                  <div className="mt-5 flex items-center justify-between rounded-xl bg-white/12 px-4 py-3.5 backdrop-blur-xs">
                    <div>
                      <p className="text-xs font-medium text-indigo-100">
                        {shipment.status === 'DELIVERED'
                          ? 'Delivered time'
                          : 'Estimated arrival'}
                      </p>
                      <p className="mt-0.5 text-xl font-bold tracking-tight">
                        {formatShortDateTime(shipment.eta)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-medium text-indigo-100">
                        Promised
                      </p>
                      <p className="mt-0.5 text-sm font-semibold">
                        {formatShortDateTime(shipment.promisedDate)}
                      </p>
                    </div>
                  </div>
                </section>
              );
            })()}

            {/* Journey progress card */}
            <section className="rounded-2xl border border-[#E4E1EE] bg-white p-5 shadow-2xs">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-[#1B1B24]">
                  Journey progress
                </h2>
                <span className="text-xs font-semibold text-[#3525CD]">
                  Step {completedCount} of {totalSteps}
                </span>
              </div>

              <div className="mt-3.5 flex gap-1.5">
                {timeline.map((step) => (
                  <div
                    key={step.key}
                    className={`h-2 flex-1 rounded-full transition-colors ${
                      step.isCompleted ? 'bg-[#3525CD]' : 'bg-[#E4E1EE]'
                    }`}
                  />
                ))}
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-medium text-[#464555]">
                  {shipment.origin.name}
                </span>
                <span className="truncate font-semibold text-[#3525CD]">
                  {currentLocationName}
                </span>
                <span className="truncate text-right font-medium text-[#464555]">
                  {shipment.destination.name}
                </span>
              </div>
            </section>

            {/* Tracking updates timeline */}
            <section className="rounded-2xl border border-[#E4E1EE] bg-white p-5 shadow-2xs">
              <h2 className="text-base font-semibold text-[#1B1B24]">
                Tracking updates
              </h2>

              <ol className="mt-5 space-y-0">
                {timeline.map((step, idx) => {
                  const isLast = idx === timeline.length - 1;
                  return (
                    <li
                      key={step.key}
                      className="relative flex gap-3.5 pb-5 last:pb-0"
                    >
                      {!isLast && (
                        <span
                          aria-hidden="true"
                          className={`absolute top-7 left-3.5 h-[calc(100%-1.75rem)] w-0.5 ${
                            step.isCompleted ? 'bg-[#3525CD]/30' : 'bg-[#E4E1EE]'
                          }`}
                        />
                      )}

                      <div
                        className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          step.isCurrent
                            ? 'bg-[#3525CD] text-white'
                            : step.isCompleted
                              ? 'border border-emerald-300 bg-[#ECFDF5] text-[#065F46]'
                              : 'border border-[#E4E1EE] bg-[#F5F2FF] text-[#777587]'
                        }`}
                      >
                        {step.isCompleted ? '✓' : idx + 1}
                      </div>

                      <div className="min-w-0 flex-1 pt-0.5">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p
                            className={`text-sm font-semibold ${
                              step.isCurrent
                                ? 'text-[#3525CD]'
                                : step.isCompleted
                                  ? 'text-[#1B1B24]'
                                  : 'text-[#777587]'
                            }`}
                          >
                            {step.name} — {step.locationName}
                          </p>
                          <span className="text-xs font-medium text-[#464555]">
                            {step.actual
                              ? formatShortDateTime(step.actual.actualTime)
                              : `Est. ${formatShortDateTime(step.estimatedTime)}`}
                          </span>
                        </div>
                        {step.actual?.note ? (
                          <p className="mt-0.5 text-xs text-[#777587]">
                            {step.actual.note}
                          </p>
                        ) : (
                          <p className="mt-0.5 text-xs text-[#777587]">
                            {step.isCompleted ? 'Checkpoint completed' : 'Upcoming checkpoint'}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          </>
        )}

        <footer className="py-2 text-center text-xs text-[#777587]">
          Updates are manual or simulated, not live GPS
        </footer>
      </main>
    </div>
  );
}
