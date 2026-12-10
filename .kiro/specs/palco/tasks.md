# Palco — Plan de tareas

## Fase 1 — Fundación del proyecto

- [x] 1. Inicializar el repositorio Next.js con TypeScript y Tailwind CSS
  - `npx create-next-app@latest` con App Router, TypeScript y Tailwind
  - Configurar alias de paths en `tsconfig.json`
  - Añadir ESLint y Prettier con las reglas del proyecto
  - Crear la estructura de directorios `app/`, `components/`, `lib/`, `prisma/`, `messages/`
  - **Criterio:** `npm run dev` arranca sin errores; lint pasa limpio

- [x] 2. Configurar Prisma y el esquema inicial de la base de datos
  - Instalar `prisma` y `@prisma/client`
  - Crear `prisma/schema.prisma` con los modelos: `Play`, `Production`, `Theater`, `Company`, `Person`, `ProductionPerson`
  - Configurar la conexión a PostgreSQL local para desarrollo (`.env` con `DATABASE_URL`)
  - Ejecutar `prisma migrate dev` para crear las tablas
  - Añadir seed básico con 5 obras y 2 producciones por obra
  - **Criterio:** `prisma studio` muestra las tablas con datos de seed

- [ ] 3. Configurar Amazon Cognito y autenticación
  - Crear el User Pool en AWS Amplify con grupos: `spectator`, `actor`, `producer`, `admin`
  - Instalar `aws-amplify` y configurar `lib/amplify.ts`
  - Implementar las páginas `/login` y `/registro` con el flujo email+contraseña
  - Crear el helper `lib/auth.ts` que extrae y valida el token JWT de Cognito en las API Routes
  - **Criterio:** un usuario puede registrarse, iniciar sesión y el token válido es verificable en una API Route protegida

- [ ] 4. Configurar next-intl para internacionalización ES/EN
  - Instalar `next-intl`
  - Crear `/messages/es.json` y `/messages/en.json` con las claves base de navegación y UI
  - Configurar el middleware de next-intl para detectar locale por cookie y `Accept-Language`
  - Crear el componente `LanguageSwitcher` en la barra de navegación
  - **Criterio:** cambiar el idioma en la UI conmuta los textos de navegación sin recargar la sesión

- [ ] 5. Implementar el layout base y el sistema de diseño
  - Crear el layout principal con barra de navegación (logo, búsqueda, idioma, menú de usuario)
  - Definir las variables de color (dorado, granate, fondos oscuros) en `tailwind.config.ts`
  - Crear los componentes base: `Button`, `Card`, `Badge`, `StarRating`, `RegionTag`
  - Implementar el layout responsive mobile-first
  - **Criterio:** las páginas de inicio y login se ven correctamente en 375 px y 1280 px

---

## Fase 2 — Catálogo

- [ ] 6. Modelos de base de datos: obra, producción, teatro, compañía, persona
  - Extender `prisma/schema.prisma` con todos los campos del diseño (campos bilingües, géneros, etc.)
  - Crear la migración y actualizar el seed con datos representativos (3 obras con producciones en México, Broadway y West End)
  - **Criterio:** las relaciones `Play → Production → Theater` son consultables con Prisma

- [ ] 7. API de obras y producciones
  - `GET /api/plays` con filtros: género, país, ciudad, compañía, idioma, valoración media
  - `GET /api/plays/[id]` — detalle de obra con sus producciones
  - `GET /api/productions/[id]` — detalle de producción con elenco, valoraciones y reseñas
  - `POST /api/plays` y `PUT /api/plays/[id]` — solo rol `admin`
  - `POST /api/productions` y `PUT /api/productions/[id]` — admin y productor verificado (con aprobación)
  - **Criterio:** los endpoints devuelven los datos correctos y rechazan con 403 cuando el rol no coincide

- [ ] 8. Páginas del catálogo
  - `/catalogo` — grid de obras con barra de búsqueda y filtros laterales
  - `/catalogo/[playId]` — ficha de obra con lista de producciones, sinopsis y fotos
  - `/producciones/[productionId]` — ficha de producción con elenco, próximas funciones y sección de reseñas
  - Los textos de obra se muestran en el idioma activo del usuario; fallback al otro idioma con etiqueta
  - **Criterio:** un usuario puede navegar desde el catálogo hasta la ficha de producción y ver el elenco

- [ ] 9. Secciones editoriales y pestaña "En cartelera"
  - Crear el componente `RegionTabs` con pestañas: México / Broadway / Resto del mundo
  - Implementar `GET /api/productions?region=mx|us|intl&status=active`
  - Página `/cartelera` con las tres vistas
  - **Criterio:** las obras activas se filtran correctamente por región

