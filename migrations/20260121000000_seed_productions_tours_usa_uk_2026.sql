-- Seed de producciones (temporadas) y giras de teatro en EE. UU. y Reino Unido 2026.
-- Requiere las obras de 20260114000000_seed_plays_usa_uk_2026.sql y los teatros de 20260112000000_seed_theaters_usa_london.sql.
-- Una "production" es una temporada en un teatro/ciudad; una "tour" agrupa las producciones de una misma obra por ciudad.
-- Supuestos:
--   * Fechas de temporada: primer día del mes inicial y último día del mes final (algunas inician en 2025).
--   * Las ciudades de gira no traen fechas ni teatro en la fuente: start_date, end_date y theater_id quedan NULL
--     (excepto New York de The Great Gatsby, con Broadway Theatre).
--   * Las fechas de la gira abarcan la temporada de la sede. La sede es la parada 1 de la gira.
--   * El país de EE. UU. se guarda como 'USA', igual que en "theaters". Idioma 'en'.
--   * Compañías, precios y ticket_url no vienen en la fuente.
-- Idempotente: no duplica teatros, giras ni producciones ya existentes.

-- 1) Teatros de la fuente que no estaban en el seed de teatros.
INSERT INTO "theaters" ("name", "city", "country", "is_alternative_venue", "timezone")
SELECT v.name, v.city, v.country, v.is_alternative_venue, v.timezone
FROM (VALUES
    ('Broadhurst Theatre', 'New York', 'USA', FALSE, 'America/New_York'),
    ('Daryl Roth Theatre', 'New York', 'USA', FALSE, 'America/New_York'),
    ('London Coliseum', 'London', 'United Kingdom', FALSE, 'Europe/London')
) AS v(name, city, country, is_alternative_venue, timezone)
WHERE NOT EXISTS (SELECT 1 FROM "theaters" t WHERE t."name" = v.name AND t."city" = v.city);

-- 2) Giras (una por obra con ciudades visitadas).
INSERT INTO "tours" ("play_id", "name", "start_date", "end_date")
SELECT p."id", v.tour_name, v.start_date, v.end_date
FROM (VALUES
    ('Titanique', 'Tour 2026', DATE '2026-01-01', DATE '2026-12-31'),
    ('Richard O''Brien''s The Rocky Horror Show', 'Tour 2026', DATE '2026-03-01', DATE '2026-09-30'),
    ('Mamma Mia!', 'Tour 2026', DATE '2025-08-01', DATE '2026-12-31'),
    ('Stereophonic', 'Tour 2026', DATE '2025-05-01', DATE '2026-04-30'),
    ('The Comedy About Spies', 'Tour 2026', DATE '2025-04-01', DATE '2026-03-31'),
    ('Every Brilliant Thing', 'Tour 2026', DATE '2025-08-01', DATE '2026-03-31'),
    ('The Great Gatsby - A New Musical', 'Tour 2026', DATE '2025-04-01', DATE '2026-04-30'),
    ('The Boy at the Back of the Class', 'Tour 2026', DATE '2026-02-01', DATE '2026-05-31')
) AS v(play_title, tour_name, start_date, end_date)
JOIN "plays" p ON p."title_en" = v.play_title
WHERE NOT EXISTS (SELECT 1 FROM "tours" t WHERE t."play_id" = p."id" AND t."name" = v.tour_name);

