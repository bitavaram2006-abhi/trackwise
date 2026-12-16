import { describe, expect, it } from 'vitest';
import { computeRisk } from './risk';
import type { RiskMilestoneInput, RiskShipmentInput } from './risk';

function makeShipment(overrides?: Partial<RiskShipmentInput>): RiskShipmentInput {
  return {
    // Remaining duration from M1 (08:00) to M3 (18:00) = 600 min (10h)
    // Gap M1 -> M2 = 120 min (2h), so 1.5x gap = 180 min (3h)
    // Promised date = 20:00 (120 min buffer over 18:00 planned final -> 20% of 600 min)
    promisedDate: '2026-12-16T20:00:00.000Z',
    plannedMilestones: [
      {
        name: 'Picked up',
        location: { name: 'Origin', lat: 17.385, lng: 78.4867 },
        plannedTime: '2026-12-16T08:00:00.000Z',
      },
      {
        name: 'Arrived transit hub',
        location: { name: 'Hub', lat: 15.0, lng: 79.0 },
        plannedTime: '2026-12-16T10:00:00.000Z',
      },
      {
        name: 'Delivered',
        location: { name: 'Destination', lat: 13.0827, lng: 80.2707 },
        plannedTime: '2026-12-16T18:00:00.000Z',
      },
    ],
    ...overrides,
  };
}

