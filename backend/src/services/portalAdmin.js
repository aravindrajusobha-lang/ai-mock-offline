import { hashPassword } from './passwords.js';

export async function createOrPromotePortalAdmin(db, { email, password, displayName }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const normalizedName = String(displayName || '').trim() || 'Portal Administrator';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new TypeError('INTELLIMOCK_ADMIN_EMAIL must be a valid email address.');
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    db.prepare(`UPDATE users SET role = 'admin', is_active = 1, display_name = ? WHERE id = ?`)
      .run(normalizedName, existing.id);
    return { created: false, email: normalizedEmail };
  }

  if (typeof password !== 'string' || password.length < 12 || password.length > 128) {
    throw new TypeError('A new admin password must be between 12 and 128 characters.');
  }
  const passwordHash = await hashPassword(password);
  db.prepare(`INSERT INTO users (email, display_name, password_hash, role)
    VALUES (?, ?, ?, 'admin')`).run(normalizedEmail, normalizedName, passwordHash);
  return { created: true, email: normalizedEmail };
}
