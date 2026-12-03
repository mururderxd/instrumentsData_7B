// API del CRUD de instrumentos (función serverless de Vercel)
// Base de datos: Postgres de Vercel (Neon). Vercel crea la variable DATABASE_URL.
//
// GET    /api/instrumentos           -> listar (sin la foto, para que sea liviano)
// GET    /api/instrumentos?foto=ID   -> devuelve la foto de un registro como imagen
// POST   /api/instrumentos           -> crear
// PUT    /api/instrumentos?id=ID     -> modificar
// DELETE /api/instrumentos?id=ID     -> eliminar

import { neon } from '@neondatabase/serverless';

const MAX_FOTO = 3 * 1024 * 1024; // 3 MB (la foto ya llega achicada desde la página)
let tablaCreada = false;

async function crearTabla(sql) {
  if (tablaCreada) return;
  await sql`
    CREATE TABLE IF NOT EXISTS instrumentos (
      id          SERIAL PRIMARY KEY,
      persona     VARCHAR(100) NOT NULL,
      instrumento VARCHAR(100) NOT NULL,
      nro_parte   VARCHAR(50)  NOT NULL,
      nro_serie   VARCHAR(50)  NOT NULL,
      foto        TEXT,
      creado      TIMESTAMP DEFAULT NOW()
    )`;
  tablaCreada = true;
}

function leerDatos(body) {
  const datos = {
    persona: String(body?.persona || '').trim(),
    instrumento: String(body?.instrumento || '').trim(),
    nro_parte: String(body?.nro_parte || '').trim(),
    nro_serie: String(body?.nro_serie || '').trim(),
    foto: body?.foto || null,
  };
  if (!datos.persona || !datos.instrumento || !datos.nro_parte || !datos.nro_serie) {
    return { error: 'Completá persona, instrumento, nro de parte y nro de serie' };
  }
  if (datos.foto) {
    if (typeof datos.foto !== 'string' || !datos.foto.startsWith('data:image/')) {
      return { error: 'La foto no es una imagen válida' };
    }
    if (datos.foto.length > MAX_FOTO) {
      return { error: 'La foto es demasiado grande' };
    }
  }
  return { datos };
}

export default async function handler(req, res) {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) {
    return res.status(500).json({
      error: 'Falta conectar la base de datos: en Vercel andá a Storage, creá una base Neon, conectala al proyecto y hacé Redeploy.',
    });
  }

  const sql = neon(url);

  try {
    await crearTabla(sql);
    const { id, foto } = req.query;

    // Devolver la foto como imagen
    if (req.method === 'GET' && foto) {
      const filas = await sql`SELECT foto FROM instrumentos WHERE id = ${Number(foto)}`;
      if (filas.length === 0 || !filas[0].foto) return res.status(404).end();
      const [cabecera, base64] = filas[0].foto.split(',');
      const tipo = cabecera.slice(5, cabecera.indexOf(';'));
      res.setHeader('Content-Type', tipo);
      res.setHeader('Cache-Control', 'no-cache');
      return res.status(200).send(Buffer.from(base64, 'base64'));
    }

    // READ: listar
    if (req.method === 'GET') {
      const filas = await sql`
        SELECT id, persona, instrumento, nro_parte, nro_serie,
               (foto IS NOT NULL) AS tiene_foto, creado
        FROM instrumentos
        ORDER BY id DESC`;
      return res.status(200).json(filas);
    }

    // CREATE
    if (req.method === 'POST') {
      const { datos, error } = leerDatos(req.body);
      if (error) return res.status(400).json({ error });
      const filas = await sql`
        INSERT INTO instrumentos (persona, instrumento, nro_parte, nro_serie, foto)
        VALUES (${datos.persona}, ${datos.instrumento}, ${datos.nro_parte}, ${datos.nro_serie}, ${datos.foto})
        RETURNING id`;
      return res.status(201).json({ id: filas[0].id });
    }

    // UPDATE (si no se manda foto nueva, se conserva la anterior)
    if (req.method === 'PUT') {
      if (!id) return res.status(400).json({ error: 'Falta el id' });
      const { datos, error } = leerDatos(req.body);
      if (error) return res.status(400).json({ error });
      const filas = await sql`
        UPDATE instrumentos SET
          persona     = ${datos.persona},
          instrumento = ${datos.instrumento},
          nro_parte   = ${datos.nro_parte},
          nro_serie   = ${datos.nro_serie},
          foto        = COALESCE(${datos.foto}::text, foto)
        WHERE id = ${Number(id)}
        RETURNING id`;
      if (filas.length === 0) return res.status(404).json({ error: 'Registro no encontrado' });
      return res.status(200).json({ id: filas[0].id });
    }

    // DELETE
    if (req.method === 'DELETE') {
      if (!id) return res.status(400).json({ error: 'Falta el id' });
      const filas = await sql`DELETE FROM instrumentos WHERE id = ${Number(id)} RETURNING id`;
      if (filas.length === 0) return res.status(404).json({ error: 'Registro no encontrado' });
      return res.status(200).json({ mensaje: 'Registro eliminado' });
    }

    res.setHeader('Allow', 'GET, POST, PUT, DELETE');
    return res.status(405).json({ error: 'Método no permitido' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Error en la base de datos: ' + err.message });
  }
}
