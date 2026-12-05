import { NextResponse } from 'next/server';
import { getSettings, withTransaction } from '@/lib/db';
import { readBody, withAdmin, withAuth } from '@/lib/api';
import { cleanString, HttpError } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TEXT_FIELDS = {
  store_name: { label: 'Nama usaha', min: 2, max: 80 },
  tagline: { label: 'Tagline', min: 0, max: 120, optional: true },
  address: { label: 'Alamat usaha', min: 0, max: 300, optional: true },
  phone: { label: 'Telepon usaha', min: 0, max: 30, optional: true },
  receipt_footer: { label: 'Footer struk', min: 0, max: 300, optional: true },
  wa_created: { label: 'Template WhatsApp order masuk', min: 0, max: 3000, optional: true },
  wa_ready: { label: 'Template WhatsApp siap diambil', min: 0, max: 3000, optional: true },
  wa_paid: { label: 'Template WhatsApp pembayaran', min: 0, max: 3000, optional: true },
};

export const GET = withAuth(async () => {
  return NextResponse.json({ settings: await getSettings() });
});

export const PUT = withAdmin(async (request) => {
  const body = await readBody(request);
  const updates = [];
  for (const [key, config] of Object.entries(TEXT_FIELDS)) {
    if (!(key in body)) continue;
    const value = cleanString(body[key], config.label, {
      min: config.min,
      max: config.max,
      optional: Boolean(config.optional),
    });
    updates.push([key, value]);
  }
  if (updates.length === 0) throw new HttpError(400, 'Tidak ada pengaturan yang diubah.');

  await withTransaction(async (tx) => {
    for (const [key, value] of updates) {
      await tx.execute({
        sql: 'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
        args: [key, value],
      });
    }
  });

  return NextResponse.json({ settings: await getSettings(), message: 'Pengaturan berhasil disimpan.' });
});
