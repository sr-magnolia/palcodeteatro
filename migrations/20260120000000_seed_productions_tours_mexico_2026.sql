-- Seed de producciones (temporadas) y giras de teatro en México 2026.
-- Requiere las obras de 20260113000000_seed_plays_mexico_2026.sql y los teatros de 20260109000000_seed_theaters_mexico.sql.
-- Una "production" es una temporada en un teatro/ciudad; una "tour" agrupa las producciones de una misma obra por ciudad.
-- Supuestos:
--   * La temporada en Ciudad de México se carga con sus fechas (primer día del mes inicial, último día del mes final).
--   * Las ciudades de gira no traen fechas ni teatro en la fuente: start_date, end_date y theater_id quedan NULL.
--   * Las fechas de la gira (tours) abarcan la temporada de CDMX. La sede de CDMX es la parada 1 de la gira.
--   * Idioma 'es'. Compañías, precios y ticket_url no vienen en la fuente.
-- Idempotente: no duplica teatros, giras ni producciones ya existentes.

-- 1) Teatros de la fuente que no estaban en el seed de teatros.
INSERT INTO "theaters" ("name", "city", "country", "is_alternative_venue", "timezone")
SELECT v.name, v.city, v.country, v.is_alternative_venue, v.timezone
FROM (VALUES
    ('Nuevo Teatro Libanés', 'Ciudad de México', 'México', FALSE, 'America/Mexico_City'),
    ('Teatro Renacimiento', 'Ciudad de México', 'México', FALSE, 'America/Mexico_City'),
    ('Teatro Jorge Negrete', 'Ciudad de México', 'México', FALSE, 'America/Mexico_City')
) AS v(name, city, country, is_alternative_venue, timezone)
WHERE NOT EXISTS (SELECT 1 FROM "theaters" t WHERE t."name" = v.name AND t."city" = v.city);

-- 2) Giras (una por obra con ciudades visitadas).
INSERT INTO "tours" ("play_id", "name", "start_date", "end_date")
SELECT p."id", v.tour_name, v.start_date, v.end_date
FROM (VALUES
    ('Siete veces adiós', 'Gira nacional 2026', DATE '2026-01-01', DATE '2026-12-31'),
    ('Mentiras, el Musical', 'Gira nacional 2026', DATE '2026-01-01', DATE '2026-12-31'),
    ('Mentidrags', 'Gira nacional 2026', DATE '2026-01-01', DATE '2026-12-31'),
    ('Prima Facie', 'Gira nacional 2026', DATE '2026-01-01', DATE '2026-04-30'),
    ('Equus', 'Gira nacional 2026', DATE '2026-01-01', DATE '2026-04-30'),
    ('Django con la soga al cuello', 'Gira nacional 2026', DATE '2026-02-01', DATE '2026-04-30'),
    ('Yo soy mi propia esposa', 'Gira nacional 2026', DATE '2026-01-01', DATE '2026-05-31'),
    ('Puras cosas maravillosas', 'Gira nacional 2026', DATE '2026-02-01', DATE '2026-06-30'),
    ('El método Grönholm', 'Gira nacional 2026', DATE '2026-03-01', DATE '2026-06-30'),
    ('Los monólogos de la vagina', 'Gira nacional 2026', DATE '2026-01-01', DATE '2026-12-31'),
    ('El juego que todos jugamos', 'Gira nacional 2026', DATE '2026-01-01', DATE '2026-05-31'),
    ('Como quieras... ¡Perro ámame!', 'Gira nacional 2026', DATE '2026-01-01', DATE '2026-08-31'),
    ('Las Leonas', 'Gira nacional 2026', DATE '2026-01-01', DATE '2026-04-30'),
    ('Busco al hombre de mi vida, marido ya tuve', 'Gira nacional 2026', DATE '2026-01-01', DATE '2026-08-31')
) AS v(play_title, tour_name, start_date, end_date)
JOIN "plays" p ON p."title_es" = v.play_title
WHERE NOT EXISTS (SELECT 1 FROM "tours" t WHERE t."play_id" = p."id" AND t."name" = v.tour_name);

