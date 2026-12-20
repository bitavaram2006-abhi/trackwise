import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AskTrackWiseCard } from '../components/AskTrackWiseCard';
import {
  SimulatedBadge,
  StalledBadge,
  StatusChip,
} from '../components/StatusBadge';
import { handleSeedDemoClick } from '../lib/seed';
import type { SeedResult } from '../lib/seed';
import { listShipments } from '../lib/shipments';
import type { Shipment, ShipmentStatus } from '../lib/types';
import { formatShortDateTime } from '../utils/formatters';
import { clearAllShipments } from '../lib/clearData';

type StatusFilter = 'ALL' | ShipmentStatus;

const STATUS_PILLS: Array<{
  value: StatusFilter;
  label: string;
  dotClass?: string;
}> = [
  { value: 'ALL', label: 'All' },
  { value: 'ON_TIME', label: 'On time', dotClass: 'bg-[#10B981]' },
  { value: 'AT_RISK', label: 'At risk', dotClass: 'bg-[#F59E0B]' },
  { value: 'DELAYED', label: 'Delayed', dotClass: 'bg-[#EF4444]' },
  { value: 'DELIVERED', label: 'Delivered', dotClass: 'bg-[#3B82F6]' },
];

export function DashboardPage() {
  const navigate = useNavigate();
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [carrierFilter, setCarrierFilter] = useState('ALL');

  const [seeding, setSeeding] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [seedMessage, setSeedMessage] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = listShipments(
      (items) => {
        setShipments(items);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );
    return unsubscribe;
  }, []);

  const counts = useMemo(() => {
    const total = shipments.length;
    const onTime = shipments.filter((s) => s.status === 'ON_TIME').length;
    const atRisk = shipments.filter((s) => s.status === 'AT_RISK').length;
    const delayed = shipments.filter((s) => s.status === 'DELAYED').length;
    const delivered = shipments.filter((s) => s.status === 'DELIVERED').length;
    const stalled = shipments.filter((s) => s.stalled).length;
    const hasSimulated = shipments.some((s) => s.dataSource !== 'manual');

    const pct = (n: number) =>
      total > 0 ? `${((n / total) * 100).toFixed(1)}%` : '0.0%';

    return {
      total,
      onTime,
      atRisk,
      delayed,
      delivered,
      stalled,
      hasSimulated,
      onTimePct: pct(onTime),
      atRiskPct: pct(atRisk),
      delayedPct: pct(delayed),
    };
  }, [shipments]);

  const carriers = useMemo(() => {
    const unique = new Set(shipments.map((s) => s.carrier).filter(Boolean));
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [shipments]);

  const filteredShipments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return shipments.filter((shipment) => {
      if (statusFilter !== 'ALL' && shipment.status !== statusFilter) {
        return false;
      }
      if (carrierFilter !== 'ALL' && shipment.carrier !== carrierFilter) {
        return false;
      }
      if (!q) return true;
      return (
        shipment.trackingId.toLowerCase().includes(q) ||
        shipment.reference.toLowerCase().includes(q) ||
        shipment.origin.name.toLowerCase().includes(q) ||
        shipment.destination.name.toLowerCase().includes(q) ||
        shipment.carrier.toLowerCase().includes(q) ||
        shipment.supplier.toLowerCase().includes(q)
      );
    });
  }, [shipments, search, statusFilter, carrierFilter]);

  const onLoadDemoData = () => {
    void handleSeedDemoClick({
      onStart: () => {
        setSeeding(true);
        setSeedMessage(null);
      },
      onSuccess: (result: SeedResult) => {
        setSeedMessage(
          `Loaded ${result.createdCount} demo shipments (${result.skippedCount} already present).`,
        );
      },
      onError: (err) => {
        setSeedMessage(`Demo seed error: ${err.message}`);
      },
      onFinally: () => {
        setSeeding(false);
      },
    });
  };
  const onClearData = async () => {
  const ok = window.confirm(
    'This will delete ALL shipments and their milestones. This cannot be undone. Continue?',
  );
  if (!ok) return;

  setClearing(true);
  setSeedMessage(null);
  try {
    const removed = await clearAllShipments();
    setSeedMessage(`Cleared ${removed} shipments. You can now create your own data.`);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    setSeedMessage(`Clear data error: ${message}`);
  } finally {
    setClearing(false);
  }
};

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-[#1B1B24]">
              Shipment Dashboard
            </h1>
            {counts.hasSimulated && (
              <SimulatedBadge dataSource="simulated" fullLabel />
            )}
          </div>
          <p className="mt-1 text-sm text-[#464555]">
            Real-time transit visibility, carrier ETAs, and delivery exceptions across
            active lanes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onLoadDemoData}
            disabled={seeding || clearing}
            className="inline-flex items-center justify-center rounded-xl border border-[#C7C4D8] bg-white px-4 py-2.5 text-sm font-semibold text-[#1B1B24] shadow-2xs transition-colors hover:bg-[#F0ECF9] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {seeding ? 'Loading demo...' : 'Load demo data'}
          </button>
          <button
            type="button"
            onClick={onClearData}
            disabled={clearing || seeding}
            className="inline-flex items-center justify-center rounded-xl border border-red-300 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 shadow-2xs transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {clearing ? 'Clearing...' : 'Clear loaded data'}
          </button>
          <Link
            to="/shipments/new"
            className="inline-flex items-center justify-center rounded-xl bg-[#3525CD] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#4F46E5]"
          >
            + New Shipment
          </Link>
        </div>
      </div>

      {seedMessage && (
        <div className="flex items-center justify-between rounded-xl border border-indigo-200 bg-white px-4 py-3 text-sm text-[#1B1B24] shadow-2xs">
          <span>{seedMessage}</span>
          <button
            type="button"
            onClick={() => setSeedMessage(null)}
            className="text-xs font-medium text-[#777587] hover:text-[#1B1B24]"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]">
          Unable to load shipments: {error}
        </div>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E4E1EE] bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-[#464555]">
              Total shipments
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E2DFFF]/70 text-xs font-bold text-[#3525CD]">
              ALL
            </span>
          </div>
          <div className="mt-4 flex items-baseline justify-between">
            <span className="text-3xl font-bold tracking-tight text-[#1B1B24]">
              {counts.total}
            </span>
            <span className="text-xs font-medium text-[#777587]">
              {counts.delivered} delivered · {counts.stalled} stalled
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E4E1EE] bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-[#464555]">On time</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#ECFDF5] text-xs font-bold text-[#065F46]">
              OK
            </span>
          </div>
          <div className="mt-4 flex items-baseline justify-between">
            <span className="text-3xl font-bold tracking-tight text-[#1B1B24]">
              {counts.onTime}
            </span>
            <span className="text-xs font-semibold text-[#065F46]">
              {counts.onTimePct}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E4E1EE] bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-[#464555]">At risk</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFFBEB] text-xs font-bold text-[#92400E]">
              !
            </span>
          </div>
          <div className="mt-4 flex items-baseline justify-between">
            <span className="text-3xl font-bold tracking-tight text-[#1B1B24]">
              {counts.atRisk}
            </span>
            <span className="text-xs font-semibold text-[#92400E]">
              {counts.atRiskPct}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E4E1EE] bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-[#464555]">Delayed</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FEF2F2] text-xs font-bold text-[#991B1B]">
              !!
            </span>
          </div>
          <div className="mt-4 flex items-baseline justify-between">
            <span className="text-3xl font-bold tracking-tight text-[#1B1B24]">
              {counts.delayed}
            </span>
            <span className="text-xs font-semibold text-[#991B1B]">
              {counts.delayedPct}
            </span>
          </div>
        </div>
      </div>

      {/* Ask TrackWise */}
      <AskTrackWiseCard shipments={shipments} />

      {/* Filter + Table Card */}
      <div className="overflow-hidden rounded-2xl border border-[#E4E1EE] bg-white shadow-2xs">
        <div className="space-y-4 border-b border-[#E4E1EE] p-5">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative flex-1 md:max-w-md">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tracking ID, route, or carrier..."
                aria-label="Search shipments"
                className="w-full rounded-xl border border-[#C7C4D8] bg-white px-3.5 py-2 text-sm text-[#1B1B24] placeholder:text-[#777587] focus:border-[#3525CD] focus:ring-2 focus:ring-[#3525CD]/15 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-3">
              <select
                value={carrierFilter}
                onChange={(e) => setCarrierFilter(e.target.value)}
                aria-label="Filter by carrier"
                className="rounded-xl border border-[#C7C4D8] bg-white px-3 py-2 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:outline-none"
              >
                <option value="ALL">All carriers</option>
                {carriers.map((carrier) => (
                  <option key={carrier} value={carrier}>
                    {carrier}
                  </option>
                ))}
              </select>
              <span className="text-xs font-medium whitespace-nowrap text-[#777587]">
                Showing {filteredShipments.length} of {shipments.length}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {STATUS_PILLS.map((pill) => {
              const active = statusFilter === pill.value;
              return (
                <button
                  key={pill.value}
                  type="button"
                  onClick={() => setStatusFilter(pill.value)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#3525CD] text-white'
                      : 'border border-[#E4E1EE] bg-white text-[#464555] hover:bg-[#F5F2FF]'
                  }`}
                >
                  {pill.dotClass && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        active ? 'bg-white' : pill.dotClass
                      }`}
                    />
                  )}
                  {pill.label}
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-[#777587]">
            Loading shipments from Firestore...
          </div>
        ) : filteredShipments.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-[#1B1B24]">
              {shipments.length === 0
                ? 'No shipments registered yet.'
                : 'No shipments match your current filters.'}
            </p>
            <p className="mt-1 text-xs text-[#777587]">
              {shipments.length === 0
                ? 'Click "Load demo data" to populate sample shipments or create a new one.'
                : 'Try clearing the search query or selecting All statuses.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E4E1EE] text-left text-sm">
              <thead className="bg-[#FCF8FF] text-xs font-semibold tracking-wide text-[#777587] uppercase">
                <tr>
                  <th className="px-5 py-3.5">Tracking ID</th>
                  <th className="px-5 py-3.5">Route</th>
                  <th className="px-5 py-3.5">Carrier</th>
                  <th className="px-5 py-3.5">ETA</th>
                  <th className="px-5 py-3.5">Promised date</th>
                  <th className="px-5 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E1EE] bg-white">
                {filteredShipments.map((shipment) => {
                  const target = shipment.id ?? shipment.trackingId;
                  return (
                    <tr
                      key={target}
                      onClick={() => navigate(`/shipments/${target}`)}
                      className="cursor-pointer transition-colors hover:bg-[#F5F2FF]/60"
                    >
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[#1B1B24]">
                            {shipment.trackingId}
                          </span>
                          <SimulatedBadge dataSource={shipment.dataSource} />
                          {shipment.stalled && <StalledBadge />}
                        </div>
                        {shipment.reference && (
                          <div className="mt-0.5 text-xs text-[#777587]">
                            {shipment.reference}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-4 text-[#1B1B24]">
                        {shipment.origin.name} → {shipment.destination.name}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-[#464555]">
                        {shipment.carrier}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap font-medium text-[#1B1B24]">
                        {formatShortDateTime(shipment.eta)}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-[#464555]">
                        {formatShortDateTime(shipment.promisedDate)}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <StatusChip status={shipment.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
