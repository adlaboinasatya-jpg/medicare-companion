/**
 * Multi-Server Automatic Failover Client
 *
 * When deployed with multiple backend Alert Gateway nodes (e.g., Primary + Secondary
 * regions via VITE_ALERT_SERVERS), requests automatically fail over to healthy backup
 * servers with bounded timeouts so no single server outage can ever crash the app.
 */

export interface AlertDispatchPayload {
  familyPhone: string;
  message: string;
}

export interface ServerDispatchResult {
  dispatched: boolean;
  serverUsed?: string;
}

function getConfiguredServers(): string[] {
  const raw = import.meta.env.VITE_ALERT_SERVERS as string | undefined;
  if (!raw) return [];
  return raw
    .split(',')
    .map((u) => u.trim().replace(/\/+$/, ''))
    .filter((u) => u.startsWith('https://'));
}

export async function dispatchViaMultiServerFailover(
  payload: AlertDispatchPayload,
  apiKey?: string
): Promise<ServerDispatchResult> {
  const servers = getConfiguredServers();
  if (servers.length === 0 || !apiKey) {
    return { dispatched: false };
  }

  for (const baseUrl of servers) {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 5000);
    try {
      const resp = await fetch(`${baseUrl}/api/v1/alerts/missed-dose`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': apiKey,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      window.clearTimeout(timeoutId);
      if (resp.ok) {
        return { dispatched: true, serverUsed: baseUrl };
      }
    } catch {
      window.clearTimeout(timeoutId);
      // Automatically fail over to the next configured server node
    }
  }

  return { dispatched: false };
}
