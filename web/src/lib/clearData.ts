import { collection, getDocs, writeBatch } from 'firebase/firestore';
import { db } from './firebase';

// Deletes every shipment and its milestones. Returns how many shipments were removed.
export async function clearAllShipments(): Promise<number> {
  const shipmentsSnap = await getDocs(collection(db, 'shipments'));
  let removed = 0;

  for (const shipmentDoc of shipmentsSnap.docs) {
    // Milestones live in a sub-collection, so delete them first.
    const milestonesSnap = await getDocs(
      collection(db, 'shipments', shipmentDoc.id, 'milestones'),
    );

    let batch = writeBatch(db);
    let ops = 0;

    for (const milestone of milestonesSnap.docs) {
      batch.delete(milestone.ref);
      ops += 1;
      if (ops === 400) {
        await batch.commit();
        batch = writeBatch(db);
        ops = 0;
      }
    }

    batch.delete(shipmentDoc.ref);
    await batch.commit();
    removed += 1;
  }

  return removed;
}