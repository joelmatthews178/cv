-- Enable PostGIS for zones (polygons), track geometry and spatial queries.
-- Runs once on first database initialisation.
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
