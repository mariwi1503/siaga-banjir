import { useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';
import { releaseLeaderIfMine, tryAcquireOrRenewLeader } from './leaderLock';
import { advanceScriptedDemoSecond } from './scriptedDemo';

/**
 * Runs simulation steps and scripted demo clock exclusively on the leader tab.
 */
export function useSimulationRunner(): void {
  const simSpeed = useAppStore((s) => s.simSpeed);
  const stepIntervalMs = useAppStore((s) => s.stepIntervalMs);
  const scriptedActive = useAppStore((s) => s.scriptedDemo.active);

  // Heartbeat for leader election
  useEffect(() => {
    tryAcquireOrRenewLeader();
    const hb = window.setInterval(() => {
      tryAcquireOrRenewLeader();
    }, 1500);
    const onUnload = () => releaseLeaderIfMine();
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.clearInterval(hb);
      window.removeEventListener('beforeunload', onUnload);
      releaseLeaderIfMine();
    };
  }, []);

  // Main simulation tick
  useEffect(() => {
    if (simSpeed === 0) return;
    const intervalMs = Math.max(100, Math.round(stepIntervalMs / simSpeed));
    const timer = window.setInterval(() => {
      if (tryAcquireOrRenewLeader()) {
        useAppStore.getState().tickSimulation();
      }
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [simSpeed, stepIntervalMs]);

  // Scripted 5-minute demo 1s wall-clock ticker
  useEffect(() => {
    if (!scriptedActive) return;
    const timer = window.setInterval(() => {
      if (tryAcquireOrRenewLeader()) {
        void advanceScriptedDemoSecond();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [scriptedActive]);
}
