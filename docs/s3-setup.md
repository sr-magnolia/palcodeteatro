# Configuración de S3 (fotos de producción y tarjetas)

> **Fuente de verdad: el backend de Amplify Gen 2 en `amplify/`.**
> El bucket y sus reglas de acceso se definen en `amplify/storage/resource.ts` y `amplify/backend.ts`, y se despliegan por rama con `npx ampx pipeline-deploy` (CI) o `npx ampx sandbox` (local). Los pasos manuales de la sección **Procedimiento legado** describen cómo se crearon los buckets existentes (Legacy_Buckets). Úsalos solo para reconstruirlos a mano o para un rollback. Para el cutover y el rollback, consulta `docs/migration-runbook.md`.

## Configuración actual (Amplify Gen 2)

### Qué crea el backend

- Un solo bucket por rama (`defineStorage`, nombre `palco-storage`) para fotos y tarjetas. Cada rama y cada sandbox tienen su propio bucket; producción (`main`) está separada del resto.
- `productions/*`: sin reglas de acceso. Amplify niega todo por defecto, así que ningún invitado ni usuario autenticado del navegador puede leer, listar ni escribir. Las subidas, borrados y URLs pre-firmadas pasan por las rutas de API de admin con el Compute_Role.
- `cards/*`: lectura de invitado (`allow.guest.to(['read'])`). Sin escritura, listado ni borrado para invitados en ningún prefijo.
- Con un solo bucket, `S3_MEDIA_BUCKET` y `S3_CARDS_BUCKET` apuntan al mismo nombre.

### Override de CDK: lectura pública de `cards/*`

`defineStorage` concede el acceso de invitado mediante los roles del Identity Pool, y eso solo funciona con peticiones firmadas con SigV4. Un `<img src>` o un `fetch()` del navegador no lleva credenciales, así que la lectura anónima por HTTP GET necesita una política de bucket. `amplify/backend.ts` la añade (equivale a la política de la sección 3 del procedimiento legado):

- Política de bucket: `s3:GetObject` anónimo solo sobre `<bucket>/cards/*`. Sin `s3:ListBucket` ni otros prefijos, así que `productions/*` sigue privado.
- Cifrado SSE-S3, *Object Ownership* = *Bucket owner enforced*, y bloqueo de ACL públicas. `BlockPublicPolicy` y `RestrictPublicBuckets` quedan desactivados para que la política de `cards/*` surta efecto.
- CORS: `GET` y `HEAD` desde `PRODUCTION_ORIGIN` y `http://localhost:3000`.
- Política de eliminación `RETAIN` en el bucket y en su política, para que borrar la rama no borre los archivos.

`PRODUCTION_ORIGIN` (por ejemplo `https://<TU_DOMINIO>`) debe estar definida en la consola de Amplify; el despliegue falla si falta.

### Permisos del servidor (Compute_Role)

Amplify Gen 2 no concede automáticamente acceso del backend al SSR de Hosting. Adjunta manualmente un rol con los permisos de `docs/iam/compute-role-policy.json` (los mismos de la sección 4 del procedimiento legado, apuntando al bucket de la rama). Los pasos están en `docs/deploy-amplify.md`.

### Variables de entorno

`S3_MEDIA_BUCKET`, `S3_MEDIA_REGION`, `S3_CARDS_BUCKET`, `S3_CARDS_REGION` y, opcionalmente, `S3_CARDS_PUBLIC_URL` mantienen sus nombres. En CI se escriben en `.env.production` con `scripts/write-env-from-outputs.mjs`. En un sandbox: `npx ampx sandbox` y luego `node scripts/write-env-from-outputs.mjs .env.local`. No se guardan claves de acceso.

### Copia de objetos existentes

Los buckets nuevos empiezan vacíos. Copia los objetos de los Legacy_Buckets con las mismas claves (así `productions.photo_key` sigue siendo válido) y verifica el resultado:

```bash
bash scripts/migration/copy-s3-objects.sh --help
bash scripts/migration/verify-s3-copy.sh --help
```

Mientras la copia no termine, la app sigue usando los Legacy_Buckets. No borres los Legacy_Buckets hasta pasados 14 días del cutover.

### Verificación

Usa la sección 7 del procedimiento legado (subida con token de admin, 401/403/400, lectura firmada y lectura anónima de una tarjeta). La lista completa está en `docs/migration-runbook.md`.

---

# Procedimiento legado (pasos manuales en consola)

