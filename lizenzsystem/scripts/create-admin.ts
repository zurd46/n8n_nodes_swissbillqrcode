/**
 * Admin User erstellen
 *
 * Ausführen mit:
 * npx ts-node scripts/create-admin.ts
 *
 * Oder als npm script:
 * npm run create-admin
 */

import { MongoClient } from 'mongodb';
import bcrypt from 'bcryptjs';

// Konfiguration - HIER ANPASSEN!
const ADMIN_EMAIL = 'admin@swissqrbill.ch';
const ADMIN_PASSWORD = 'SICHERES_PASSWORT_HIER'; // ÄNDERN!
const ADMIN_NAME = 'Admin';

async function createAdmin() {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    console.error('MONGODB_URI nicht gesetzt!');
    console.log('Bitte .env.local Datei erstellen mit MONGODB_URI');
    process.exit(1);
  }

  const client = new MongoClient(mongoUri);

  try {
    await client.connect();
    console.log('Mit MongoDB verbunden...');

    const db = client.db('swissqrbill');

    // Prüfen ob Admin bereits existiert
    const existing = await db.collection('admins').findOne({ email: ADMIN_EMAIL });
    if (existing) {
      console.log(`Admin ${ADMIN_EMAIL} existiert bereits!`);
      return;
    }

    // Passwort hashen
    const ***REMOVED***Hash = await bcrypt.hash(ADMIN_PASSWORD, 12);

    // Admin erstellen
    await db.collection('admins').insertOne({
      email: ADMIN_EMAIL,
      ***REMOVED***Hash,
      name: ADMIN_NAME,
      role: 'superadmin',
      createdAt: new Date()
    });

    console.log('');
    console.log('✅ Admin erfolgreich erstellt!');
    console.log('');
    console.log('Login-Daten:');
    console.log(`  E-Mail:   ${ADMIN_EMAIL}`);
    console.log(`  Passwort: ${ADMIN_PASSWORD}`);
    console.log('');
    console.log('⚠️  Bitte Passwort nach dem ersten Login ändern!');

  } catch (error) {
    console.error('Fehler:', error);
  } finally {
    await client.close();
  }
}

createAdmin();
