import { HealthStatus } from './health/HealthStatus';

export function App() {
  return (
    <main>
      <h1>MetroLens</h1>
      <p>An AI analyst for US metro housing data. This page is an early shell.</p>
      <h2>API status</h2>
      <HealthStatus />
    </main>
  );
}