-- 3) Temporadas en Ciudad de México.
INSERT INTO "productions" ("play_id", "country", "city", "theater_id", "start_date", "end_date", "language", "tour_id", "tour_order")
SELECT p."id", 'México', 'Ciudad de México', th."id", v.start_date, v.end_date, 'es', tr."id", CASE WHEN tr."id" IS NULL THEN NULL ELSE 1 END
FROM (VALUES
    ('Matilda, El Musical', 'Centro Cultural Teatro I', DATE '2026-03-01', DATE '2026-06-30'),
    ('El Rey León', 'Teatro Telcel', DATE '2026-01-01', DATE '2026-12-31'),
    ('El Fantasma de la Ópera', 'Teatro de los Insurgentes', DATE '2026-01-01', DATE '2026-05-31'),
    ('Urinetown: El Musical', 'Teatro Milán', DATE '2026-02-01', DATE '2026-04-30'),
    ('Ride the Cyclone', 'Foro Lucerna', DATE '2026-04-01', DATE '2026-06-30'),
    ('Siete veces adiós', 'Teatro Ramiro Jiménez', DATE '2026-01-01', DATE '2026-12-31'),
    ('Mentiras, el Musical', 'Teatro Aldama', DATE '2026-01-01', DATE '2026-12-31'),
    ('Mentidrags', 'Teatro Aldama', DATE '2026-01-01', DATE '2026-12-31'),
    ('Asesinato para dos', 'Teatro Xola Julio Prieto', DATE '2026-01-01', DATE '2026-03-31'),
    ('Carrie, el Musical', 'Teatro Hidalgo', DATE '2026-05-01', DATE '2026-07-31'),
    ('Buena Vista Social Club, El Musical', 'Teatro de los Insurgentes', DATE '2026-06-01', DATE '2026-12-31'),
    ('Nuestra Isla (Islander the Musical)', 'Foro Lucerna', DATE '2026-03-01', DATE '2026-05-31'),
    ('Prima Facie', 'Teatro Helénico', DATE '2026-01-01', DATE '2026-04-30'),
    ('Ángeles en América', 'Teatro Juan Ruiz de Alarcón', DATE '2026-02-01', DATE '2026-05-31'),
    ('La niña, la barca y el canario', 'Teatro Galeón Abraham Oceransky', DATE '2026-01-01', DATE '2026-03-31'),
    ('Equus', 'Teatro Milán', DATE '2026-01-01', DATE '2026-04-30'),
    ('Anatomía de un suicidio', 'Teatro Helénico', DATE '2026-02-01', DATE '2026-04-30'),
    ('La danza que sueña la tortuga', 'Teatro del Bosque Julio Castillo', DATE '2026-01-01', DATE '2026-03-31'),
    ('Django con la soga al cuello', 'Teatro Juan Ruiz de Alarcón', DATE '2026-02-01', DATE '2026-04-30'),
    ('El peso de las hormigas', 'Foro La Gruta', DATE '2026-03-01', DATE '2026-05-31'),
    ('Dani y el profundo mar azul', 'Foro Shakespeare', DATE '2026-04-01', DATE '2026-06-30'),
    ('Vértebra', 'El Milagro (Teatro El Milagro)', DATE '2026-02-01', DATE '2026-04-30'),
    ('La visita del ángel', 'Teatro Santa Catarina', DATE '2026-03-01', DATE '2026-05-31'),
    ('La cumbia del pantano', 'Foro Sor Juana Inés de la Cruz', DATE '2026-01-01', DATE '2026-03-31'),
    ('Yo soy mi propia esposa', 'Foro Lucerna', DATE '2026-01-01', DATE '2026-05-31'),
    ('Puras cosas maravillosas', 'Teatro Fernando Soler', DATE '2026-02-01', DATE '2026-06-30'),
    ('El método Grönholm', 'Teatro Libanés', DATE '2026-03-01', DATE '2026-06-30'),
    ('Los monólogos de la vagina', 'Nuevo Teatro Libanés', DATE '2026-01-01', DATE '2026-12-31'),
    ('El juego que todos jugamos', 'Teatro Xola Julio Prieto', DATE '2026-01-01', DATE '2026-05-31'),
    ('Como quieras... ¡Perro ámame!', 'Teatro Renacimiento', DATE '2026-01-01', DATE '2026-08-31'),
    ('Misantropías', 'Teatro Juan Ruiz de Alarcón', DATE '2026-04-01', DATE '2026-06-30'),
    ('El diccionario', 'Teatro Helénico', DATE '2026-02-01', DATE '2026-04-30'),
    ('Rose', 'Foro Lucerna', DATE '2026-05-01', DATE '2026-07-31'),
    ('Electra (Proyecto Espiral: Capítulo III)', 'Teatro Galeón Abraham Oceransky', DATE '2026-03-01', DATE '2026-05-31'),
    ('Dios le guarde su hora', 'Foro La Gruta', DATE '2026-06-01', DATE '2026-08-31'),
    ('La casa de Bernarda Alba', 'Teatro de la Ciudad Esperanza Iris', DATE '2026-02-01', DATE '2026-05-31'),
    ('El zoológico de cristal', 'Teatro Helénico', DATE '2026-04-01', DATE '2026-06-30'),
    ('Las Leonas', 'Teatro Jorge Negrete', DATE '2026-01-01', DATE '2026-04-30'),
    ('La Nota', 'Teatro Libanés', DATE '2026-03-01', DATE '2026-06-30'),
    ('Un mundo después del mundo', 'Teatro Orientación Luisa Josefina Hernández', DATE '2026-05-01', DATE '2026-07-31'),
    ('Bichofue', 'Foro A Poco No', DATE '2026-04-01', DATE '2026-06-30'),
    ('El mar enamorado', 'Teatro El Granero Xavier Rojas', DATE '2026-06-01', DATE '2026-08-31'),
    ('Monólogos de la lonja', 'El Vicio Teatro Bar', DATE '2026-02-01', DATE '2026-05-31'),
    ('Eurídice, según Eurídice', 'La Capilla (Teatro La Capilla)', DATE '2026-03-01', DATE '2026-05-31'),
    ('Labio de liebre', 'Teatro del Bosque Julio Castillo', DATE '2026-05-01', DATE '2026-07-31'),
    ('Busco al hombre de mi vida, marido ya tuve', 'Teatro San Rafael', DATE '2026-01-01', DATE '2026-08-31')
) AS v(play_title, theater_name, start_date, end_date)
JOIN "plays" p ON p."title_es" = v.play_title
JOIN "theaters" th ON th."name" = v.theater_name AND th."city" = 'Ciudad de México'
LEFT JOIN "tours" tr ON tr."play_id" = p."id" AND tr."name" = 'Gira nacional 2026'
WHERE NOT EXISTS (
    SELECT 1 FROM "productions" x
    WHERE x."play_id" = p."id" AND x."city" = 'Ciudad de México' AND x."theater_id" = th."id" AND x."start_date" = v.start_date
);

