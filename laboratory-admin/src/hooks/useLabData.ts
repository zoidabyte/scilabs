import { useRealtimeList } from '../lib/useRealtimeList';
import type { EquipmentItem, HistoryRecord, Reservation } from '../types';

/** Everything the admin screens need, kept live from the Realtime Database. */
export function useLabData() {
  // Stock counts are adjusted by +/- amounts (transactions), so two admins never overwrite each other.
  const equipment = useRealtimeList<EquipmentItem>('equipment', { counters: ['available'] });
  const reservations = useRealtimeList<Reservation>('reservations');
  const history = useRealtimeList<HistoryRecord>('history');

  return {
    equipment: equipment.items,
    setEquipment: equipment.setItems,
    reservations: reservations.items,
    setReservations: reservations.setItems,
    history: history.items,
    loading: equipment.loading || reservations.loading || history.loading,
    error: equipment.error ?? reservations.error ?? history.error,
    writeError: equipment.writeError ?? reservations.writeError ?? history.writeError,
    clearWriteError: () => {
      equipment.clearWriteError();
      reservations.clearWriteError();
      history.clearWriteError();
    },
  };
}