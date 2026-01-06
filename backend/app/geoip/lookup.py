import geoip2.database
import os
import sys
from typing import Optional

# Approximate centers for countries to support mapping even with just Country DB
COUNTRY_CENTERS = {
    "US": (37.0902, -95.7129), "GB": (55.3781, -3.4360), "CN": (35.8617, 104.1954),
    "RU": (61.5240, 105.3188), "DE": (51.1657, 10.4515), "FR": (46.2276, 2.2137),
    "JP": (36.2048, 138.2529), "IN": (20.5937, 78.9629), "BR": (-14.2350, -51.9253),
    "CA": (56.1304, -106.3468), "AU": (-25.2744, 133.7751), "IT": (41.8719, 12.5674),
    "ES": (40.4637, -3.7492), "NL": (52.1326, 5.2913), "KR": (35.9078, 127.7669),
    "SG": (1.3521, 103.8198), "IE": (53.1424, -7.6921), "SE": (60.1282, 18.6435),
    "CH": (46.8182, 8.2275), "ZA": (-30.5595, 22.9375), "MX": (23.6345, -102.5528),
    "TW": (23.6978, 120.9605), "HK": (22.3193, 114.1694), "NO": (60.4720, 8.4689),
    "FI": (61.9241, 25.7482), "DK": (56.2639, 9.5018), "BE": (50.5039, 4.4699),
    "PL": (51.9194, 19.1451), "AT": (47.5162, 14.5501), "TR": (38.9637, 35.2433),
    "UA": (48.3794, 31.1656), "RO": (45.9432, 24.9668), "CZ": (49.8175, 15.4730),
    "HU": (47.1625, 19.5033), "GR": (39.0742, 21.8243), "PT": (39.3999, -8.2245),
    "VN": (14.0583, 108.2772), "TH": (15.8700, 100.9925), "ID": (-0.7893, 113.9213),
    "MY": (4.2105, 101.9758), "PH": (12.8797, 121.7740), "NZ": (-40.9006, 174.8860),
    "IL": (31.0461, 34.8516), "AE": (23.4241, 53.8478), "SA": (23.8859, 45.0792),
    "EG": (26.8206, 30.8024), "NG": (9.0820, 8.6753), "KE": (-0.0236, 37.9062),
    "AR": (-38.4161, -63.6167), "CL": (-35.6751, -71.5430), "CO": (4.5709, -74.2973),
    "PE": (-9.1900, -75.0152), "VE": (6.4238, -66.5897), "PK": (30.3753, 69.3451),
    "BD": (23.6850, 90.3563), "IR": (32.4279, 53.6880), "IQ": (33.2232, 43.6793)
}

class GeoIPLookup:
    def __init__(self, db_path: str = "data/GeoLite2-Country.mmdb"):
        # Resolve relative to backend root (works for Dev and PyInstaller OneDir)
        if not os.path.isabs(db_path):
            if getattr(sys, 'frozen', False):
                base_dir = os.path.dirname(sys.executable)
            else:
                # backend/app/geoip/lookup.py -> backend/
                base_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
            self.db_path = os.path.join(base_dir, db_path)
        else:
            self.db_path = db_path

        self.reader = None
        self._cache = {}
        self._load_db()

    def _load_db(self):
        if os.path.exists(self.db_path):
            try:
                self.reader = geoip2.database.Reader(self.db_path)
                print(f"GeoIP DB loaded from {self.db_path}")
            except Exception as e:
                print(f"Failed to load GeoIP DB: {e}")
                self.reader = None
        else:
            print(f"GeoIP DB not found at {self.db_path}. GeoIP features disabled.")
            self.reader = None

    def lookup(self, ip: str) -> dict:
        if ip in self._cache:
            return self._cache[ip]
        
        default = {"country": "Unknown", "code": "", "lat": None, "lon": None}

        if not self.reader:
            return default

        # Skip private IPs
        if ip.startswith("127.") or ip.startswith("192.168.") or ip.startswith("10."):
            return {"country": "Local", "code": "LOC", "lat": None, "lon": None}

        try:
            response = self.reader.country(ip)
            # Note: GeoLite2-Country doesn't have city/lat/lon in the 'country' response object usually, 
            # we need the City database for city level. 
            # However, let's check if the user provided a City database or just Country.
            # If it's just Country DB, we won't get lat/lon from .country() method usually? 
            # Actually GeoLite2-Country DB *does* not contain lat/lon. We need GeoLite2-City.
            # But let's try to be robust. If the user has City DB, we should use .city() method.
            
            # Let's try to use city method if available, else country.
            # But the reader is initialized with a specific file. 
            # If it's a Country DB, calling .city() might fail or return empty location.
            
            # For now, let's assume Country DB only gives Country. 
            # To get Lat/Lon we strictly need GeoLite2-City.
            # I will add a fallback to approximate lat/lon based on country if real lat/lon is missing?
            # No, that's too much hardcoding.
            
            # Let's try to read it as a City model if possible, or just return Country.
            # If the user only has Country DB, we can't do the map properly (dots will be missing).
            # I will update the instructions to recommend GeoLite2-City for the map.
            
            # Actually, let's try to access location if it exists.
            
            # Re-implementing to try and get max info
            try:
                # Try city lookup first (works if DB is City)
                resp = self.reader.city(ip)
                lat = resp.location.latitude
                lon = resp.location.longitude
                code = resp.country.iso_code
                
                # Fallback to country center if city data missing but we have country code
                if (lat is None or lon is None) and code in COUNTRY_CENTERS:
                    lat, lon = COUNTRY_CENTERS[code]

                result = {
                    "country": resp.country.name or "Unknown",
                    "code": code or "",
                    "lat": lat,
                    "lon": lon
                }
            except (AttributeError, TypeError, geoip2.errors.AddressNotFoundError):
                # Fallback to country (works if DB is Country)
                try:
                    resp = self.reader.country(ip)
                    code = resp.country.iso_code
                    lat, lon = (None, None)
                    
                    # Use approximate center
                    if code in COUNTRY_CENTERS:
                        lat, lon = COUNTRY_CENTERS[code]
                        
                    result = {
                        "country": resp.country.name or "Unknown",
                        "code": code or "",
                        "lat": lat,
                        "lon": lon
                    }
                except Exception:
                    return default

            self._cache[ip] = result
            return result
        except Exception:
            self._cache[ip] = default
            return default

    def close(self):
        if self.reader:
            self.reader.close()

# Global instance
geoip_service = GeoIPLookup(os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "data", "GeoLite2-Country.mmdb"))
