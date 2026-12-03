# InstrumentsData_7B

Aplicación web que corre en **Vercel** con una base de datos **Postgres de Vercel (Neon)**. Hace un CRUD de instrumentos con:

- Nombre de la persona que carga el dato
- Nombre del instrumento
- Nro de parte
- Nro de serie
- Foto

## Estructura

| Archivo | Qué hace |
|---|---|
| `index.html` | Página con el formulario y la lista de instrumentos |
| `api/instrumentos.js` | Función serverless de Vercel con el CRUD (GET, POST, PUT, DELETE) |
| `package.json` | Dependencia `@neondatabase/serverless` |

La tabla `instrumentos` se crea sola la primera vez que se usa la app. La foto se achica en el navegador (máx. 1000 px, JPEG) y se guarda en la base de datos.

## Despliegue

1. Importar el repositorio en Vercel (Add New → Project).
2. En el proyecto: **Storage → Create Database → Neon** y conectarlo al proyecto (crea la variable `DATABASE_URL`).
3. **Deployments → Redeploy**.
