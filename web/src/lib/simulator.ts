import {
  addMilestone,
  getShipmentById,
  getShipmentMilestones,
} from './shipments';
import type {
  Milestone,
  RiskAssessment,
  Shipment,
  ShipmentDataSource,
} from './types';

const MS_PER_MINUTE = 60_000;
const MIN_DELAY_MINUTES = -10;
const MAX_DELAY_MINUTES = 180;

export interface SimulateStepResult {
  added: boolean;
  done: boolean;
  delayMinutes?: number;
  milestone: Milestone | null;
  risk?: RiskAssessment;
  dataSource?: ShipmentDataSource;
  message: string;
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

function randomDelayMinutes(): number {
  const span = MAX_DELAY_MINUTES - MIN_DELAY_MINUTES + 1; // 191 integers: -10..180
  return Math.floor(Math.random() * span) + MIN_DELAY_MINUTES;
}

function buildSimulatedNote(locationName: string, delayMinutes: number): string {
  if (delayMinutes > 0) {
    return `Simulated checkpoint at ${locationName} (${delayMinutes} min behind plan)`;
  }
  if (delayMinutes < 0) {
    return `Simulated checkpoint at ${locationName} (${Math.abs(delayMinutes)} min ahead of plan)`;
  }
  return `Simulated checkpoint at ${locationName} (on schedule)`;
}

/**
 * Simulates the next uncompleted planned milestone for a shipment with a random
 * delay between -10 and +180 minutes and source "simulated".
 */
export async function simulateNextMilestone(
  shipment: Shipment,
): Promise<SimulateStepResult> {
  if (!shipment.id) {
    return {
      added: false,
      done: true,
      milestone: null,
      message: 'Cannot simulate milestone without a Firestore shipment ID.',
    };
  }

  if (shipment.status === 'DELIVERED') {
    return {
      added: false,
      done: true,
      milestone: null,
      message: 'Shipment is already delivered.',
    };
  }

  const existing = await getShipmentMilestones(shipment.id);
  const completedNames = new Set(existing.map((m) => normalizeName(m.name)));
  const nextPlanned = shipment.plannedMilestones.find(
    (p) => !completedNames.has(normalizeName(p.name)),
  );

  if (!nextPlanned) {
    return {
      added: false,
      done: true,
      milestone: null,
      message: 'All planned milestones are already completed.',
    };
  }

  const delayMinutes = randomDelayMinutes();
  const plannedMs = Date.parse(nextPlanned.plannedTime);
  const baseMs = Number.isNaN(plannedMs) ? Date.now() : plannedMs;
  const actualTime = new Date(baseMs + delayMinutes * MS_PER_MINUTE).toISOString();

  const { milestone, risk, dataSource } = await addMilestone(shipment.id, {
    name: nextPlanned.name,
    location: nextPlanned.location,
    plannedTime: nextPlanned.plannedTime,
    actualTime,
    source: 'simulated',
    note: buildSimulatedNote(nextPlanned.location.name, delayMinutes),
  });

  const done = risk.status === 'DELIVERED';
  return {
    added: true,
    done,
    delayMinutes,
    milestone,
    risk,
    dataSource,
    message: done
      ? `Simulated final milestone "${milestone.name}" (DELIVERED).`
      : `Simulated milestone "${milestone.name}" (${delayMinutes >= 0 ? '+' : ''}${delayMinutes} min).`,
  };
}

/**
 * Periodically simulates remaining milestones for a shipment until delivered,
 * all planned milestones are completed, or the returned stop function is called.
 */
export function runAutoSimulation(
  shipmentId: string,
  intervalMs: number = 3000,
  onStop?: (reason: string) => void,
): () => void {
  let stopped = false;
  let inFlight = false;
  let timerId: ReturnType<typeof setInterval> | null = null;

  const stop = (reason = 'Simulation stopped.') => {
    if (stopped) return;
    stopped = true;
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
    onStop?.(reason);
  };

  const tick = async () => {
    if (stopped || inFlight) return;
    inFlight = true;
    try {
      const shipment = await getShipmentById(shipmentId);
      if (!shipment) {
        stop(`Shipment ${shipmentId} not found.`);
        return;
      }
      if (shipment.status === 'DELIVERED') {
        stop('Shipment is already delivered.');
        return;
      }

      const result = await simulateNextMilestone(shipment);
      if (result.done) {
        stop(result.message);
      }
    } catch (err) {
      stop(
        err instanceof Error
          ? `Simulation stopped due to error: ${err.message}`
          : 'Simulation stopped due to an error.',
      );
    } finally {
      inFlight = false;
    }
  };

  timerId = setInterval(() => {
    void tick();
  }, intervalMs);

  return () => stop('Simulation stopped.');
}
