import { addDoc, collection } from 'firebase/firestore';
import rawSeedShipments from '../../../seed/shipment.json';
import { db } from './firebase';
import { computeRisk } from './risk';
import { getShipmentByTrackingId } from './shipments';
import type { Location, Milestone, PlannedMilestone, Shipment } from './types';

interface SeedActualMilestone {
  name: string;
  actualTime: string;
  source?: string;
  note?: string;
}

interface SeedShipmentRecord {
  trackingId: string;
  reference: string;
  origin: Location;
  destination: Location;
  carrier: string;
  supplier: string;
  customerEmail: string;
  promisedDate: string;
  plannedMilestones: PlannedMilestone[];
  actualMilestones: SeedActualMilestone[];
}

export interface SeedResult {
  createdCount: number;
  skippedCount: number;
  total: number;
}

const seedShipments = rawSeedShipments as SeedShipmentRecord[];

function resolveSeedMilestones(
  record: SeedShipmentRecord,
  createdAt: string,
): Array<Omit<Milestone, 'id'>> {
  return record.actualMilestones.map((actual) => {
    const matchedPlanned = record.plannedMilestones.find(
      (p) => p.name.trim().toLowerCase() === actual.name.trim().toLowerCase(),
    );

    return {
      name: actual.name,
      location: matchedPlanned?.location ?? record.origin,
      plannedTime: matchedPlanned?.plannedTime ?? actual.actualTime,
      actualTime: actual.actualTime,
      source: 'simulated',
      note: actual.note ?? '',
      createdAt,
    };
  });
}

/**
 * Loads seed/shipment.json into Firestore for demo use, marking every
 * milestone with source "simulated". Skips trackingIds that already exist.
 */
export async function loadSeedShipments(): Promise<SeedResult> {
  const shipmentsCol = collection(db, 'shipments');
  let createdCount = 0;
  let skippedCount = 0;

  for (const record of seedShipments) {
    const existing = await getShipmentByTrackingId(record.trackingId);
    if (existing) {
      skippedCount += 1;
      continue;
    }

    const now = new Date();
    const createdAt = now.toISOString();
    const milestones = resolveSeedMilestones(record, createdAt);
    const risk = computeRisk(
      {
        plannedMilestones: record.plannedMilestones,
        promisedDate: record.promisedDate,
      },
      milestones,
      now,
    );

    const shipmentDoc: Omit<Shipment, 'id'> = {
      trackingId: record.trackingId,
      reference: record.reference,
      origin: record.origin,
      destination: record.destination,
      carrier: record.carrier,
      supplier: record.supplier,
      customerEmail: record.customerEmail,
      promisedDate: record.promisedDate,
      createdAt,
      plannedMilestones: record.plannedMilestones,
      status: risk.status,
      stalled: risk.stalled,
      eta: risk.eta,
      slipMinutes: risk.slipMinutes,
      riskReason: risk.riskReason,
      aiExplanation: '',
      dataSource: 'simulated',
    };

    const shipmentRef = await addDoc(shipmentsCol, shipmentDoc);
    const milestonesCol = collection(db, 'shipments', shipmentRef.id, 'milestones');

    for (const milestone of milestones) {
      await addDoc(milestonesCol, milestone);
    }

    createdCount += 1;
  }

  return {
    createdCount,
    skippedCount,
    total: seedShipments.length,
  };
}

export interface SeedButtonCallbacks {
  onStart?: () => void;
  onSuccess?: (result: SeedResult) => void;
  onError?: (error: Error) => void;
  onFinally?: () => void;
}

/**
 * Ready-to-wire button click handler for loading demo seed data.
 */
export async function handleSeedDemoClick(
  callbacks?: SeedButtonCallbacks,
): Promise<SeedResult | null> {
  callbacks?.onStart?.();
  try {
    const result = await loadSeedShipments();
    callbacks?.onSuccess?.(result);
    return result;
  } catch (err) {
    const error =
      err instanceof Error ? err : new Error('Failed to load seed shipments.');
    callbacks?.onError?.(error);
    return null;
  } finally {
    callbacks?.onFinally?.();
  }
}