-- 4) Paradas de gira fuera de Ciudad de México.
INSERT INTO "productions" ("play_id", "country", "city", "language", "tour_id", "tour_order")
SELECT p."id", 'México', v.city, 'es', tr."id", v.tour_order
FROM (VALUES
    ('Siete veces adiós', 'Guadalajara', 2),
    ('Siete veces adiós', 'Monterrey', 3),
    ('Siete veces adiós', 'Puebla', 4),
    ('Siete veces adiós', 'Querétaro', 5),
    ('Siete veces adiós', 'León', 6),
    ('Siete veces adiós', 'Mérida', 7),
    ('Siete veces adiós', 'Tijuana', 8),
    ('Mentiras, el Musical', 'Guadalajara', 2),
    ('Mentiras, el Musical', 'Monterrey', 3),
    ('Mentiras, el Musical', 'Puebla', 4),
    ('Mentiras, el Musical', 'Tijuana', 5),
    ('Mentiras, el Musical', 'Mexicali', 6),
    ('Mentiras, el Musical', 'León', 7),
    ('Mentiras, el Musical', 'Querétaro', 8),
    ('Mentidrags', 'Guadalajara', 2),
    ('Mentidrags', 'Monterrey', 3),
    ('Mentidrags', 'Mérida', 4),
    ('Mentidrags', 'Cancún', 5),
    ('Mentidrags', 'Tijuana', 6),
    ('Mentidrags', 'Puebla', 7),
    ('Prima Facie', 'Guadalajara', 2),
    ('Prima Facie', 'Monterrey', 3),
    ('Prima Facie', 'Querétaro', 4),
    ('Prima Facie', 'Puebla', 5),
    ('Equus', 'Guadalajara', 2),
    ('Equus', 'Monterrey', 3),
    ('Django con la soga al cuello', 'Guanajuato', 2),
    ('Django con la soga al cuello', 'Guadalajara', 3),
    ('Yo soy mi propia esposa', 'Guadalajara', 2),
    ('Yo soy mi propia esposa', 'Monterrey', 3),
    ('Yo soy mi propia esposa', 'Mérida', 4),
    ('Puras cosas maravillosas', 'Querétaro', 2),
    ('Puras cosas maravillosas', 'León', 3),
    ('Puras cosas maravillosas', 'San Luis Potosí', 4),
    ('Puras cosas maravillosas', 'Aguascalientes', 5),
    ('Puras cosas maravillosas', 'Guadalajara', 6),
    ('Puras cosas maravillosas', 'Monterrey', 7),
    ('El método Grönholm', 'Puebla', 2),
    ('El método Grönholm', 'Querétaro', 3),
    ('El método Grönholm', 'Toluca', 4),
    ('Los monólogos de la vagina', 'Monterrey', 2),
    ('Los monólogos de la vagina', 'Guadalajara', 3),
    ('Los monólogos de la vagina', 'Tijuana', 4),
    ('Los monólogos de la vagina', 'Puebla', 5),
    ('Los monólogos de la vagina', 'León', 6),
    ('Los monólogos de la vagina', 'Mérida', 7),
    ('Los monólogos de la vagina', 'Veracruz', 8),
    ('El juego que todos jugamos', 'Toluca', 2),
    ('El juego que todos jugamos', 'Puebla', 3),
    ('El juego que todos jugamos', 'Querétaro', 4),
    ('El juego que todos jugamos', 'Cuernavaca', 5),
    ('Como quieras... ¡Perro ámame!', 'Monterrey', 2),
    ('Como quieras... ¡Perro ámame!', 'Guadalajara', 3),
    ('Como quieras... ¡Perro ámame!', 'Puebla', 4),
    ('Como quieras... ¡Perro ámame!', 'Pachuca', 5),
    ('Las Leonas', 'Monterrey', 2),
    ('Las Leonas', 'Guadalajara', 3),
    ('Las Leonas', 'Tijuana', 4),
    ('Las Leonas', 'Mexicali', 5),
    ('Las Leonas', 'León', 6),
    ('Las Leonas', 'Puebla', 7),
    ('Las Leonas', 'Mérida', 8),
    ('Las Leonas', 'Cancún', 9),
    ('Busco al hombre de mi vida, marido ya tuve', 'Monterrey', 2),
    ('Busco al hombre de mi vida, marido ya tuve', 'Guadalajara', 3),
    ('Busco al hombre de mi vida, marido ya tuve', 'Puebla', 4),
    ('Busco al hombre de mi vida, marido ya tuve', 'Querétaro', 5),
    ('Busco al hombre de mi vida, marido ya tuve', 'Mérida', 6),
    ('Busco al hombre de mi vida, marido ya tuve', 'León', 7)
) AS v(play_title, city, tour_order)
JOIN "plays" p ON p."title_es" = v.play_title
JOIN "tours" tr ON tr."play_id" = p."id" AND tr."name" = 'Gira nacional 2026'
WHERE NOT EXISTS (
    SELECT 1 FROM "productions" x WHERE x."tour_id" = tr."id" AND x."city" = v.city
);