---

## Fase 3 — Diario y reseñas

- [ ] 10. Modelos de base de datos: diary_entries, reviews, review_categories
  - Añadir los modelos a `prisma/schema.prisma`
  - Crear la migración
  - **Criterio:** se puede insertar una entrada de diario con categorías de reseña vía Prisma

- [ ] 11. API del diario teatral
  - `POST /api/diary` — registrar función vista (producción, fecha, país, ciudad, teatro, sala, nota privada)
  - `GET /api/diary` — log del usuario autenticado, paginado
  - `PUT /api/diary/[id]` y `DELETE /api/diary/[id]`
  - Validación: el usuario debe estar autenticado; `production_id` debe existir
  - **Criterio:** un usuario puede registrar y recuperar sus funciones vistas

- [ ] 12. API de reseñas
  - `POST /api/reviews` — crear reseña con valoración general, categorías (nullable), texto libre, idioma, spoiler-tag
  - `GET /api/reviews?productionId=X&language=es|en` — reseñas de una producción filtradas por idioma
  - `PUT /api/reviews/[id]` y `DELETE /api/reviews/[id]` — solo el autor
  - `POST /api/reviews/[id]/like` — like/unlike
  - **Criterio:** las categorías con `score = NULL` no afectan el promedio de la comunidad

- [ ] 13. Formulario de nueva reseña
  - Componente `ReviewForm` con: selector de estrellas general, siete categorías con opción "no opino", campo de texto con spoiler-toggle, selector de idioma de la reseña, plantillas por rol (opcional)
  - Las plantillas de reseña se muestran en el idioma activo de la sesión (next-intl)
  - **Criterio:** el formulario puede enviarse solo con categorías, solo con texto, o con ambos

- [ ] 14. Gráfica de radar en la ficha de producción
  - Componente `RadarChart` usando Recharts con los 7 promedios por categoría
  - Si una categoría tiene menos de 3 valoraciones, mostrar "pocos datos aún"
  - Filtro de idioma de reseñas (ES / EN / Todas) en la página de producción
  - Etiqueta de región (🇲🇽 · 🇺🇸 · 🌍) en cada card de reseña
  - **Criterio:** la gráfica aparece con datos reales de la base de datos y respeta el umbral de 3 valoraciones

---

## Fase 4 — Perfil y red social

- [ ] 15. Modelos de base de datos: users, user_roles, follows, lists, list_items
  - Extender el modelo `User` con `origin_country`, `ui_language`, `review_language`, `allow_actor_tracking`
  - Añadir `user_roles`, `follows`, `lists`, `list_items`
  - **Criterio:** las relaciones Many-to-Many de roles y follows son consultables

- [ ] 16. Perfil de usuario
  - Página `/perfil/[username]` con: funciones vistas, valoración media, reseñas destacadas, listas, wishlist, estadísticas (por país/ciudad, géneros, compañías)
  - Indicador de progreso hasta 5 funciones registradas
  - Botón de "Seguir" para otros usuarios
  - **Criterio:** el perfil propio y el perfil público de otro usuario muestran los datos correctos

- [ ] 17. Listas personalizadas y wishlist
  - `POST /api/lists`, `PUT /api/lists/[id]`, `DELETE /api/lists/[id]`
  - `POST /api/lists/[id]/items`, `DELETE /api/lists/[id]/items/[productionId]`
  - Página `/listas` y `/listas/[listId]`
  - La wishlist es una lista especial (`is_wishlist = true`) organizable por región
  - **Criterio:** un usuario puede crear una lista, agregar producciones y visualizarla

- [ ] 18. Feed de actividad social
  - `GET /api/feed` — actividad reciente de usuarios seguidos (funciones vistas, reseñas nuevas, listas creadas)
  - Página `/feed`
  - **Criterio:** el feed muestra solo actividad de usuarios que el usuario autenticado sigue

---

## Fase 5 — Onboarding

- [ ] 19. Flujo de onboarding (5 pasos)
  - Paso 1 `/onboarding/idioma` — selección ES/EN
  - Paso 2 `/onboarding/gustos` — géneros favoritos y región principal
  - Paso 3 `/onboarding/historial` — importación de obras pasadas (modo simplificado)
  - Paso 4 `/onboarding/sugerencias` — 3 obras en cartelera cerca del usuario
  - Paso 5 — redirigir al perfil con indicador de progreso
  - **Criterio:** un usuario nuevo completa el onboarding y su perfil tiene datos precompletados

---