-- 3) Temporadas en la sede (Nueva York / Londres).
INSERT INTO "productions" ("play_id", "country", "city", "theater_id", "start_date", "end_date", "language", "tour_id", "tour_order")
SELECT p."id", v.country, v.city, th."id", v.start_date, v.end_date, 'en', tr."id", CASE WHEN tr."id" IS NULL THEN NULL ELSE 1 END
FROM (VALUES
    ('Schmigadoon!', 'Nederlander Theatre', 'New York', 'USA', DATE '2026-04-01', DATE '2026-10-31'),
    ('The Lost Boys, A New Musical', 'Palace Theatre', 'New York', 'USA', DATE '2026-03-01', DATE '2026-11-30'),
    ('Liberation', 'James Earl Jones Theatre', 'New York', 'USA', DATE '2025-10-01', DATE '2026-05-31'),
    ('Death of a Salesman', 'Winter Garden Theatre', 'New York', 'USA', DATE '2026-02-01', DATE '2026-08-31'),
    ('Ragtime', 'Vivian Beaumont Theater', 'New York', 'USA', DATE '2025-10-01', DATE '2026-06-30'),
    ('Cats: The Jellicle Ball', 'Broadhurst Theatre', 'New York', 'USA', DATE '2026-03-01', DATE '2026-09-30'),
    ('Giant', 'Music Box Theatre', 'New York', 'USA', DATE '2026-03-01', DATE '2026-07-31'),
    ('Oedipus', 'Studio 54', 'New York', 'USA', DATE '2025-11-01', DATE '2026-04-30'),
    ('Becky Shaw', 'Hayes Theater', 'New York', 'USA', DATE '2026-02-01', DATE '2026-05-31'),
    ('Fallen Angels', 'American Airlines Theatre (Todd Haimes)', 'New York', 'USA', DATE '2026-04-01', DATE '2026-06-30'),
    ('Two Strangers (Carry a Cake Across New York)', 'Longacre Theatre', 'New York', 'USA', DATE '2025-11-01', DATE '2026-08-31'),
    ('Titanique', 'Daryl Roth Theatre', 'New York', 'USA', DATE '2026-01-01', DATE '2026-12-31'),
    ('The Balusters', 'Samuel J. Friedman Theatre', 'New York', 'USA', DATE '2026-04-01', DATE '2026-06-30'),
    ('Little Bear Ridge Road', 'Booth Theatre', 'New York', 'USA', DATE '2025-10-01', DATE '2026-03-31'),
    ('Marjorie Prime', 'Hayes Theater', 'New York', 'USA', DATE '2025-12-01', DATE '2026-04-30'),
    ('Joe Turner''s Come and Gone', 'Ethel Barrymore Theatre', 'New York', 'USA', DATE '2026-03-01', DATE '2026-07-31'),
    ('Chess', 'Imperial Theatre', 'New York', 'USA', DATE '2025-11-01', DATE '2026-06-30'),
    ('Richard O''Brien''s The Rocky Horror Show', 'Studio 54', 'New York', 'USA', DATE '2026-03-01', DATE '2026-09-30'),
    ('Mamma Mia!', 'Winter Garden Theatre', 'New York', 'USA', DATE '2025-08-01', DATE '2026-12-31'),
    ('The Queen of Versailles', 'St. James Theatre', 'New York', 'USA', DATE '2025-11-01', DATE '2026-05-31'),
    ('Dog Day Afternoon', 'August Wilson Theatre', 'New York', 'USA', DATE '2026-03-01', DATE '2026-08-31'),
    ('The Fear of 13', 'James Earl Jones Theatre', 'New York', 'USA', DATE '2026-03-01', DATE '2026-07-31'),
    ('Bug', 'Samuel J. Friedman Theatre', 'New York', 'USA', DATE '2026-01-01', DATE '2026-04-30'),
    ('Proof', 'Booth Theatre', 'New York', 'USA', DATE '2026-03-01', DATE '2026-07-31'),
    ('Beaches', 'Majestic Theatre', 'New York', 'USA', DATE '2026-04-01', DATE '2026-09-30'),
    ('Paddington The Musical', 'Savoy Theatre', 'London', 'United Kingdom', DATE '2025-11-01', DATE '2026-12-31'),
    ('Punch', 'Apollo Theatre', 'London', 'United Kingdom', DATE '2025-09-01', DATE '2026-03-31'),
    ('All My Sons', 'Wyndham''s Theatre', 'London', 'United Kingdom', DATE '2025-11-01', DATE '2026-04-30'),
    ('Kenrex', 'The Other Palace', 'London', 'United Kingdom', DATE '2025-12-01', DATE '2026-03-31'),
    ('Oh, Mary!', 'Trafalgar Theatre', 'London', 'United Kingdom', DATE '2025-12-01', DATE '2026-06-30'),
    ('Into the Woods', 'Bridge Theatre', 'London', 'United Kingdom', DATE '2025-12-01', DATE '2026-04-30'),
    ('Evita', 'London Palladium', 'London', 'United Kingdom', DATE '2026-01-01', DATE '2026-06-30'),
    ('The Producers', 'Garrick Theatre', 'London', 'United Kingdom', DATE '2025-09-01', DATE '2026-05-31'),
    ('Stereophonic', 'Duke of York''s Theatre', 'London', 'United Kingdom', DATE '2025-05-01', DATE '2026-04-30'),
    ('Good Night, Oscar', 'Barbican Theatre', 'London', 'United Kingdom', DATE '2025-07-01', DATE '2026-02-28'),
    ('Arcadia', 'The Old Vic', 'London', 'United Kingdom', DATE '2026-01-01', DATE '2026-04-30'),
    ('The Seagull', 'Barbican Theatre', 'London', 'United Kingdom', DATE '2025-02-01', DATE '2026-03-31'),
    ('Much Ado About Nothing', 'Theatre Royal Drury Lane', 'London', 'United Kingdom', DATE '2026-02-01', DATE '2026-05-31'),
    ('The Comedy About Spies', 'Noël Coward Theatre', 'London', 'United Kingdom', DATE '2025-04-01', DATE '2026-03-31'),
    ('Every Brilliant Thing', '@sohoplace', 'London', 'United Kingdom', DATE '2025-08-01', DATE '2026-03-31'),
    ('Paranormal Activity', 'Ambassadors Theatre', 'London', 'United Kingdom', DATE '2025-12-01', DATE '2026-06-30'),
    ('The Great Gatsby - A New Musical', 'London Coliseum', 'London', 'United Kingdom', DATE '2025-04-01', DATE '2026-04-30'),
    ('Brigadoon', 'Regent''s Park Open Air Theatre', 'London', 'United Kingdom', DATE '2026-05-01', DATE '2026-08-31'),
    ('The Unlikely Pilgrimage of Harold Fry', 'Theatre Royal Haymarket', 'London', 'United Kingdom', DATE '2026-01-01', DATE '2026-04-30'),
    ('Inter Alia', 'National Theatre (Lyttelton)', 'London', 'United Kingdom', DATE '2025-07-01', DATE '2026-03-31'),
    ('1536', 'Almeida Theatre', 'London', 'United Kingdom', DATE '2026-05-01', DATE '2026-08-31'),
    ('The Glass Menagerie', 'Duke of York''s Theatre', 'London', 'United Kingdom', DATE '2026-03-01', DATE '2026-06-30'),
    ('American Psycho', 'Almeida Theatre', 'London', 'United Kingdom', DATE '2026-01-01', DATE '2026-03-31'),
    ('Here We Are', 'National Theatre (Lyttelton)', 'London', 'United Kingdom', DATE '2025-04-01', DATE '2026-02-28'),
    ('The Boy at the Back of the Class', 'Rose Theatre Kingston', 'London', 'United Kingdom', DATE '2026-02-01', DATE '2026-05-31')
) AS v(play_title, theater_name, city, country, start_date, end_date)
JOIN "plays" p ON p."title_en" = v.play_title
JOIN "theaters" th ON th."name" = v.theater_name AND th."city" = v.city
LEFT JOIN "tours" tr ON tr."play_id" = p."id" AND tr."name" = 'Tour 2026'
WHERE NOT EXISTS (
    SELECT 1 FROM "productions" x
    WHERE x."play_id" = p."id" AND x."city" = v.city AND x."theater_id" = th."id" AND x."start_date" = v.start_date
);

