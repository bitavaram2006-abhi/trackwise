import type {
  Milestone,
  PlannedMilestone,
  RiskAssessment,
  Shipment,
  ShipmentStatus,
} from './types';

const MS_PER_MINUTE = 60_000;

export type RiskShipmentInput = Pick<Shipment, 'plannedMilestones' | 'promisedDate'>;

export type RiskMilestoneInput = Pick<Milestone, 'name' | 'actualTime'> &
  Partial<Pick<Milestone, 'plannedTime'>>;

function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

function formatSignedMinutes(minutes: number): string {
  return minutes > 0 ? `+${minutes} min` : `${minutes} min`;
}

function formatHours(ms: number): string {
  return `${(ms / (60 * MS_PER_MINUTE)).toFixed(1)} h`;
}

function findPlannedIndex(
  planned: PlannedMilestone[],
  milestoneName: string,
): number {
  const target = normalizeName(milestoneName);
  return planned.findIndex((p) => normalizeName(p.name) === target);
}

/**
 * Pure risk engine matching docs/CONTEXT.md specification.
 */
export function computeRisk(
  shipment: RiskShipmentInput,
  actualMilestones: RiskMilestoneInput[],
  now: Date = new Date(),
): RiskAssessment {
  const planned = shipment.plannedMilestones;
  const promisedMs = Date.parse(shipment.promisedDate);

  if (planned.length === 0) {
    return {
      status: 'ON_TIME',
      stalled: false,
      eta: shipment.promisedDate,
      slipMinutes: 0,
      riskReason:
        'No planned milestones defined; ETA matches promised date with 0 min slip.',
    };
  }

  const finalPlanned = planned[planned.length - 1];
  const finalPlannedMs = Date.parse(finalPlanned.plannedTime);
  const finalNormalized = normalizeName(finalPlanned.name);

  const sortedActual = [...actualMilestones].sort((a, b) => {
    const timeDiff = Date.parse(a.actualTime) - Date.parse(b.actualTime);
    if (timeDiff !== 0) return timeDiff;
    return findPlannedIndex(planned, a.name) - findPlannedIndex(planned, b.name);
  });

  const isDelivered = sortedActual.some(
    (m) => normalizeName(m.name) === finalNormalized,
  );

  let slipMinutes = 0;
  let matchedIndex = -1;
  let latestActualMs: number | null = null;

  if (sortedActual.length > 0) {
    const latest = sortedActual[sortedActual.length - 1];
    latestActualMs = Date.parse(latest.actualTime);
    matchedIndex = findPlannedIndex(planned, latest.name);

    const parsedPlanned = latest.plannedTime ? Date.parse(latest.plannedTime) : NaN;
    const latestPlannedMs = !Number.isNaN(parsedPlanned)
      ? parsedPlanned
      : matchedIndex >= 0
        ? Date.parse(planned[matchedIndex].plannedTime)
        : latestActualMs;

    slipMinutes = Math.round((latestActualMs - latestPlannedMs) / MS_PER_MINUTE);
  }

  const etaMs = finalPlannedMs + slipMinutes * MS_PER_MINUTE;
  const eta = new Date(etaMs).toISOString();

  let stalled = false;
  let elapsedSinceLastMs = 0;
  let stallLimitMs = 0;

  if (
    !isDelivered &&
    latestActualMs !== null &&
    matchedIndex >= 0 &&
    matchedIndex < planned.length - 1
  ) {
    const currentPlannedMs = Date.parse(planned[matchedIndex].plannedTime);
    const nextPlannedMs = Date.parse(planned[matchedIndex + 1].plannedTime);
    const plannedGapMs = nextPlannedMs - currentPlannedMs;
    elapsedSinceLastMs = now.getTime() - latestActualMs;
    stallLimitMs = 1.5 * plannedGapMs;
    stalled = plannedGapMs > 0 && elapsedSinceLastMs > stallLimitMs;
  }

  let remainingPlannedMs = 0;
  if (!isDelivered) {
    const referencePlannedMs =
      matchedIndex >= 0
        ? Date.parse(planned[matchedIndex].plannedTime)
        : Date.parse(planned[0].plannedTime);
    remainingPlannedMs = Math.max(0, finalPlannedMs - referencePlannedMs);
  }

  const bufferMs = promisedMs - etaMs;
  const bufferMinutes = Math.round(bufferMs / MS_PER_MINUTE);
  const remainingMinutes = Math.round(remainingPlannedMs / MS_PER_MINUTE);
  const bufferPct =
    remainingPlannedMs > 0 ? Math.round((bufferMs / remainingPlannedMs) * 100) : 100;

  let status: ShipmentStatus;
  if (isDelivered) {
    status = 'DELIVERED';
  } else if (etaMs > promisedMs) {
    status = 'DELAYED';
  } else if (bufferMs < 0.15 * remainingPlannedMs || slipMinutes >= 120) {
    status = 'AT_RISK';
  } else {
    status = 'ON_TIME';
  }

  const stalledSuffix = stalled
    ? `, and stalled with ${formatHours(elapsedSinceLastMs)} elapsed since last milestone (threshold ${formatHours(stallLimitMs)})`
    : '';

  let riskReason: string;
  if (status === 'DELIVERED') {
    if (slipMinutes > 0) {
      riskReason = `Delivered ${slipMinutes} min behind planned schedule (${formatSignedMinutes(slipMinutes)} slip).`;
    } else if (slipMinutes < 0) {
      riskReason = `Delivered ${Math.abs(slipMinutes)} min ahead of planned schedule (${formatSignedMinutes(slipMinutes)} slip).`;
    } else {
      riskReason = 'Delivered on schedule with 0 min slip.';
    }
  } else if (status === 'DELAYED') {
    const overdueMinutes = Math.round((etaMs - promisedMs) / MS_PER_MINUTE);
    riskReason = `Delayed by ${overdueMinutes} min past promised date with ${formatSignedMinutes(slipMinutes)} milestone slip${stalledSuffix}.`;
  } else if (status === 'AT_RISK') {
    riskReason = `At risk with ${formatSignedMinutes(slipMinutes)} slip and ${bufferMinutes} min buffer (${bufferPct}% of ${remainingMinutes} min remaining planned duration)${stalledSuffix}.`;
  } else {
    riskReason = `On time with ${formatSignedMinutes(slipMinutes)} slip and ${bufferMinutes} min buffer (${bufferPct}% of ${remainingMinutes} min remaining planned duration)${stalledSuffix}.`;
  }

  return {
    status,
    stalled,
    eta,
    slipMinutes,
    riskReason,
  };
}
