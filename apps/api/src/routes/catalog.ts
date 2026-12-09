import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool';
import { HttpError } from '../lib/http';

export const catalogRouter = Router();

const SERVICE_COLS = `id, category_id AS "categoryId", name, description, pricing_model AS "pricingModel",
  base_price_paise AS "basePricePaise", duration_min AS "durationMin", instant_available AS "instantAvailable"`;

catalogRouter.get('/categories', async (_req, res) => {
  const { rows } = await pool.query(
    'SELECT id, slug, name, icon, sort_order AS "sortOrder" FROM categories ORDER BY sort_order',
  );
  res.json(rows);
});

catalogRouter.get('/categories/:slug/services', async (req, res) => {
  const slug = z.string().max(60).parse(req.params.slug);
  const { rows: cat } = await pool.query('SELECT id, slug, name, icon FROM categories WHERE slug = $1', [slug]);
  if (!cat[0]) throw new HttpError(404, 'category_not_found');
  const { rows } = await pool.query(
    `SELECT ${SERVICE_COLS} FROM services WHERE category_id = $1 AND active ORDER BY base_price_paise`,
    [cat[0].id],
  );
  res.json({ category: cat[0], services: rows });
});

catalogRouter.get('/services/:id', async (req, res) => {
  const id = z.string().uuid().parse(req.params.id);
  const { rows } = await pool.query(`SELECT ${SERVICE_COLS} FROM services WHERE id = $1 AND active`, [id]);
  if (!rows[0]) throw new HttpError(404, 'service_not_found');
  res.json(rows[0]);
});
