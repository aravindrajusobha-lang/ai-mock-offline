import { db } from '../src/db/index.js';
import { createOrPromotePortalAdmin } from '../src/services/portalAdmin.js';

try {
  const admin = await createOrPromotePortalAdmin(db, {
    email: process.env.INTELLIMOCK_ADMIN_EMAIL,
    password: process.env.INTELLIMOCK_ADMIN_PASSWORD,
    displayName: process.env.INTELLIMOCK_ADMIN_NAME,
  });
  console.log(`${admin.created ? 'Created' : 'Promoted'} administrator account ${admin.email}.`);
} finally {
  db.close();
}
