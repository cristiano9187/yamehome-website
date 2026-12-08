import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "../firebase";
import { Reservation } from "../types";

/** Poll au lieu de onSnapshot : 1 batch de lectures / intervalle / visiteur, pas de coût à chaque sync admin. */
const POLL_MS = 3 * 60 * 1000;

function mapDocsToReservations(
  docs: { id: string; data: () => Record<string, unknown> }[]
): Reservation[] {
  return docs
    .map((doc): Reservation | null => {
      const data = doc.data();
      if (!data.id || !data.start || !data.end) return null;

      const startDate: string = String(data.start);
      let endDate: string = String(data.end);

      // Blocages manuels start == end → fin exclusive (+1 jour) pour le site.
      if (startDate === endDate) {
        const [y, m, d] = endDate.split("-").map(Number);
        const next = new Date(y, m - 1, d + 1);
        const pad = (n: number) => String(n).padStart(2, "0");
        endDate = `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}`;
      }

      return {
        id: doc.id,
        propertyId: String(data.id),
        startDate,
        endDate,
        status: "confirmed",
        guestName: data.client != null ? String(data.client) : undefined,
      };
    })
    .filter((r): r is Reservation => r !== null);
}

async function fetchPublicCalendarOnce(): Promise<Reservation[]> {
  const q = query(
    collection(db, "public_calendar"),
    where("type", "in", ["reservation", "blocked"])
  );
  const snapshot = await getDocs(q);
  return mapDocsToReservations(
    snapshot.docs.map((d) => ({ id: d.id, data: () => d.data() as Record<string, unknown> }))
  );
}

/**
 * Charge le calendrier public une fois, puis rafraîchit toutes les 3 minutes.
 * API inchangée : retourne une fonction de cleanup (clearInterval).
 */
export const subscribeToReservations = (
  callback: (reservations: Reservation[]) => void,
  onError?: (error: Error) => void
): (() => void) => {
  let cancelled = false;

  const tick = async () => {
    try {
      const reservations = await fetchPublicCalendarOnce();
      if (!cancelled) callback(reservations);
    } catch (error) {
      console.error("Erreur Firestore calendrier (poll):", error);
      if (!cancelled && onError) onError(error as Error);
    }
  };

  void tick();
  const timer = window.setInterval(() => void tick(), POLL_MS);

  return () => {
    cancelled = true;
    window.clearInterval(timer);
  };
};

export const PUBLIC_CALENDAR_POLL_MS = POLL_MS;
