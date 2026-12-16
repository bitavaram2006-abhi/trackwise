import { useEffect, useMemo } from 'react';
import { latLngBounds } from 'leaflet';
import type { LatLngExpression } from 'leaflet';
import {
  CircleMarker,
  MapContainer,
  Polyline,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet';
import type { Milestone, Shipment } from '../lib/types';
import { formatShortDateTime } from '../utils/formatters';

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

function FitRouteBounds({ points }: { points: Array<[number, number]> }) {
  const map = useMap();

  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView(points[0], 7);
      return;
    }
    const bounds = latLngBounds(points);
    map.fitBounds(bounds, { padding: [28, 28] });
  }, [map, points]);

  return null;
}

export function ShipmentRouteMap({
  shipment,
  milestones,
  completionPct,
}: {
  shipment: Shipment;
  milestones: Milestone[];
  completionPct: number;
}) {
  const { plannedLine, completedLine, markers, allPoints } = useMemo(() => {
    const completedByName = new Map<string, Milestone>();
    for (const m of milestones) {
      completedByName.set(normalize(m.name), m);
    }

    let lastCompletedIndex = -1;
    const plannedNodes = shipment.plannedMilestones.map((p, idx) => {
      const actual = completedByName.get(normalize(p.name));
      if (actual) lastCompletedIndex = idx;
      const loc = actual?.location ?? p.location;
      return {
        key: `${p.name}-${idx}`,
        name: p.name,
        locationName: loc.name,
        coords: [loc.lat, loc.lng] as [number, number],
        actual,
        plannedTime: p.plannedTime,
      };
    });

    const nodePoints = plannedNodes.map((n) => n.coords);
    const fallbackPoints: Array<[number, number]> = [
      [shipment.origin.lat, shipment.origin.lng],
      [shipment.destination.lat, shipment.destination.lng],
    ];
    const routePoints = nodePoints.length > 0 ? nodePoints : fallbackPoints;

    const completedPoints =
      lastCompletedIndex >= 0
        ? routePoints.slice(0, lastCompletedIndex + 1)
        : [];

    const decoratedMarkers = plannedNodes.map((node, idx) => ({
      ...node,
      isCompleted: Boolean(node.actual),
      isLastCompleted: idx === lastCompletedIndex,
    }));

    return {
      plannedLine: routePoints as LatLngExpression[],
      completedLine: completedPoints as LatLngExpression[],
      markers: decoratedMarkers,
      allPoints: routePoints,
    };
  }, [shipment, milestones]);

  const initialCenter = allPoints[0] ?? [
    shipment.origin.lat,
    shipment.origin.lng,
  ];

  return (
    <div className="rounded-2xl border border-[#E4E1EE] bg-white p-5 shadow-2xs">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-base font-semibold text-[#1B1B24]">Route map</h2>
        <span className="text-xs font-semibold text-[#3525CD]">
          {completionPct}% complete
        </span>
      </div>

      <div className="relative z-0 h-56 w-full overflow-hidden rounded-xl border border-[#E4E1EE]">
        <MapContainer
          center={initialCenter}
          zoom={5}
          scrollWheelZoom={false}
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <FitRouteBounds points={allPoints} />

          {plannedLine.length >= 2 && (
            <Polyline
              positions={plannedLine}
              pathOptions={{
                color: '#94A3B8',
                weight: 3,
                dashArray: '6 6',
              }}
            />
          )}

          {completedLine.length >= 2 && (
            <Polyline
              positions={completedLine}
              pathOptions={{
                color: '#3525CD',
                weight: 4,
              }}
            />
          )}

          {markers.map((marker) => {
            if (marker.isLastCompleted) {
              return (
                <CircleMarker
                  key={marker.key}
                  center={marker.coords}
                  radius={9}
                  pathOptions={{
                    color: '#FFFFFF',
                    weight: 3,
                    fillColor: '#3525CD',
                    fillOpacity: 1,
                  }}
                >
                  <Popup>
                    <div className="text-xs">
                      <p className="font-bold text-[#3525CD]">
                        Last completed: {marker.name}
                      </p>
                      <p>{marker.locationName}</p>
                      {marker.actual && (
                        <p>{formatShortDateTime(marker.actual.actualTime)}</p>
                      )}
                    </div>
                  </Popup>
                </CircleMarker>
              );
            }

            return (
              <CircleMarker
                key={marker.key}
                center={marker.coords}
                radius={6}
                pathOptions={{
                  color: marker.isCompleted ? '#065F46' : '#475569',
                  weight: 2,
                  fillColor: marker.isCompleted ? '#10B981' : '#FFFFFF',
                  fillOpacity: 1,
                }}
              >
                <Popup>
                  <div className="text-xs">
                    <p className="font-semibold">{marker.name}</p>
                    <p>{marker.locationName}</p>
                    <p>
                      {marker.actual
                        ? `Actual: ${formatShortDateTime(marker.actual.actualTime)}`
                        : `Planned: ${formatShortDateTime(marker.plannedTime)}`}
                    </p>
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}
        </MapContainer>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#777587]">
        <span>Milestone-based position, not live GPS</span>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#3525CD]" />
            Latest
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#10B981]" />
            Done
          </span>
        </div>
      </div>
    </div>
  );
}
