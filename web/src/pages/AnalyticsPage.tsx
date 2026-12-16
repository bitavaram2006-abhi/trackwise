import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SimulatedBadge } from '../components/StatusBadge';
import { getShipmentMilestones, listShipments } from '../lib/shipments';
import type { Milestone, Shipment, ShipmentStatus } from '../lib/types';

const STATUS_META: Array<{
  status: ShipmentStatus;
  label: string;
  color: string;
  dotClass: string;
}> = [
  { status: 'ON_TIME', label: 'On time', color: '#10B981', dotClass: 'bg-[#10B981]' },
  { status: 'AT_RISK', label: 'At risk', color: '#F59E0B', dotClass: 'bg-[#F59E0B]' },
  { status: 'DELAYED', label: 'Delayed', color: '#EF4444', dotClass: 'bg-[#EF4444]' },
  { status: 'DELIVERED', label: 'Delivered', color: '#3B82F6', dotClass: 'bg-[#3B82F6]' },
];

export function AnalyticsPage() {
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [milestonesByShipment, setMilestonesByShipment] = useState<
    Record<string, Milestone[]>
  >({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const unsubscribe = listShipments(
      (items) => {
        if (!active) return;
        setShipments(items);
        setLoading(false);
        setError(null);

        const withIds = items.filter((s): s is Shipment & { id: string } =>
          Boolean(s.id),
        );
        void Promise.all(
          withIds.map(async (s) => {
            try {
              const rows = await getShipmentMilestones(s.id);
              return [s.id, rows] as const;
            } catch {
              return [s.id, []] as const;
            }
          }),
        ).then((entries) => {
          if (!active) return;
          setMilestonesByShipment(Object.fromEntries(entries));
        });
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
  }, []);

  const hasSimulatedData = shipments.some((s) => s.dataSource !== 'manual');

  const carrierDelays = useMemo(() => {
    const map = new Map<
      string,
      { carrier: string; delayedCount: number; totalSlip: number; count: number }
    >();

    for (const s of shipments) {
      const key = s.carrier || 'Unknown';
      const entry = map.get(key) ?? {
        carrier: key,
        delayedCount: 0,
        totalSlip: 0,
        count: 0,
      };
      entry.count += 1;
      if (s.status === 'DELAYED' || s.status === 'AT_RISK') {
        entry.delayedCount += 1;
      }
      entry.totalSlip += Math.max(0, s.slipMinutes);
      map.set(key, entry);
    }

    return Array.from(map.values())
      .map((item) => ({
        carrier: item.carrier,
        delayedCount: item.delayedCount,
        avgDelayMin:
          item.count > 0 ? Math.round(item.totalSlip / item.count) : 0,
      }))
      .sort(
        (a, b) =>
          b.delayedCount - a.delayedCount || b.avgDelayMin - a.avgDelayMin,
      );
  }, [shipments]);

  const stageDelays = useMemo(() => {
    const map = new Map<
      string,
      { stage: string; totalDelay: number; count: number; lateCount: number }
    >();

    for (const s of shipments) {
      if (!s.id) continue;
      const rows = milestonesByShipment[s.id] ?? [];
      for (const m of rows) {
        const actualMs = Date.parse(m.actualTime);
        const plannedMs = Date.parse(m.plannedTime);
        if (Number.isNaN(actualMs) || Number.isNaN(plannedMs)) continue;

        const delayMin = Math.round((actualMs - plannedMs) / 60_000);
        const key = m.name.trim();
        const entry = map.get(key) ?? {
          stage: key,
          totalDelay: 0,
          count: 0,
          lateCount: 0,
        };
        entry.count += 1;
        entry.totalDelay += Math.max(0, delayMin);
        if (delayMin > 0) entry.lateCount += 1;
        map.set(key, entry);
      }
    }

    return Array.from(map.values())
      .map((item) => ({
        stage: item.stage,
        avgDelayMin:
          item.count > 0 ? Math.round(item.totalDelay / item.count) : 0,
        lateCount: item.lateCount,
        totalDelay: item.totalDelay,
      }))
      .sort((a, b) => b.avgDelayMin - a.avgDelayMin);
  }, [shipments, milestonesByShipment]);

  const mostDelayProneStage = useMemo(() => {
    if (stageDelays.length === 0) return null;
    const totalDelayAll = stageDelays.reduce((sum, s) => sum + s.totalDelay, 0);
    const top = stageDelays[0];
    const sharePct =
      totalDelayAll > 0
        ? Math.round((top.totalDelay / totalDelayAll) * 100)
        : 0;
    return {
      stage: top.stage,
      avgDelayMin: top.avgDelayMin,
      sharePct,
      lateCount: top.lateCount,
    };
  }, [stageDelays]);

  const statusDistribution = useMemo(() => {
    const total = shipments.length;
    return STATUS_META.map((meta) => {
      const count = shipments.filter((s) => s.status === meta.status).length;
      const pct = total > 0 ? Math.round((count / total) * 100) : 0;
      return {
        ...meta,
        count,
        pct,
      };
    });
  }, [shipments]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-[#1B1B24]">
              Fleet Analytics
            </h1>
            {hasSimulatedData && (
              <SimulatedBadge dataSource="simulated" fullLabel />
            )}
          </div>
          <p className="mt-1 text-sm text-[#464555]">
            Carrier delay trends, milestone bottlenecks, and status distribution
            from live Firestore shipments.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]">
          Unable to load analytics: {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-[#E4E1EE] bg-white p-8 text-center text-sm text-[#777587]">
          Loading analytics from Firestore...
        </div>
      ) : shipments.length === 0 ? (
        <div className="rounded-2xl border border-[#E4E1EE] bg-white p-8 text-center text-sm text-[#464555]">
          No shipments in Firestore yet. Load demo data or register a shipment on
          the Dashboard to view analytics.
        </div>
      ) : (
        <>
          {/* Most delay-prone stage callout */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-indigo-200 bg-[#ECE9FE]/70 p-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#3525CD] text-sm font-bold text-white">
                !
              </span>
              <div>
                <h2 className="text-base font-bold text-[#1B1B24]">
                  Most delay-prone stage:{' '}
                  {mostDelayProneStage
                    ? mostDelayProneStage.stage
                    : 'No milestone delays recorded yet'}
                </h2>
                <p className="mt-0.5 text-xs text-[#464555]">
                  {mostDelayProneStage
                    ? `Across all recorded checkpoints, "${mostDelayProneStage.stage}" accounts for the highest average positive delay (${mostDelayProneStage.lateCount} late scans).`
                    : 'Record or simulate milestones to analyze stage-level bottlenecks.'}
                </p>
              </div>
            </div>

            {mostDelayProneStage && (
              <div className="flex items-center gap-6 sm:shrink-0">
                <div>
                  <p className="text-xs font-medium text-[#464555]">Avg. delay</p>
                  <p className="text-xl font-bold text-[#3525CD]">
                    +{mostDelayProneStage.avgDelayMin} min
                  </p>
                </div>
                <div className="border-l border-indigo-200 pl-6">
                  <p className="text-xs font-medium text-[#464555]">
                    Share of delays
                  </p>
                  <p className="text-xl font-bold text-[#3525CD]">
                    {mostDelayProneStage.sharePct}%
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Two bar charts */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#E4E1EE] bg-white p-6 shadow-2xs">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-[#1B1B24]">
                    Delays by carrier
                  </h2>
                  <p className="text-xs text-[#777587]">
                    Average positive slip minutes per carrier
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#3525CD]">
                  Minutes
                </span>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={carrierDelays}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 16, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4E1EE" />
                    <XAxis type="number" tick={{ fontSize: 12 }} unit="m" />
                    <YAxis
                      type="category"
                      dataKey="carrier"
                      width={100}
                      tick={{ fontSize: 12 }}
                    />
                    <Tooltip
                      formatter={(value) => [`${String(value)} min`, 'Avg delay']}
                    />
                    <Bar
                      dataKey="avgDelayMin"
                      fill="#3525CD"
                      radius={[0, 6, 6, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E4E1EE] bg-white p-6 shadow-2xs">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-[#1B1B24]">
                    Delay by milestone stage
                  </h2>
                  <p className="text-xs text-[#777587]">
                    Average delay minutes recorded at each checkpoint
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#3525CD]">
                  Minutes
                </span>
              </div>

              {stageDelays.length === 0 ? (
                <div className="flex h-64 items-center justify-center text-xs text-[#777587]">
                  No completed milestone timestamps available yet.
                </div>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={stageDelays}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 16, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E4E1EE" />
                      <XAxis type="number" tick={{ fontSize: 12 }} unit="m" />
                      <YAxis
                        type="category"
                        dataKey="stage"
                        width={125}
                        tick={{ fontSize: 12 }}
                      />
                      <Tooltip
                        formatter={(value) => [`${String(value)} min`, 'Avg delay']}
                      />
                      <Bar
                        dataKey="avgDelayMin"
                        fill="#4F46E5"
                        radius={[0, 6, 6, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* Status distribution donut + breakdown cards */}
          <div className="rounded-2xl border border-[#E4E1EE] bg-white p-6 shadow-2xs">
            <div className="mb-5">
              <h2 className="text-base font-semibold text-[#1B1B24]">
                Status distribution
              </h2>
              <p className="text-xs text-[#777587]">
                Breakdown of all {shipments.length} tracked shipments by current
                delivery status
              </p>
            </div>

            <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-3">
              <div className="relative h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusDistribution}
                      dataKey="count"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={84}
                      paddingAngle={2}
                    >
                      {statusDistribution.map((entry) => (
                        <Cell key={entry.status} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value, name) => [
                        `${String(value)} shipments`,
                        String(name),
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-bold text-[#1B1B24]">
                    {shipments.length}
                  </span>
                  <span className="text-xs text-[#777587]">Shipments</span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:col-span-2">
                {statusDistribution.map((item) => (
                  <div
                    key={item.status}
                    className="flex items-center justify-between rounded-xl border border-[#E4E1EE] bg-[#FCF8FF] px-4 py-3.5"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className={`h-2.5 w-2.5 rounded-full ${item.dotClass}`} />
                      <div>
                        <p className="text-sm font-semibold text-[#1B1B24]">
                          {item.label}
                        </p>
                        <p className="text-xs text-[#777587]">
                          {item.count} shipments
                        </p>
                      </div>
                    </div>
                    <span className="text-base font-bold text-[#1B1B24]">
                      {item.pct}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
