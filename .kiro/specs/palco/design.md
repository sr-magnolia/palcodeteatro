# Palco — Diseño técnico

## Resumen de arquitectura

Palco es una aplicación Next.js con TypeScript, desplegada en AWS Amplify. El frontend y el backend coexisten en el mismo repositorio. Las API Routes de Next.js actúan como el backend serverless; Prisma ORM gestiona el acceso a PostgreSQL (Aurora Serverless v2); Amazon Cognito maneja la autenticación; S3 almacena los archivos estáticos.

```
Browser / Mobile
      │
      ▼
AWS Amplify Hosting (CDN)
      │
      ├── Next.js App (SSR / RSC)
      │       └── /app/api/**   ──► Lambda functions
      │
      ├── Amazon Cognito         (autenticación)
      ├── Aurora Serverless v2   (PostgreSQL vía Prisma)
      └── S3 + Amplify Storage   (imágenes, tarjetas)
```

---

## Modelo de datos

### Entidades principales

```
obras (plays)
  id, title_es, title_en, synopsis_es, synopsis_en,
  genre, origin_country, premiere_year, created_at

producciones (productions)
  id, play_id → plays, company_id → companies,
  country, city, theater_id → theaters,
  start_date, end_date, language, created_at

teatros (theaters)
  id, name, city, country, is_alternative_venue

compañías (companies)
  id, name, country, verified

personas (people)
  id, name, role (enum: actor | director | playwright | designer)

production_people
  production_id, person_id, character_name, role_in_production

usuarios (users)
  id, cognito_sub, email, display_name,
  origin_country, ui_language, review_language,
  allow_actor_tracking (bool, default false),
  created_at

user_roles
  user_id, role (enum: spectator | actor | producer | admin),
  verified_at, verified_by

funciones_vistas (diary_entries)
  id, user_id, production_id,
  seen_at (date), seen_country, seen_city,
  theater_id, seat_section, seat_row, seat_number,
  private_note, created_at

reseñas (reviews)
  id, user_id, production_id, diary_entry_id (nullable),
  overall_score (numeric 0.5–5, nullable),
  review_text (text, nullable),
  review_language (enum: es | en),
  has_spoiler (bool),
  template_role (enum: spectator | artist | producer | null),
  region_tag (enum: mx | us | intl),
  created_at

review_categories
  id, review_id, category (enum: text | performance | direction |
    scenography | costume | lighting | sound),
  score (smallint 1–5, nullable)   -- NULL = "no opino"

review_likes
  user_id, review_id, created_at

review_comments
  id, user_id, review_id, body, created_at

review_replies           -- respuestas de artista/productor
  id, review_id, responder_user_id, body, created_at

listas (lists)
  id, user_id, name, region_filter (nullable),
  is_wishlist (bool), created_at

list_items
  list_id, production_id, added_at

seguimiento (follows)
  follower_id, followee_id, created_at

juegos_identidad (identity_games)
  id, user_id,
  dream_role_production_id (→ productions), dream_role_character,
  thousand_times_production_id (→ productions), thousand_times_updated_at,
  would_live_in_production_id (→ productions), would_live_protagonist (bool, nullable),
  updated_at

thousand_times_history
  user_id, production_id, chosen_at

kill_spare_rounds
  id, user_id, played_at

kill_spare_votes
  round_id, production_id, vote (enum: kill | spare)

preguntas_del_dia (daily_questions)
  id, question_es, question_en, play_date, options (jsonb)

respuestas_diarias (daily_answers)
  user_id, question_id, answer, created_at

rachas (streaks)
  user_id, current_streak (int), last_activity_week (date)

insignias (badges)
  id, slug, name_es, name_en, icon

user_badges
  user_id, badge_id, earned_at

dinámicas (engagement_dynamics)
  id, company_id, production_id, type (enum),
  title, description, conditions (jsonb),
  starts_at, ends_at, approved_by, status (enum: pending | active | paused | ended)

dynamic_completions
  user_id, dynamic_id, completed_at

tarjetas (share_cards)
  id, user_id, card_type (enum: wrapped | playbill | game_result | badge),
  metadata (jsonb), s3_key, generated_at

coleccion_playbills (playbill_collection)
  id, user_id, production_id, diary_entry_id,
  signed_by_person_id (→ people, nullable),
  signed_at (date, nullable), s3_key (nullable)

reconocimientos (artist_recognitions)
  id, actor_user_id, fan_user_id, type (enum: public_thanks | badge | dm),
  message (nullable), sent_at
```

---

## Capas de la aplicación

### Routing (Next.js App Router)

