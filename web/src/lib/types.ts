export type ShipmentStatus = 'ON_TIME' | 'AT_RISK' | 'DELAYED' | 'DELIVERED';

export type MilestoneSource = 'manual' | 'simulated' | 'parsed';

export type ShipmentDataSource = 'manual' | 'simulated' | 'mixed';

export interface Location {
  name: string;
  lat: number;
  lng: number;
}

export interface PlannedMilestone {
  name: string;
  location: Location;
  plannedTime: string; // ISO-8601 timestamp
}

export interface Milestone {
  id?: string;
  name: string;
  location: Location;
  plannedTime: string; // ISO-8601 timestamp
  actualTime: string; // ISO-8601 timestamp
  source: MilestoneSource;
  note?: string;
  createdAt: string; // ISO-8601 timestamp
}

export interface Shipment {
  id?: string;
  trackingId: string;
  reference: string;
  origin: Location;
  destination: Location;
  carrier: string;
  supplier: string;
  customerEmail: string;
  promisedDate: string; // ISO-8601 timestamp
  createdAt: string; // ISO-8601 timestamp
  plannedMilestones: PlannedMilestone[];
  status: ShipmentStatus;
  stalled: boolean;
  eta: string; // ISO-8601 timestamp
  slipMinutes: number;
  riskReason: string;
  aiExplanation: string;
  dataSource: ShipmentDataSource;
}

export interface RiskAssessment {
  status: ShipmentStatus;
  stalled: boolean;
  eta: string;
  slipMinutes: number;
  riskReason: string;
}

export interface ParsedMilestone {
  name: string | null;
  locationName: string | null;
  time: string | null;
}