-- 4) Paradas de gira.
INSERT INTO "productions" ("play_id", "country", "city", "theater_id", "language", "tour_id", "tour_order")
SELECT p."id", v.country, v.city, th."id", 'en', tr."id", v.tour_order
FROM (VALUES
    ('Titanique', 'Chicago', 'USA', NULL, 2),
    ('Titanique', 'Toronto', 'Canada', NULL, 3),
    ('Titanique', 'London', 'United Kingdom', NULL, 4),
    ('Titanique', 'Sydney', 'Australia', NULL, 5),
    ('Richard O''Brien''s The Rocky Horror Show', 'Manchester', 'United Kingdom', NULL, 2),
    ('Richard O''Brien''s The Rocky Horror Show', 'Birmingham', 'United Kingdom', NULL, 3),
    ('Richard O''Brien''s The Rocky Horror Show', 'Glasgow', 'United Kingdom', NULL, 4),
    ('Richard O''Brien''s The Rocky Horror Show', 'Dublin', 'Ireland', NULL, 5),
    ('Mamma Mia!', 'Chicago', 'USA', NULL, 2),
    ('Mamma Mia!', 'Los Angeles', 'USA', NULL, 3),
    ('Mamma Mia!', 'Boston', 'USA', NULL, 4),
    ('Mamma Mia!', 'Manchester', 'United Kingdom', NULL, 5),
    ('Mamma Mia!', 'Edinburgh', 'United Kingdom', NULL, 6),
    ('Stereophonic', 'Seattle', 'USA', NULL, 2),
    ('Stereophonic', 'Los Angeles', 'USA', NULL, 3),
    ('Stereophonic', 'San Francisco', 'USA', NULL, 4),
    ('Stereophonic', 'Chicago', 'USA', NULL, 5),
    ('Stereophonic', 'Boston', 'USA', NULL, 6),
    ('The Comedy About Spies', 'Birmingham', 'United Kingdom', NULL, 2),
    ('The Comedy About Spies', 'Manchester', 'United Kingdom', NULL, 3),
    ('The Comedy About Spies', 'Bristol', 'United Kingdom', NULL, 4),
    ('The Comedy About Spies', 'Edinburgh', 'United Kingdom', NULL, 5),
    ('Every Brilliant Thing', 'Edinburgh', 'United Kingdom', NULL, 2),
    ('Every Brilliant Thing', 'Manchester', 'United Kingdom', NULL, 3),
    ('Every Brilliant Thing', 'Dublin', 'Ireland', NULL, 4),
    ('The Great Gatsby - A New Musical', 'New York', 'USA', 'Broadway Theatre', 2),
    ('The Great Gatsby - A New Musical', 'Chicago', 'USA', NULL, 3),
    ('The Great Gatsby - A New Musical', 'Los Angeles', 'USA', NULL, 4),
    ('The Boy at the Back of the Class', 'Birmingham', 'United Kingdom', NULL, 2),
    ('The Boy at the Back of the Class', 'Leeds', 'United Kingdom', NULL, 3),
    ('The Boy at the Back of the Class', 'Salford', 'United Kingdom', NULL, 4),
    ('The Boy at the Back of the Class', 'Cardiff', 'United Kingdom', NULL, 5)
) AS v(play_title, city, country, theater_name, tour_order)
JOIN "plays" p ON p."title_en" = v.play_title
JOIN "tours" tr ON tr."play_id" = p."id" AND tr."name" = 'Tour 2026'
LEFT JOIN "theaters" th ON th."name" = v.theater_name AND th."city" = v.city
WHERE NOT EXISTS (
    SELECT 1 FROM "productions" x WHERE x."tour_id" = tr."id" AND x."city" = v.city
);
