-- Seed de obras (plays): producciones de teatro en EE. UU. y Reino Unido 2026
-- El documento fuente está en inglés: title_es y title_en reciben el mismo título original,
-- synopsis_en recibe la sinopsis y synopsis_es queda NULL.
-- Idempotente: omite filas cuyo (title_en) ya exista en "plays".
INSERT INTO "plays" ("title_es", "title_en", "synopsis_en", "genre", "origin_country", "premiere_year")
SELECT v.title, v.title, v.synopsis_en, v.genre, v.origin_country, v.premiere_year
FROM (VALUES
    ('Schmigadoon!', 'Based on the hit TV series, a couple takes a backpacking trip to mend their relationship and magically discovers a town trapped in a Golden Age Broadway musical.', 'Musical / Comedy', 'United States', 2026),
    ('The Lost Boys, A New Musical', 'Based on the 1987 film, two brothers move to a California coastal town only to discover it is a haven for vampires.', 'Musical / Horror-Comedy', 'United States', 2026),
    ('Liberation', 'Bess Wohl''s play follows a group of women in 1970s Ohio gathering in a consciousness-raising group to spark a personal and political revolution.', 'Drama', 'United States', 2025),
    ('Death of a Salesman', 'Joe Mantello''s acclaimed 2026 Broadway revival of Arthur Miller''s classic tragedy about aging traveling salesman Willy Loman and his family.', 'Drama / Revival', 'United States', 1949),
    ('Ragtime', 'Ahrens and Flaherty''s sweeping musical following three interconnected families—an African American pianist, a wealthy white family, and a Jewish immigrant—in early 20th-century America.', 'Musical / Drama', 'United States', 1998),
    ('Cats: The Jellicle Ball', 'A vibrant ballroom-culture reimagining of Andrew Lloyd Webber''s classic musical, bringing the Jellicle cats into the world of NYC drag and voguing.', 'Musical / Revival', 'United Kingdom', 1981),
    ('Giant', 'Mark Rosenblatt''s drama exploring a real-life scandal that threatened the legacy of beloved children''s author Roald Dahl.', 'Drama / Biographical', 'United Kingdom', 2024),
    ('Oedipus', 'Robert Icke''s modern, high-tension adaptation of Sophocles'' tragedy reimagined as a gripping election-night political thriller.', 'Tragedy / Adaptation', 'Greece', -429),
    ('Becky Shaw', 'Gina Gionfriddo''s razor-sharp dark comedy about a blind date arranged by a newlywed couple that spirals spectacularly out of control.', 'Dark Comedy', 'United States', 2008),
    ('Fallen Angels', 'Noël Coward''s sparkling comedy of manners following two married best friends who get tipsy while awaiting the return of a former lover.', 'Comedy / Revival', 'United Kingdom', 1925),
    ('Two Strangers (Carry a Cake Across New York)', 'An upbeat British-American romantic comedy musical about a naive Brit and a cynical New Yorker forced to spend a chaotic wedding weekend together.', 'Musical / Romantic Comedy', 'United Kingdom', 2023),
    ('Titanique', 'A hilarious parody musical that reimagines the story of Titanic through the iconic catalog of Céline Dion.', 'Musical / Parody', 'United States', 2022),
    ('The Balusters', 'A contemporary drama examining family secrets, community politics, and generational conflict.', 'Drama', 'United States', 2026),
    ('Little Bear Ridge Road', 'A poignant dark comedy about an aunt and nephew reconnecting in an isolated Idaho town during the pandemic.', 'Drama / Dark Comedy', 'United States', 2024),
    ('Marjorie Prime', 'Jordan Harrison''s thought-provoking play about an aging woman whose family hires an AI companion resembling her late husband.', 'Drama / Sci-Fi', 'United States', 2014),
    ('Joe Turner''s Come and Gone', 'August Wilson''s celebrated drama set in a 1911 Pittsburgh boardinghouse populated by Black Americans searching for lost family and identity.', 'Drama / Revival', 'United States', 1986),
    ('Chess', 'A high-stakes Cold War musical about a love triangle between two rival chess grandmasters and a fiercely independent woman.', 'Musical / Drama', 'United Kingdom', 1984),
    ('Richard O''Brien''s The Rocky Horror Show', 'The iconic sci-fi rock musical following a newly engaged couple stranded at the castle of eccentric alien scientist Dr. Frank-N-Furter.', 'Musical / Comedy-Horror', 'United Kingdom', 1973),
    ('Mamma Mia!', 'A sun-drenched jukebox musical built around ABBA''s hits, following a young bride-to-be trying to discover which of three men is her father.', 'Musical / Jukebox', 'United Kingdom', 1999),
    ('The Queen of Versailles', 'A musical adaptation of the documentary following billionaire Jackie Siegel as she attempts to build the largest private home in America.', 'Musical / Comedy-Drama', 'United States', 2024),
    ('Dog Day Afternoon', 'A gripping stage adaptation of the infamous 1972 Brooklyn bank heist that turned into a media circus.', 'Drama / Thriller', 'United States', 2026),
    ('The Fear of 13', 'A dramatic adaptation of the true story of Nick Yarris, a death row inmate who petitioned the court to be executed after 22 years.', 'Drama / Biographical', 'United Kingdom', 2024),
    ('Bug', 'Tracy Letts'' psychological thriller about a lonely waitress and a paranoid drifter trapped in a motel room descending into delusion.', 'Thriller / Drama', 'United States', 1996),
    ('Proof', 'David Auburn''s Pulitzer-winning drama about a brilliant young woman grappling with her late mathematician father''s legacy and mental illness.', 'Drama / Revival', 'United States', 2000),
    ('Beaches', 'A heartfelt musical adaptation tracing the lifelong, complex friendship between two women from wildly different backgrounds.', 'Musical / Drama', 'United States', 2014),
    ('Paddington The Musical', 'The beloved bear from Peru arrives in London and wins over the Brown family in a joyful, heartwarming West End musical.', 'Musical / Family', 'United Kingdom', 2025),
    ('Punch', 'James Graham''s gripping drama based on the true story of Jacob Dunne, whose impulsive mistake leads to an unexpected path toward restorative justice.', 'Drama', 'United Kingdom', 2024),
    ('All My Sons', 'Ivo van Hove''s stark revival of Arthur Miller''s tragedy about a wartime manufacturer whose terrible secret destroys his family.', 'Drama / Revival', 'United States', 1947),
    ('Kenrex', 'Jack Holden and Ed Stambollouian''s thrilling true-crime solo play about the small Missouri town that took justice into its own hands.', 'Drama / Thriller', 'United Kingdom', 2024),
    ('Oh, Mary!', 'Cole Escola''s wildly irreverent dark comedy imagining Mary Todd Lincoln as a frustrated cabaret performer dreaming of escape.', 'Comedy / Satire', 'United States', 2024),
    ('Into the Woods', 'Jordan Fein''s acclaimed London revival of Stephen Sondheim''s fairy-tale musical exploring the dark consequences of getting what you wish for.', 'Musical / Revival', 'United States', 1987),
    ('Evita', 'Andrew Lloyd Webber and Tim Rice''s iconic musical chronicling the meteoric rise and fall of Argentina''s Eva Perón.', 'Musical / Biographical', 'United Kingdom', 1978),
    ('The Producers', 'Mel Brooks'' uproarious musical comedy about a washed-up producer and an anxious accountant scheming to make millions with a guaranteed Broadway flop.', 'Musical / Comedy', 'United States', 2001),
    ('Stereophonic', 'David Adjmi''s Tony-winning drama set inside a 1976 recording studio as an up-and-coming rock band records an album—and nearly tears itself apart.', 'Drama / Music', 'United States', 2023),
    ('Good Night, Oscar', 'A sharp, poignant play capturing a legendary 1958 late-night TV appearance by brilliant, troubled pianist and wit Oscar Levant.', 'Drama / Biographical', 'United States', 2022),
    ('Arcadia', 'Tom Stoppard''s celebrated play jumping between 1809 and the present day at an English country house, linking mathematics, romance, and literary mystery.', 'Drama / Revival', 'United Kingdom', 1993),
    ('The Seagull', 'Anton Chekhov''s classic tragicomedy about unrequited love, artistic ambition, and generational rivalry at a lakeside estate.', 'Drama / Classic', 'Russia', 1896),
    ('Much Ado About Nothing', 'Shakespeare''s sparkling romantic comedy featuring the sharp-witted sparring of Beatrice and Benedick.', 'Comedy / Classic', 'United Kingdom', 1600),
    ('The Comedy About Spies', 'Mischief Theatre''s slapstick Cold War farce about rogue agents, stolen files, and escalating chaos in 1960s London.', 'Comedy / Farce', 'United Kingdom', 2025),
    ('Every Brilliant Thing', 'A deeply moving, interactive solo show about a person compiling a list of everything worth living for to cheer up their depressed mother.', 'Drama / Solo Show', 'United Kingdom', 2013),
    ('Paranormal Activity', 'A chilling stage adaptation of the hit horror franchise bringing supernatural suspense and illusions live to the West End.', 'Horror / Thriller', 'United States', 2024),
    ('The Great Gatsby - A New Musical', 'A lavish musical adaptation of F. Scott Fitzgerald''s classic Jazz Age novel of obsession, wealth, and the elusive American Dream.', 'Musical / Drama', 'United States', 2023),
    ('Brigadoon', 'Lerner and Loewe''s classic musical fantasy about two American tourists who stumble upon a magical Scottish village that appears only once a century.', 'Musical / Fantasy', 'United States', 1947),
    ('The Unlikely Pilgrimage of Harold Fry', 'A touching musical adaptation of Rachel Joyce''s novel about a retired man who sets out on a spontaneous 600-mile walk across England.', 'Musical / Drama', 'United Kingdom', 2025),
    ('Inter Alia', 'Suzie Miller''s razor-sharp legal drama following a fierce Crown Court judge whose career and family life collide.', 'Drama', 'United Kingdom', 2025),
    ('1536', 'Ava Pickett''s lively, darkly funny historical drama capturing the gossip and anxiety of three women in rural England as Anne Boleyn awaits execution.', 'Historical Drama', 'United Kingdom', 2025),
    ('The Glass Menagerie', 'Tennessee Williams'' poetic memory play about an overbearing Southern mother, her fragile daughter, and her restless son dreaming of escape.', 'Drama / Classic', 'United States', 1944),
    ('American Psycho', 'A stylish musical satire based on Bret Easton Ellis'' novel, set amid the excess and darkness of 1980s Wall Street.', 'Musical / Dark Satire', 'United Kingdom', 2013),
    ('Here We Are', 'Stephen Sondheim''s final musical, inspired by Luis Buñuel films, following a group of wealthy friends trapped at an increasingly surreal dinner party.', 'Musical / Surrealist Comedy', 'United States', 2023),
    ('The Boy at the Back of the Class', 'A heartwarming adaptation of Onjali Q. Raúf''s novel about schoolchildren who rally to help a new classmate who is a Syrian refugee.', 'Family / Drama', 'United Kingdom', 2024)
) AS v(title, synopsis_en, genre, origin_country, premiere_year)
WHERE NOT EXISTS (
    SELECT 1 FROM "plays" p
    WHERE p."title_en" = v.title
);