## Fase 6 — Descubrimiento y retención diaria

- [ ] 20. Página de inicio personalizada
  - Obras populares esta semana (por valoraciones y registros de los últimos 7 días)
  - Estrenos próximos (producciones con `start_date` en los próximos 30 días, región del usuario)
  - Actividad de seguidos (últimas reseñas y funciones de los usuarios seguidos)
  - **Criterio:** la página muestra contenido distinto para un usuario mexicano y uno de EE. UU.

- [ ] 21. Sección "De viaje"
  - Página `/de-viaje` — obras en cartelera en ciudades fuera del país del usuario
  - Input de ciudad/país de destino para buscar la cartelera de ese lugar
  - **Criterio:** un usuario mexicano puede consultar qué está en cartelera en Nueva York

- [ ] 22. Retención diaria: On This Day, pregunta del día y racha semanal
  - Modelos `daily_questions`, `daily_answers`, `streaks`
  - `GET /api/diary/on-this-day` — funciones vistas en esta fecha en años anteriores
  - `GET /api/daily-question` y `POST /api/daily-question/[id]/answer`
  - Lógica de racha semanal: se actualiza al registrar cualquier acción; se reinicia si pasa una semana sin actividad
  - Componentes en el perfil: tarjeta "On This Day", pregunta del día, contador de racha
  - **Criterio:** un usuario con 2 años de historial ve la tarjeta "On This Day"; la racha se reinicia correctamente

---

## Fase 7 — Gamificación

- [ ] 23. Modelos de base de datos para juegos de identidad
  - `identity_games`, `thousand_times_history`, `kill_spare_rounds`, `kill_spare_votes`, `badges`, `user_badges`
  - **Criterio:** las relaciones son consultables; los votos de kill/spare se acumulan correctamente

- [ ] 24. Juegos de identidad: Tu reparto ideal, La obra de las mil veces, La obra en la que vivirías
  - API: `POST /api/games/identity` para guardar/actualizar las tres elecciones
  - Lógica de "mil veces": bloquear cambio si han pasado menos de 30 días
  - Página `/identidad` con las tres tarjetas y el formulario de selección (búsqueda en el catálogo)
  - Rankings públicos semanales: personajes más deseados, obras más elegidas
  - **Criterio:** un usuario puede elegir su personaje deseado buscando en el catálogo; el ranking público se actualiza

- [ ] 25. Juego: Elimina una, salva tres
  - `POST /api/games/kill-spare` — genera una ronda con 4 obras ya vistas por el usuario al azar
  - `POST /api/games/kill-spare/[roundId]/vote` — registra el voto de eliminación y los tres de salvación
  - Tabla pública de obras más eliminadas y más salvadas
  - Página `/identidad/elimina-una`
  - **Criterio:** solo se presentan obras que el usuario ya ha visto; la tabla pública refleja los votos acumulados

- [ ] 26. Pasaporte teatral e insignias
  - Lógica de desbloqueo de insignias: verificar las condiciones al guardar un `diary_entry` nuevo
  - Mapa visual interactivo en el perfil (componente con SVG o librería de mapas ligera)
  - Página `/identidad/pasaporte`
  - API `GET /api/badges/[userId]` para leer las insignias del usuario
  - **Criterio:** al registrar la primera función en Nueva York se desbloquea automáticamente "Broadway Debut"

---

## Fase 8 — Tarjetas compartibles

- [ ] 27. Generación de tarjetas con Satori
  - Instalar `satori` y `@resvg/resvg-js`
  - `POST /api/cards/generate` con `{ card_type, metadata }` → genera PNG y sube a S3 → devuelve URL pública
  - Implementar los cuatro tipos: `wrapped`, `playbill`, `game_result`, `badge`
  - Generar en dos formatos: 1080×1920 (9:16) y 1080×1080 (1:1)
  - Incluir logo de Palco y QR al perfil público (librería `qrcode`)
  - **Criterio:** el endpoint devuelve una URL válida de S3 con la imagen renderizada correctamente

- [ ] 28. Resumen anual (Wrapped)
  - Calcular para el usuario: total de funciones, países visitados, género favorito, obra con mejor valoración del año
  - Trigger: disponible bajo demanda desde el perfil (no solo en enero)
  - **Criterio:** la tarjeta Wrapped muestra los datos reales del usuario del año en curso

---

## Fase 9 — Roles especiales: Actor y Productor

- [ ] 29. Flujo de verificación de roles
  - Formulario de solicitud de rol (Actor / Productor) accesible desde ajustes del usuario
  - Panel de admin `/admin/usuarios` para aprobar/rechazar solicitudes
  - Al aprobar: añadir al grupo de Cognito y actualizar `user_roles`
  - **Criterio:** un admin puede aprobar una solicitud y el usuario adquiere acceso inmediato a las rutas del rol

