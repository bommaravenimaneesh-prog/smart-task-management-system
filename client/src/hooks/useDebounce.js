import { useEffect, useState } from 'react';

/**
 * Delays updating the returned value until `delayMs` has elapsed without changes.
 * Reduces unnecessary API requests while typing in search inputs.
 */
export function useDebounce(value, delayMs = 250) {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, delayMs);

    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debouncedValue;
}
