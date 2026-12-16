import { useEffect, useMemo, useState } from 'react';
import type { BusArrival } from '../api/get-bus-arrivals';
import { ageBusArrivals } from './bus-arrival';

/** Age cached map readings without changing their Query timestamps. */
export function useCurrentBusArrivals(arrivals: BusArrival[], observedAt: number, visible = true) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!visible || !observedAt) return;
    const timer = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(timer);
  }, [observedAt, visible]);

  return useMemo(() => ageBusArrivals(arrivals, observedAt, now), [arrivals, observedAt, now]);
}
