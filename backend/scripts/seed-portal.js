import { db } from '../src/db/index.js';
import { seedPortalCatalog } from '../src/data/portalCatalogSeed.js';
import { createOrPromotePortalAdmin } from '../src/services/portalAdmin.js';

const email = process.env.INTELLIMOCK_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.INTELLIMOCK_ADMIN_PASSWORD;
const displayName = process.env.INTELLIMOCK_ADMIN_NAME?.trim() || 'Portal Administrator';

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  || !password || password.length < 12 || password.length > 128) {
  db.close();
  throw new Error('Set INTELLIMOCK_ADMIN_EMAIL and an INTELLIMOCK_ADMIN_PASSWORD between 12 and 128 characters before seeding.');
}

try {
  const catalog = seedPortalCatalog(db);
  await createOrPromotePortalAdmin(db, { email, password, displayName });
  console.log(`Seeded ${catalog.books} books and promoted the configured admin account.`);
} finally {
  db.close();
}