describe('computeRisk', () => {
  it('returns ON_TIME when ahead or on schedule with >= 15% buffer and not stalled', () => {
    const shipment = makeShipment();
    const milestones: RiskMilestoneInput[] = [
      {
        name: 'Picked up',
        actualTime: '2026-12-16T07:50:00.000Z', // -10 min slip
      },
    ];
    const now = new Date('2026-12-16T09:30:00.000Z'); // 100 min elapsed <= 180 min limit

    const result = computeRisk(shipment, milestones, now);

    expect(result.status).toBe('ON_TIME');
    expect(result.stalled).toBe(false);
    expect(result.slipMinutes).toBe(-10);
    expect(result.eta).toBe('2026-12-16T17:50:00.000Z');
    expect(result.riskReason).toContain('-10 min');
  });

  it('returns ON_TIME at exact 15% remaining-duration buffer and < 120 min slip', () => {
    // Remaining planned duration from M1 (08:00) to M3 (18:00) = 600 min; 15% = 90 min.
    // Slip = 30 min -> ETA = 18:30. Promised = 20:00 -> buffer = 90 min (exactly 15%).
    const shipment = makeShipment();
    const milestones: RiskMilestoneInput[] = [
      {
        name: 'Picked up',
        actualTime: '2026-12-16T08:30:00.000Z',
      },
    ];
    const now = new Date('2026-12-16T09:30:00.000Z');

    const result = computeRisk(shipment, milestones, now);

    expect(result.status).toBe('ON_TIME');
    expect(result.slipMinutes).toBe(30);
    expect(result.eta).toBe('2026-12-16T18:30:00.000Z');
  });

  it('returns AT_RISK when buffer is strictly less than 15% of remaining planned duration', () => {
    // Slip = 31 min -> ETA = 18:31, buffer = 89 min < 90 min (15% of 600 min).
    const shipment = makeShipment();
    const milestones: RiskMilestoneInput[] = [
      {
        name: 'Picked up',
        actualTime: '2026-12-16T08:31:00.000Z',
      },
    ];
    const now = new Date('2026-12-16T09:30:00.000Z');

    const result = computeRisk(shipment, milestones, now);

    expect(result.status).toBe('AT_RISK');
    expect(result.slipMinutes).toBe(31);
    expect(result.eta).toBe('2026-12-16T18:31:00.000Z');
  });

  it('returns AT_RISK when slipMinutes === 120 even if remaining buffer is >= 15%', () => {
    // Remaining planned duration = 600 min (15% = 90 min).
    // Slip = 120 min -> ETA = 20:00. Promised = 22:00 -> buffer = 120 min (20% >= 15%).
    const shipment = makeShipment({ promisedDate: '2026-12-16T22:00:00.000Z' });
    const milestones: RiskMilestoneInput[] = [
      {
        name: 'Picked up',
        actualTime: '2026-12-16T10:00:00.000Z',
      },
    ];
    const now = new Date('2026-12-16T10:30:00.000Z');

    const result = computeRisk(shipment, milestones, now);

    expect(result.status).toBe('AT_RISK');
    expect(result.slipMinutes).toBe(120);
    expect(result.eta).toBe('2026-12-16T20:00:00.000Z');
  });

  it('returns ON_TIME when slipMinutes === 119 and buffer is >= 15%', () => {
    const shipment = makeShipment({ promisedDate: '2026-12-16T22:00:00.000Z' });
    const milestones: RiskMilestoneInput[] = [
      {
        name: 'Picked up',
        actualTime: '2026-12-16T09:59:00.000Z',
      },
    ];
    const now = new Date('2026-12-16T10:30:00.000Z');

    const result = computeRisk(shipment, milestones, now);

    expect(result.status).toBe('ON_TIME');
    expect(result.slipMinutes).toBe(119);
  });

  it('returns AT_RISK (not DELAYED) on boundary eta === promisedDate', () => {
    // Slip = 120 min -> ETA = 20:00 === promisedDate 20:00 (0 min buffer < 15%).
    const shipment = makeShipment();
    const milestones: RiskMilestoneInput[] = [
      {
        name: 'Picked up',
        actualTime: '2026-12-16T10:00:00.000Z',
      },
    ];
    const now = new Date('2026-12-16T10:30:00.000Z');

    const result = computeRisk(shipment, milestones, now);

    expect(result.status).toBe('AT_RISK');
    expect(result.eta).toBe(shipment.promisedDate);
  });

  it('returns DELAYED when eta > promisedDate', () => {
    // Slip = 121 min -> ETA = 20:01 > promisedDate 20:00.
    const shipment = makeShipment();
    const milestones: RiskMilestoneInput[] = [
      {
        name: 'Picked up',
        actualTime: '2026-12-16T10:01:00.000Z',
      },
    ];
    const now = new Date('2026-12-16T10:30:00.000Z');

    const result = computeRisk(shipment, milestones, now);

    expect(result.status).toBe('DELAYED');
    expect(result.slipMinutes).toBe(121);
    expect(result.eta).toBe('2026-12-16T20:01:00.000Z');
    expect(result.riskReason).toContain('Delayed by 1 min');
  });

  it('returns DELIVERED and stalled=false once final milestone is completed', () => {
    const shipment = makeShipment();
    const milestones: RiskMilestoneInput[] = [
      { name: 'Picked up', actualTime: '2026-12-16T08:00:00.000Z' },
      { name: 'Arrived transit hub', actualTime: '2026-12-16T10:10:00.000Z' },
      { name: 'Delivered', actualTime: '2026-12-16T20:30:00.000Z' }, // +150 min
    ];
    // Even days later, delivered shipments are not stalled
    const now = new Date('2026-12-19T00:00:00.000Z');

    const result = computeRisk(shipment, milestones, now);

    expect(result.status).toBe('DELIVERED');
    expect(result.stalled).toBe(false);
    expect(result.slipMinutes).toBe(150);
    expect(result.eta).toBe('2026-12-16T20:30:00.000Z');
    expect(result.riskReason).toContain('150 min');
  });

  it('enforces strict > 1.5x planned gap boundary for stalled', () => {
    const shipment = makeShipment();
    const milestones: RiskMilestoneInput[] = [
      { name: 'Picked up', actualTime: '2026-12-16T08:00:00.000Z' },
    ];
    // Planned gap M1 -> M2 is 120 min, so 1.5x = 180 min -> 11:00:00.000Z.
    const exactBoundary = new Date('2026-12-16T11:00:00.000Z');
    const pastBoundary = new Date('2026-12-16T11:00:00.001Z');

    const atBoundary = computeRisk(shipment, milestones, exactBoundary);
    const overBoundary = computeRisk(shipment, milestones, pastBoundary);

    expect(atBoundary.stalled).toBe(false);
    expect(overBoundary.stalled).toBe(true);
    expect(overBoundary.status).toBe('ON_TIME');
    expect(overBoundary.riskReason).toContain('stalled');
  });

  it('handles empty actualMilestones cleanly', () => {
    const shipment = makeShipment();
    const now = new Date('2026-12-16T15:00:00.000Z');

    const result = computeRisk(shipment, [], now);

    expect(result.status).toBe('ON_TIME');
    expect(result.stalled).toBe(false);
    expect(result.slipMinutes).toBe(0);
    expect(result.eta).toBe('2026-12-16T18:00:00.000Z');
  });
});
