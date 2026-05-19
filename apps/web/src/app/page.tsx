import { tokens } from '@discord-manager/ui';

export default function HomePage() {
  return (
    <main
      style={{
        minHeight: '100vh',
        background: tokens.color.bg.app,
        color: '#fff',
        padding: tokens.spacing[8],
        fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
      }}
    >
      <h1 style={{ color: tokens.color.brand[500] }}>Discord Manager</h1>
      <p>Scaffold up. Dashboard and landing arrive once auth and tenancy land.</p>
    </main>
  );
}
