-- 006_area_image.sql
-- Optional photo for each seating area (path under /public, e.g. /images/areas/balcony.jpg),
-- shown to guests when they choose where to sit.
ALTER TABLE dining_areas ADD COLUMN image_path VARCHAR(200);
