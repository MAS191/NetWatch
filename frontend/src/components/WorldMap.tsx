import React, { useMemo, useState, useEffect } from 'react';
import { ComposableMap, Geographies, Geography, Marker, ZoomableGroup, Line } from 'react-simple-maps';
import { ConnectionRecord } from '../ws/types';
import { geoInterpolate } from 'd3-geo';

const geoUrl = "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json";

interface WorldMapProps {
  connections: ConnectionRecord[];
}

export const WorldMap: React.FC<WorldMapProps> = ({ connections }) => {
  const [userLocation, setUserLocation] = useState<[number, number]>([-0.1278, 51.5074]); // Default London

  useEffect(() => {
    // Fetch public IP location for better accuracy on desktop
    fetch('https://ipapi.co/json/')
      .then(res => res.json())
      .then(data => {
        if (data.latitude && data.longitude) {
          setUserLocation([data.longitude, data.latitude]);
        }
      })
      .catch(e => {
        console.error("Primary IP Geo failed, trying backup", e);
        fetch('https://ipwho.is/')
            .then(res => res.json())
            .then(data => {
                if (data.latitude && data.longitude) {
                    setUserLocation([data.longitude, data.latitude]);
                }
            })
            .catch(() => {
                if (navigator.geolocation) {
                    navigator.geolocation.getCurrentPosition(
                        (position) => setUserLocation([position.coords.longitude, position.coords.latitude])
                    );
                }
            });
      });
  }, []);

  // Filter connections with valid lat/lon
  const markers = useMemo(() => {
    return connections
      .filter(c => c.latitude !== null && c.longitude !== null)
      .map(c => ({
        name: c.remote_ip,
        coordinates: [c.longitude, c.latitude] as [number, number],
        country: c.country,
        city: c.country // Fallback since we might not have city
      }));
  }, [connections]);

  // Aggregate markers by location to prevent overlapping mess
  const uniqueMarkers = useMemo(() => {
    return markers.reduce((acc, curr) => {
      const key = `${curr.coordinates[0].toFixed(2)},${curr.coordinates[1].toFixed(2)}`;
      if (!acc[key]) {
        acc[key] = { ...curr, count: 1 };
      } else {
        acc[key].count += 1;
      }
      return acc;
    }, {} as Record<string, any>);
  }, [markers]);

  const markerList = Object.values(uniqueMarkers);

  return (
    <div className="w-full h-full bg-slate-950 rounded-xl overflow-hidden border border-white/5 relative flex items-center justify-center">
      <ComposableMap 
        projection="geoMercator" 
        projectionConfig={{ scale: 100 }}
        className="w-full h-full"
      >
        <ZoomableGroup center={[0, 20]} zoom={1} maxZoom={4}>
            <Geographies geography={geoUrl}>
                {({ geographies }) =>
                geographies.map((geo) => (
                    <Geography
                    key={geo.rsmKey}
                    geography={geo}
                    fill="#1e293b"
                    stroke="#334155"
                    strokeWidth={0.5}
                    style={{
                        default: { outline: "none" },
                        hover: { fill: "#334155", outline: "none" },
                        pressed: { outline: "none" },
                    }}
                    />
                ))
                }
            </Geographies>

            {/* Lines connecting Home to Destinations */}
            {markerList.map((marker, i) => {
                // Calculate geodesic midpoint so the bubble sits exactly on the curve
                const interpolate = geoInterpolate(userLocation, marker.coordinates);
                const midpoint = interpolate(0.5);

                return (
                <React.Fragment key={`line-${i}`}>
                    <Line
                        from={userLocation}
                        to={marker.coordinates}
                        stroke="#3b82f6"
                        strokeWidth={1.5}
                        strokeOpacity={0.5}
                        strokeLinecap="round"
                    />
                    {/* Label on the line (midpoint) */}
                    <Marker coordinates={midpoint}>
                        <circle r={8} fill="#0f172a" stroke="#3b82f6" strokeWidth={1.5} />
                        <text
                            textAnchor="middle"
                            y={3}
                            style={{ fontFamily: "system-ui", fill: "#fff", fontSize: "9px", fontWeight: "bold" }}
                        >
                            {marker.count}
                        </text>
                    </Marker>
                </React.Fragment>
                );
            })}
            
            {/* Destination Markers */}
            {markerList.map((marker, i) => (
                <Marker key={i} coordinates={marker.coordinates}>
                    <circle r={3} fill="#3b82f6" stroke="#fff" strokeWidth={1} />
                </Marker>
            ))}

            {/* Home Marker */}
            <Marker coordinates={userLocation}>
                <circle r={4} fill="#10b981" stroke="#fff" strokeWidth={2} />
            </Marker>

        </ZoomableGroup>
      </ComposableMap>
      
      <div className="absolute bottom-4 right-4 bg-slate-900/80 backdrop-blur p-3 rounded-lg border border-white/10 text-xs text-slate-400 shadow-xl">
        <div className="font-semibold text-slate-200 mb-1">Live Map</div>
        <div>Scroll to zoom • Drag to pan</div>
        <div className="mt-2 text-blue-400">{markerList.length} Active Locations</div>
      </div>
    </div>
  );
};
