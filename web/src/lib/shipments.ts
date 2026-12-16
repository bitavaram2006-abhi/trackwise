import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { Unsubscribe } from 'firebase/firestore';
import { db } from './firebase';
import { explainDelay } from './gemini';
import { computeRisk } from './risk';
import type {
  Milestone,
  Shipment,
  ShipmentDataSource,
} from './types';

export type CreateShipmentInput = Omit<
  Shipment,
  | 'id'
  | 'createdAt'
  | 'status'
  | 'stalled'
  | 'eta'
  | 'slipMinutes'
  | 'riskReason'
  | 'aiExplanation'
  | 'dataSource'
> & {
  aiExplanation?: string;
  dataSource?: ShipmentDataSource;
};

export type AddMilestoneInput = Omit<Milestone, 'id' | 'createdAt'>;

const shipmentsCollection = collection(db, 'shipments');

export function deriveDataSource(
  milestones: Array<Pick<Milestone, 'source'>>,
): ShipmentDataSource {
  if (milestones.length === 0) return 'manual';
  const simulatedCount = milestones.filter((m) => m.source === 'simulated').length;
  if (simulatedCount === 0) return 'manual';
  if (simulatedCount === milestones.length) return 'simulated';
  return 'mixed';
}

export async function createShipment(
  input: CreateShipmentInput,
): Promise<Shipment> {
  const now = new Date();
  const risk = computeRisk(
    {
      plannedMilestones: input.plannedMilestones,
      promisedDate: input.promisedDate,
    },
    [],
    now,
  );

  const docData: Omit<Shipment, 'id'> = {
    trackingId: input.trackingId,
    reference: input.reference,
    origin: input.origin,
    destination: input.destination,
    carrier: input.carrier,
    supplier: input.supplier,
    customerEmail: input.customerEmail,
    promisedDate: input.promisedDate,
    createdAt: now.toISOString(),
    plannedMilestones: input.plannedMilestones,
    status: risk.status,
    stalled: risk.stalled,
    eta: risk.eta,
    slipMinutes: risk.slipMinutes,
    riskReason: risk.riskReason,
    aiExplanation: input.aiExplanation ?? '',
    dataSource: input.dataSource ?? 'manual',
  };

  const docRef = await addDoc(shipmentsCollection, docData);
  return { id: docRef.id, ...docData };
}

export function listShipments(
  onData: (shipments: Shipment[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const q = query(shipmentsCollection, orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Shipment[] = snapshot.docs.map((snap) => ({
        id: snap.id,
        ...(snap.data() as Omit<Shipment, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      onError?.(error);
    },
  );
}

export async function getShipmentById(
  shipmentId: string,
): Promise<Shipment | null> {
  const snap = await getDoc(doc(db, 'shipments', shipmentId));
  if (!snap.exists()) return null;
  return {
    id: snap.id,
    ...(snap.data() as Omit<Shipment, 'id'>),
  };
}

export async function getShipmentByTrackingId(
  trackingId: string,
): Promise<Shipment | null> {
  const q = query(
    shipmentsCollection,
    where('trackingId', '==', trackingId),
    limit(1),
  );
  const snapshot = await getDocs(q);
  if (snapshot.empty) return null;

  const snap = snapshot.docs[0];
  return {
    id: snap.id,
    ...(snap.data() as Omit<Shipment, 'id'>),
  };
}

export async function getShipmentMilestones(
  shipmentId: string,
): Promise<Milestone[]> {
  const milestonesCol = collection(db, 'shipments', shipmentId, 'milestones');
  const q = query(milestonesCol, orderBy('actualTime', 'asc'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((snap) => ({
    id: snap.id,
    ...(snap.data() as Omit<Milestone, 'id'>),
  }));
}

export async function addMilestone(
  shipmentId: string,
  milestoneInput: AddMilestoneInput,
) {
  const shipmentRef = doc(db, 'shipments', shipmentId);
  const shipmentSnap = await getDoc(shipmentRef);
  if (!shipmentSnap.exists()) {
    throw new Error(`Shipment ${shipmentId} not found`);
  }

  const shipment = {
    id: shipmentSnap.id,
    ...(shipmentSnap.data() as Omit<Shipment, 'id'>),
  };

  const milestonesCol = collection(db, 'shipments', shipmentId, 'milestones');
  const existingSnapshot = await getDocs(milestonesCol);
  const existingMilestones: Milestone[] = existingSnapshot.docs.map((snap) => ({
    id: snap.id,
    ...(snap.data() as Omit<Milestone, 'id'>),
  }));

  const createdAt = new Date().toISOString();
  const newMilestoneData: Omit<Milestone, 'id'> = {
    name: milestoneInput.name,
    location: milestoneInput.location,
    plannedTime: milestoneInput.plannedTime,
    actualTime: milestoneInput.actualTime,
    source: milestoneInput.source,
    note: milestoneInput.note ?? '',
    createdAt,
  };

  const milestoneRef = await addDoc(milestonesCol, newMilestoneData);
  const newMilestone: Milestone = { id: milestoneRef.id, ...newMilestoneData };

  const allMilestones = [...existingMilestones, newMilestone];
  const risk = computeRisk(shipment, allMilestones, new Date());
  const dataSource = deriveDataSource(allMilestones);
  const statusChanged = risk.status !== shipment.status;

  let aiExplanation = shipment.aiExplanation;
  if (statusChanged) {
    const aiResult = await explainDelay(
      {
        ...shipment,
        status: risk.status,
        eta: risk.eta,
        slipMinutes: risk.slipMinutes,
        riskReason: risk.riskReason,
        stalled: risk.stalled,
        dataSource,
        aiExplanation: '',
      },
      { forceRefresh: true },
    );
    aiExplanation = aiResult.ok ? aiResult.data : '';
  }

  await updateDoc(shipmentRef, {
    status: risk.status,
    eta: risk.eta,
    slipMinutes: risk.slipMinutes,
    riskReason: risk.riskReason,
    stalled: risk.stalled,
    dataSource,
    ...(statusChanged ? { aiExplanation } : {}),
  });

  return {
    milestone: newMilestone,
    risk,
    dataSource,
    aiExplanation,
  };
}