```
app/
  (public)/
    page.tsx                    — Inicio (personalizado por región)
    catalogo/
      page.tsx                  — Búsqueda y filtros
      [playId]/
        page.tsx                — Ficha de obra
    producciones/
      [productionId]/
        page.tsx                — Ficha de producción (reseñas, radar, elenco)
    cartelera/
      page.tsx                  — En cartelera (México / Broadway / Resto)
    de-viaje/
      page.tsx                  — Obras en cartelera fuera del país del usuario
  (auth)/
    login/page.tsx
    registro/page.tsx
    onboarding/
      idioma/page.tsx
      gustos/page.tsx
      historial/page.tsx
      sugerencias/page.tsx
  (app)/
    perfil/
      [username]/page.tsx       — Perfil público
      editar/page.tsx
      ajustes/page.tsx
    diario/
      page.tsx                  — Log de funciones vistas
      nueva/page.tsx
    listas/
      page.tsx
      [listId]/page.tsx
    identidad/
      page.tsx                  — Hub de juegos de identidad teatral
      reparto/page.tsx
      mil-veces/page.tsx
      vivir-en/page.tsx
      elimina-una/page.tsx
      pasaporte/page.tsx
    feed/page.tsx
    buscar/page.tsx
  (actor)/
    panel-audiencia/page.tsx
    muro-resenas/page.tsx
  (productor)/
    dashboard/[productionId]/page.tsx
    dinamicas/page.tsx
    nueva-produccion/page.tsx
  (admin)/
    catalogo/page.tsx
    usuarios/page.tsx
    moderacion/page.tsx
    metricas/page.tsx
  api/
    auth/[...nextauth]/route.ts
    plays/route.ts, [id]/route.ts
    productions/route.ts, [id]/route.ts
    reviews/route.ts, [id]/route.ts
    reviews/[id]/like/route.ts
    reviews/[id]/reply/route.ts
    diary/route.ts, [id]/route.ts
    lists/route.ts, [id]/route.ts
    follows/route.ts
    games/identity/route.ts
    games/kill-spare/route.ts
    daily-question/route.ts
    badges/route.ts
    dynamics/route.ts, [id]/route.ts
    cards/generate/route.ts
    admin/verify-role/route.ts
    admin/moderate/route.ts
    search/route.ts
    recommendations/route.ts
```

### Autenticación y autorización

- **Amazon Cognito** gestiona usuarios y grupos de roles.
- Grupos de Cognito: `spectator`, `actor`, `producer`, `admin`.
- Cada API Route verifica el grupo del token JWT antes de exponer el endpoint.
- El flujo de verificación de Actor/Productor: el usuario solicita el rol → admin aprueba desde el panel → se asigna el grupo en Cognito y se actualiza `user_roles`.

### Internacionalización

- **next-intl** con archivos `/messages/es.json` y `/messages/en.json`.
- El locale activo se guarda en `users.ui_language` y en una cookie de sesión.
- Los usuarios no autenticados reciben el locale del header `Accept-Language`.
- Las plantillas de reseña por rol se definen en ambos archivos de mensajes.

### Generación de tarjetas compartibles

- El endpoint `POST /api/cards/generate` recibe `{ card_type, metadata }`.
- Genera la imagen en el servidor usando **Satori** (SVG → PNG) con los datos del usuario.
- Sube el PNG a S3 y devuelve la URL pública.
- Formatos generados: 1080×1920 px (9:16) y 1080×1080 px (1:1).
- El QR al perfil público se genera con la librería `qrcode`.

### Cálculo de promedios de categoría

- Los promedios se calculan en la API excluyendo `review_categories.score = NULL`.
- Si una categoría tiene menos de 3 valoraciones, el frontend muestra "pocos datos aún" en lugar de la gráfica de radar.
- La gráfica de radar se renderiza con **Recharts** o **Chart.js** en el cliente.

### Motor de recomendaciones (v1)

- Se ejecuta como una API Route bajo demanda (`GET /api/recommendations`).
- Cruza: géneros de las obras valoradas ≥ 3,5 estrellas, compañías seguidas, región activa del usuario y datos de juegos de identidad (dream_role, thousand_times, would_live_in).
- Para "afinidad teatral alta" entre usuarios: coincidencia en ≥ 2 de los tres juegos de elección.

---

## Diseño visual

- **Paleta:** fondo oscuro (#0D0D0D o similar), acento dorado (#C9A84C) o granate (#8B1A1A).
- **Tipografía:** serif para títulos (ej. Playfair Display), sans-serif para cuerpo (ej. Inter).
- **Cards de obra:** imagen de producción, título, valoración media, etiqueta de región.
- **Responsive:** mobile-first. La experiencia móvil es la prioridad.
- **Microinteracciones:** animación al registrar una función vista y al dar like a una reseña.

---

## Consideraciones de seguridad

- Las API Routes validan el token Cognito en cada request; no confían en el estado del cliente.
- El campo `allow_actor_tracking` es opt-in y `false` por defecto; las consultas del panel de actor aplican este filtro en la capa de base de datos.
- Las URLs de S3 para archivos privados (playbills no compartidos) se sirven con URLs pre-firmadas de corta duración.
- Los inputs de búsqueda y texto libre pasan por Prisma parametrizado; no se construyen queries con interpolación directa.
- Las exportaciones CSV del productor solo incluyen datos agregados o anonimizados; no exponen emails ni datos personales de espectadores.
