import { NextResponse } from 'next/server';
import { getSessionUser } from './auth';
import { HttpError } from './utils';

export function jsonError(message, status = 400, extra = {}) {
  return NextResponse.json({ error: message, ...extra }, { status });
}

export function handle(handler) {
  return async (request, context) => {
    try {
      return await handler(request, context);
    } catch (error) {
      if (error instanceof HttpError || (error?.status >= 400 && error?.status < 500)) {
        return jsonError(error.message, error.status || 400);
      }
      console.error('[api]', error);
      const message = String(error?.message || '');
      if (message.includes('TURSO_DATABASE_URL') || message.includes('SEED_ADMIN_PASSWORD')) {
        return jsonError(message, 503);
      }
      if (message.includes('UNIQUE constraint failed')) {
        return jsonError('Data dengan nilai unik tersebut sudah ada.', 400);
      }
      return jsonError('Terjadi kesalahan pada server.', 500);
    }
  };
}

export function withAuth(handler) {
  return handle(async (request, context) => {
    const user = await getSessionUser();
    if (!user) throw new HttpError(401, 'Sesi berakhir. Silakan masuk kembali.');
    return handler(request, context, user);
  });
}

export function withAdmin(handler) {
  return handle(async (request, context) => {
    const user = await getSessionUser();
    if (!user) throw new HttpError(401, 'Sesi berakhir. Silakan masuk kembali.');
    if (user.role !== 'admin') throw new HttpError(403, 'Halaman ini khusus admin.');
    return handler(request, context, user);
  });
}

export async function readBody(request) {
  try {
    const body = await request.json();
    if (!body || typeof body !== 'object') throw new Error('invalid');
    return body;
  } catch {
    throw new HttpError(400, 'Data permintaan tidak valid.');
  }
}

export async function routeParams(context) {
  return context?.params ? await context.params : {};
}