- [ ] 30. Panel del actor
  - Página `/panel-audiencia` — espectadores únicos por producción y ciudad (filtrado por `allow_actor_tracking = true`)
  - Lista de fans más frecuentes (opt-in)
  - Formulario para enviar reconocimiento (público, insignia, DM) al fan más frecuente
  - Muro de reseñas de producciones en las que participó
  - **Criterio:** el panel solo muestra datos de espectadores que han activado `allow_actor_tracking`

- [ ] 31. Dashboard del productor
  - Página `/dashboard/[productionId]` — espectadores registrados, valoración media, reseñas por semana, ciudades con mayor interés
  - Formulario para crear dinámicas de asistencia (tipo, condiciones, fechas)
  - Panel de dinámicas activas con estado y progreso
  - Exportar datos en CSV (`/api/productions/[id]/export`)
  - **Criterio:** el CSV exportado no contiene datos personales identificables de los espectadores

---

## Fase 10 — Panel de administración y moderación

- [ ] 32. Panel de administración: catálogo
  - CRUD de obras, producciones, teatros, compañías y personas desde `/admin/catalogo`
  - Aprobación de ediciones propuestas por productores
  - **Criterio:** un admin puede crear una obra y una producción asociada desde la UI

- [ ] 33. Moderación de contenido
  - Página `/admin/moderacion` con lista de reseñas reportadas
  - Acciones: ocultar, eliminar, marcar como spoiler
  - `POST /api/admin/moderate` con validación de rol `admin`
  - **Criterio:** ocultar una reseña la elimina de la vista pública sin borrarla de la base de datos

- [ ] 34. Métricas globales
  - Dashboard en `/admin/metricas` con: registros nuevos por semana, funciones loggeadas por región, obras más activas
  - Consultas agregadas en la API; sin ORM de analytics externo en la v1
  - **Criterio:** las métricas reflejan datos reales de la base de datos

---

## Fase 11 — Motor de recomendaciones y conteo de temporada

- [ ] 35. Motor de recomendaciones v1
  - `GET /api/recommendations` — cruza géneros valorados ≥ 3,5, compañías seguidas, región activa y datos de juegos de identidad
  - Función de "afinidad teatral alta": usuarios con ≥ 2 juegos de elección en común
  - Sugerencia de usuarios con afinidad en la página de perfil
  - **Criterio:** un usuario con 10 valoraciones recibe recomendaciones que no incluyen obras ya registradas en su diario

- [ ] 36. Conteo de temporada activa
  - Al seguir una compañía, calcular cuántas obras de su temporada activa lleva vistas el usuario
  - Componente en el perfil: "Has visto X de Y obras de la temporada de [Compañía]"
  - **Criterio:** el conteo se actualiza al registrar una nueva función de esa compañía

---

## Fase 12 — CI/CD y preparación para producción

- [ ] 37. Configurar AWS Amplify Hosting
  - Conectar el repositorio de GitHub a Amplify Hosting
  - Configurar las variables de entorno en Amplify (`DATABASE_URL`, claves de Cognito, credenciales S3)
  - Verificar que el pipeline detecta Next.js y construye sin intervención manual
  - **Criterio:** un push a `main` dispara un despliegue automático y la app queda accesible en la URL de Amplify

- [ ] 38. Configurar Aurora Serverless v2 en producción
  - Crear el clúster Aurora Serverless v2 vía Amplify PostgreSQL
  - Ejecutar `prisma migrate deploy` en el pipeline de CI/CD
  - Configurar el pooling de conexiones (pgBouncer o RDS Proxy) para el entorno serverless
  - **Criterio:** las API Routes en producción responden en menos de 2 segundos en el percentil 95

- [ ] 39. Configurar Amplify Storage (S3)
  - Bucket S3 para fotos de producción, playbills y tarjetas compartibles
  - URLs pre-firmadas para archivos privados; URLs públicas para tarjetas generadas
  - **Criterio:** una foto de producción subida desde el panel de admin es visible en la ficha de la obra

- [ ] 40. Tests de integración y cobertura mínima
  - Tests de las API Routes críticas: diary, reviews, games/kill-spare, admin/moderate
  - Verificar que los endpoints protegidos devuelven 403 sin token válido
  - Verificar el cálculo de promedios de categoría excluyendo NULL
  - **Criterio:** la suite de tests pasa en el pipeline de CI antes del deploy