Las secciones 1 a 7 y los límites de la API describen el procedimiento manual original, vigente para los Legacy_Buckets. No lo repitas para entornos nuevos.

Pasos manuales; el repositorio no crea recursos en AWS con este procedimiento. Reemplaza `<REGION>`, `<ACCOUNT_ID>` y los nombres de bucket.

## Buckets

| Variable | Uso | Acceso |
| --- | --- | --- |
| `S3_MEDIA_BUCKET` / `S3_MEDIA_REGION` | Fotos de producción (`productions/<id>/...`) y playbills | Privado. Lectura vía URL pre-firmada (15 min). |
| `S3_CARDS_BUCKET` / `S3_CARDS_REGION` | Tarjetas generadas (`cards/...`) | Lectura pública solo del prefijo `cards/`. |
| `S3_CARDS_PUBLIC_URL` (opcional) | Base pública, p. ej. CloudFront | — |

Pueden ser dos buckets o uno solo; si es uno, usa el mismo nombre en ambas variables. Con un solo bucket, la política pública sigue limitada a `cards/*`.

## 1. Crear los buckets

1. S3 → *Create bucket*, región `<REGION>`.
2. Mantén *Block all public access* **activado** en el bucket de media.
3. En el bucket de tarjetas, desactiva solo *Block public access → Block public access to buckets and objects granted through new public bucket or access point policies* y *...through any public bucket or access point policies* (necesario para la política del paso 3). Deja activados los bloqueos de ACL.
4. *Object Ownership*: *Bucket owner enforced* (ACLs desactivadas).
5. Cifrado por defecto SSE-S3.

## 2. CORS (bucket de media)

Las subidas pasan por la API de Next.js, y las lecturas son `GET` desde el navegador con URL pre-firmada.

```json
[
  {
    "AllowedOrigins": ["https://<TU_DOMINIO>", "http://localhost:3000"],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedHeaders": ["*"],
    "MaxAgeSeconds": 3000
  }
]
```

Para el bucket de tarjetas usa la misma regla (las imágenes se descargan desde el navegador).

## 3. Política de lectura pública solo del prefijo `cards/` (bucket de tarjetas)

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "PublicReadCardsOnly",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::<CARDS_BUCKET>/cards/*"
    }
  ]
}
```

No añadas `s3:ListBucket` ni otros prefijos. Si usas un solo bucket, `productions/*` queda privado.

## 4. Permisos IAM del rol de Amplify (compute role)

Adjunta al rol de ejecución de la app:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "MediaPhotos",
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
      "Resource": "arn:aws:s3:::<MEDIA_BUCKET>/productions/*"
    },
    {
      "Sid": "CardsUpload",
      "Effect": "Allow",
      "Action": ["s3:PutObject"],
      "Resource": "arn:aws:s3:::<CARDS_BUCKET>/cards/*"
    }
  ]
}
```

`s3:GetObject` es necesario porque la URL pre-firmada hereda los permisos de quien la firma. Si añades playbills, amplía el `Resource` a su prefijo.

## 5. Variables de entorno en Amplify

Define `S3_MEDIA_BUCKET`, `S3_MEDIA_REGION`, `S3_CARDS_BUCKET`, `S3_CARDS_REGION` (y opcionalmente `S3_CARDS_PUBLIC_URL`). No hacen falta claves de acceso: el SDK usa el rol de Amplify. En local, usa un perfil de AWS (`AWS_PROFILE`) con permisos equivalentes.

## 6. Migración de base de datos

Aplica `prisma/migrations/20250116000000_production_photo` (`npx prisma migrate deploy`): añade `productions.photo_key`.

## 7. Verificación

1. Con un token de admin:
   `curl -X POST -H "Authorization: Bearer <TOKEN>" -F "file=@foto.jpg;type=image/jpeg" https://<TU_DOMINIO>/api/admin/productions/<ID>/photo`
   → `201 { "photo_url": "https://...X-Amz-Signature=..." }`.
2. Abre `/producciones/<ID>`: la foto aparece sobre el título.
3. Sin token → 401; con un usuario sin rol admin → 403; tipo no permitido o > 5 MB → 400.
4. Un objeto en `productions/` abierto sin firma devuelve 403; uno en `cards/` devuelve 200.

## Límites de la API

- Tipos: JPEG, PNG, WebP (se comprueba también la firma del archivo).
- Tamaño máximo: 5 MB.
- `DELETE /api/admin/productions/<ID>/photo` elimina la foto.
