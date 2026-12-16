import '@testing-library/jest-dom/vitest';

// Mock ResizeObserver for Recharts ResponsiveContainer in jsdom tests.
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

globalThis.ResizeObserver = ResizeObserverMock;
