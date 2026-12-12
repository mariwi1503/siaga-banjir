const LEADER_KEY = 'sbd:v1:sim-leader';
const HEARTBEAT_TTL_MS = 4500;

export const TAB_ID =
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `tab-${Math.random().toString(36).slice(2, 10)}`;

interface LeaderRecord {
  tabId: string;
  heartbeatMs: number;
}

export function tryAcquireOrRenewLeader(): boolean {
  try {
    const now = Date.now();
    const raw = localStorage.getItem(LEADER_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LeaderRecord;
      if (parsed.tabId !== TAB_ID && now - parsed.heartbeatMs < HEARTBEAT_TTL_MS) {
        return false;
      }
    }
    const next: LeaderRecord = { tabId: TAB_ID, heartbeatMs: now };
    localStorage.setItem(LEADER_KEY, JSON.stringify(next));
    return true;
  } catch {
    return true;
  }
}

export function releaseLeaderIfMine(): void {
  try {
    const raw = localStorage.getItem(LEADER_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as LeaderRecord;
    if (parsed.tabId === TAB_ID) {
      localStorage.removeItem(LEADER_KEY);
    }
  } catch {
    // ignore
  }
}
