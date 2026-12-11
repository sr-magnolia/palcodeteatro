# Configuración de S3 (fotos de producción y tarjetas)

Pasos manuales; el repositorio no crea recursos en AWS. Reemplaza `<REGION>`, `<ACCOUNT_ID>` y los nombres de bucket.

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
