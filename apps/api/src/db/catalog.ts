import type { PoolClient, Pool } from 'pg';

type Svc = [name: string, model: 'fixed' | 'visit_quote', rupees: number, minutes: number, instant: boolean, description: string];

/** Starter catalog, modelled on the categories common home-service apps offer. Prices in rupees here, stored in paise. */
export const CATALOG: { slug: string; name: string; icon: string; services: Svc[] }[] = [
  {
    slug: 'electrician', name: 'Electrician', icon: 'flash',
    services: [
      ['Switch / socket repair', 'fixed', 99, 30, true, 'Repair or replace one switch or socket'],
      ['Fan installation', 'fixed', 149, 45, true, 'Ceiling or wall fan, existing wiring'],
      ['Electrical fault inspection', 'visit_quote', 149, 60, true, 'Diagnose tripping, short circuits, wiring faults; quote on site'],
    ],
  },
  {
    slug: 'plumber', name: 'Plumber', icon: 'water',
    services: [
      ['Tap repair', 'fixed', 99, 30, true, 'Fix a leaking or loose tap'],
      ['Blocked drain / toilet', 'fixed', 449, 60, true, 'Clear one blockage'],
      ['Leak inspection & repair', 'visit_quote', 149, 60, true, 'Find the leak; quote on site'],
    ],
  },
  {
    slug: 'ac-appliance', name: 'AC & Appliances', icon: 'snow',
    services: [
      ['AC jet-spray service', 'fixed', 599, 60, true, 'Deep clean of one split or window AC'],
      ['AC repair', 'visit_quote', 299, 60, true, 'Not cooling, noise, leaks; quote on site'],
      ['Washing machine repair', 'visit_quote', 249, 60, true, 'All brands; quote on site'],
      ['Refrigerator repair', 'visit_quote', 249, 60, true, 'All brands; quote on site'],
    ],
  },
  {
    slug: 'cleaning', name: 'Cleaning', icon: 'sparkles',
    services: [
      ['Bathroom deep clean', 'fixed', 499, 90, true, 'One bathroom, tiles, fittings, floor'],
      ['Kitchen deep clean', 'fixed', 1199, 180, false, 'Cabinets, slab, chimney exterior, floor'],
      ['Sofa cleaning', 'fixed', 599, 60, true, 'Up to 3 seats, shampoo and vacuum'],
    ],
  },
  {
    slug: 'carpenter', name: 'Carpenter', icon: 'hammer',
    services: [
      ['Door / lock repair', 'visit_quote', 149, 45, true, 'Hinges, handles, locks; quote on site'],
      ['Furniture assembly', 'fixed', 349, 60, true, 'One item, flat-pack'],
    ],
  },
  {
    slug: 'pest-control', name: 'Pest Control', icon: 'bug',
    services: [['Cockroach control', 'fixed', 999, 60, false, '1-2 BHK gel treatment']],
  },
  {
    slug: 'salon-women', name: 'Salon for Women', icon: 'flower',
    services: [
      ['Full arms & legs waxing', 'fixed', 699, 60, false, 'At home, disposable kit'],
      ['Cleanup facial', 'fixed', 799, 45, false, 'At home'],
    ],
  },
  {
    slug: 'grooming-men', name: 'Men\'s Grooming', icon: 'cut',
    services: [['Haircut at home', 'fixed', 299, 30, true, 'Haircut + styling']],
  },
  {
    slug: 'painting', name: 'Painting', icon: 'color-palette',
    services: [['Painting consultation', 'visit_quote', 199, 45, false, 'Measure and quote for walls or full home']],
  },
];

export async function seedCatalog(db: Pool | PoolClient) {
  for (const [i, c] of CATALOG.entries()) {
    const { rows } = await db.query<{ id: string }>(
      `INSERT INTO categories (slug, name, icon, sort_order) VALUES ($1, $2, $3, $4)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, icon = EXCLUDED.icon, sort_order = EXCLUDED.sort_order
       RETURNING id`,
      [c.slug, c.name, c.icon, i],
    );
    const categoryId = rows[0].id;
    for (const [name, model, rupees, minutes, instant, description] of c.services) {
      const existing = await db.query('SELECT 1 FROM services WHERE category_id = $1 AND name = $2', [categoryId, name]);
      if (existing.rowCount) continue;
      await db.query(
        `INSERT INTO services (category_id, name, description, pricing_model, base_price_paise, duration_min, instant_available)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [categoryId, name, description, model, rupees * 100, minutes, instant],
      );
    }
  }
}
