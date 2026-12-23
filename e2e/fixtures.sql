-- Made-up data for the end-to-end tests: two years of monthly history.
INSERT INTO energy_user (email, name) VALUES ('alex@example.com', 'Alex');
INSERT INTO energy_month_history (fuel, month, kwh, cost_pence) VALUES
	('electricity', '2025-01', 300, NULL), ('electricity', '2025-02', 250, NULL),
	('electricity', '2025-03', 250, NULL), ('electricity', '2026-01', 240, NULL),
	('electricity', '2026-02', 200, NULL), ('electricity', '2026-03', 200, NULL),
	('gas', '2025-01', 2000, NULL), ('gas', '2026-01', 2200, NULL);
INSERT INTO energy_tariff (fuel, "from", unit_pence, standing_pence) VALUES
	('electricity', '2025-01-01', 24.86, 53.35), ('electricity', '2026-04-01', 26.1, 51.2),
	('gas', '2025-01-01', 6, 30);
INSERT INTO energy_location (id, name, latitude, longitude) VALUES (1, 'Swansea, Wales', 51.62, -3.94);
-- January 2026 20% colder than January 2025 (12 degree days a day against 10).
INSERT INTO energy_weather_day (day, mean_c)
	WITH RECURSIVE d(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM d WHERE n < 31)
	SELECT printf('2025-01-%02d', n), 5.5 FROM d
	UNION ALL SELECT printf('2026-01-%02d', n), 3.5 FROM d;
-- A whole year of both fuels, for quotes: Feb 2025 – Jan 2026, 2,090 kWh of
-- electricity and 7,700 of gas.
INSERT INTO energy_month_history (fuel, month, kwh, cost_pence)
	WITH RECURSIVE m(n) AS (SELECT 2 UNION ALL SELECT n + 1 FROM m WHERE n < 12)
	SELECT 'electricity', printf('2025-%02d', n), 150, NULL FROM m WHERE n >= 4
	UNION ALL SELECT 'gas', printf('2025-%02d', n), 500, NULL FROM m;
-- Five weeks of electricity readings, 12 Dec 2025 – 15 Jan 2026 (GMT, so UTC
-- days): 0.25 kWh a half hour, but 1 Jan has 0.05 (unusually low), 15 Jan
-- has 0.75 from 18:00 to 21:00, and Bright is missing 01:00 to 02:00 on 20 Dec.
INSERT INTO energy_reading (fuel, start, day, wh)
	WITH RECURSIVE h(n) AS (SELECT 0 UNION ALL SELECT n + 1 FROM h WHERE n < 35 * 48 - 1)
	SELECT 'electricity', 1765497600 + n * 1800, date(1765497600 + n * 1800, 'unixepoch'),
		CASE
			WHEN n / 48 = 20 THEN 50
			WHEN n / 48 = 8 AND n % 48 IN (2, 3) THEN 0
			WHEN n >= 34 * 48 + 36 AND n < 34 * 48 + 42 THEN 750
			ELSE 250
		END FROM h;
-- Gas over the same five weeks: 1.5 kWh a half hour (72 kWh a day).
INSERT INTO energy_reading (fuel, start, day, wh)
	WITH RECURSIVE h(n) AS (SELECT 0 UNION ALL SELECT n + 1 FROM h WHERE n < 35 * 48 - 1)
	SELECT 'gas', 1765497600 + n * 1800, date(1765497600 + n * 1800, 'unixepoch'), 1500 FROM h;
-- Fri 16 Jan so far: both fuels to 06:00.
INSERT INTO energy_reading (fuel, start, day, wh)
	WITH RECURSIVE h(n) AS (SELECT 0 UNION ALL SELECT n + 1 FROM h WHERE n < 11)
	SELECT 'electricity', 1768521600 + n * 1800, '2026-01-16', 250 FROM h
	UNION ALL SELECT 'gas', 1768521600 + n * 1800, '2026-01-16', 1500 FROM h;
INSERT INTO energy_day_total (fuel, day, wh, real, total, low_wh)
	SELECT fuel, day, sum(wh), sum(wh > 0), count(*), min(nullif(wh, 0))
	FROM energy_reading
	GROUP BY fuel, day;
