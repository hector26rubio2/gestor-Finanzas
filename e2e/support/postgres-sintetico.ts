import { execFileSync } from 'node:child_process';
import { apiUrl } from './entorno';

// Solo lecturas de contrastación; las escrituras del fixture pasan por la API.
export function consultarPostgresSintetico(db: string, consulta: string): string {
  const contenedor = process.env.E2E_DB_CONTAINER ?? '';
  const puerto = process.env.E2E_DB_PORT ?? '';
  const api = new URL(apiUrl);
  if (
    !/^finanzas_e2e_[a-z0-9_]+$/.test(db) ||
    db !== process.env.E2E_DB_NAME ||
    !/^[a-zA-Z0-9][a-zA-Z0-9_.-]+$/.test(contenedor) ||
    contenedor === 'finanzas-postgres' ||
    !/^\d+$/.test(puerto) ||
    ['5432', '5433'].includes(puerto) ||
    api.hostname !== 'localhost' ||
    api.port === '5198' ||
    !/^select\b/i.test(consulta.trim())
  )
    throw new Error('Requiere PostgreSQL descartable explícito y consulta de solo lectura');
  const publicado = execFileSync('docker', ['port', contenedor, '5432/tcp'], { encoding: 'utf8' }).trim();
  if (!publicado.split(/\r?\n/).includes('127.0.0.1:' + puerto))
    throw new Error('El puerto publicado no corresponde al carril PostgreSQL descartable');
  return execFileSync(
    'docker',
    [
      'exec',
      '-e',
      'PGOPTIONS=-c default_transaction_read_only=on',
      contenedor,
      'psql',
      '-U',
      'finanzas',
      '-d',
      db,
      '-At',
      '-v',
      'ON_ERROR_STOP=1',
      '-c',
      consulta,
    ],
    { encoding: 'utf8' },
  ).trim();
}
