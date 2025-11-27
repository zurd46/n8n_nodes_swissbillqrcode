/**
 * Admin User erstellen
 *
 * Ausführen mit:
 * node scripts/create-admin.mjs
 */

import { MongoClient } from 'mongodb';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config();

// Konfiguration - HIER ANPASSEN!
const ADMIN_EMAIL = 'admin@swissqrbill.ch';
const ADMIN_PASSWORD = '***REMOVED***';
const ADMIN_NAME = 'Admin';

async function createAdmin() {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    console.error('MONGODB_URI nicht gesetzt!');
    console.log('Bitte .env Datei erstellen mit MONGODB_URI');
    process.exit(1);
  }

  const client = new MongoClient(mongoUri);

  try {
    await client.connect();
    console.log('Mit MongoDB verbunden...');

    const db = client.db('zlizenz');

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
