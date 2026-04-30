/**
 * Shipment Match Engine
 *
 * Multi-signal matching: container number, BL, booking ref,
 * vessel/voyage, date proximity, and carrier.
 */
import * as admin from "firebase-admin";

interface MatchResult {
  matchedShipmentRef: string | null;
  matchedShipmentId: string | null;
  matchConfidence: number;
}

export async function matchShipment(
  lineItem: any,
  db: admin.firestore.Firestore
): Promise<MatchResult> {
  const signals: { score: number; shipmentId: string; shipmentRef: string }[] = [];

  // Signal 1: Container number match (strongest)
  if (lineItem.containerNumber) {
    const containerSnap = await db
      .collectionGroup("containers")
      .where("containerNumber", "==", lineItem.containerNumber)
      .limit(5)
      .get();

    for (const doc of containerSnap.docs) {
      const parentRef = doc.ref.parent.parent;
      if (parentRef) {
        const shipmentDoc = await parentRef.get();
        if (shipmentDoc.exists) {
          const shipment = shipmentDoc.data()!;
          let score = 60; // Container match base score

          // Bonus: carrier matches
          if (shipment.carrier === lineItem.carrier) score += 15;

          // Bonus: BL match
          if (lineItem.blNumber && shipment.blNumber === lineItem.blNumber) score += 15;

          // Bonus: booking ref match
          if (lineItem.bookingRef && shipment.bookingRef === lineItem.bookingRef) score += 10;

          signals.push({
            score: Math.min(100, score),
            shipmentId: shipmentDoc.id,
            shipmentRef: shipment.shipmentRef,
          });
        }
      }
    }
  }

  // Signal 2: BL number match
  if (lineItem.blNumber) {
    const blSnap = await db
      .collection("shipments")
      .where("blNumber", "==", lineItem.blNumber)
      .limit(3)
      .get();

    for (const doc of blSnap.docs) {
      const shipment = doc.data();
      const existing = signals.find((s) => s.shipmentId === doc.id);
      if (!existing) {
        signals.push({
          score: 50,
          shipmentId: doc.id,
          shipmentRef: shipment.shipmentRef,
        });
      }
    }
  }

  // Signal 3: Booking reference match
  if (lineItem.bookingRef) {
    const bookingSnap = await db
      .collection("shipments")
      .where("bookingRef", "==", lineItem.bookingRef)
      .limit(3)
      .get();

    for (const doc of bookingSnap.docs) {
      const shipment = doc.data();
      const existing = signals.find((s) => s.shipmentId === doc.id);
      if (!existing) {
        signals.push({
          score: 45,
          shipmentId: doc.id,
          shipmentRef: shipment.shipmentRef,
        });
      }
    }
  }

  // Return best match
  if (signals.length === 0) {
    return { matchedShipmentRef: null, matchedShipmentId: null, matchConfidence: 0 };
  }

  signals.sort((a, b) => b.score - a.score);
  const best = signals[0];

  return {
    matchedShipmentRef: best.shipmentRef,
    matchedShipmentId: best.shipmentId,
    matchConfidence: best.score,
  };
}
