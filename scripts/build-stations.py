"""Extract coordinates of stations with recent METAR temperature reports from Meteostat."""
import sqlite3
import sys
from pathlib import Path

db = sqlite3.connect(Path(sys.argv[1]).resolve().as_uri()+'?mode=ro', uri=True)
query = """
SELECT s.id, ids.value, s.latitude, s.longitude
FROM stations s JOIN inventory i ON s.id=i.station
JOIN identifiers ids ON s.id=ids.station AND ids.key='icao'
WHERE i.provider='metar' AND i.parameter='temp'
  AND i.end >= date((SELECT max(end) FROM inventory WHERE provider='metar'), '-45 days')
  AND i.completeness >= 40 AND s.latitude IS NOT NULL AND s.longitude IS NOT NULL
ORDER BY s.id
"""
dest = Path(__file__).resolve().parents[1]/'src/data/metar.tsv'
with dest.open('w', encoding='utf8') as f:
    for key, icao, lat, lon in db.execute(query):
        if key.isalnum() and icao.isalnum():
            f.write(f'{key}\t{icao}\t{lat:.4f}\t{lon:.4f}\n')
