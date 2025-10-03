#!/usr/bin/env node
/*
  Migration JSON -> MongoDB for GuinéeAvicole
  - Quotes: backend/data/quotes.json -> Mongo collection 'quotes'
  - Farm Contacts: backend/data/farm-contacts.json -> Mongo collection 'farmcontacts'

  Usage:
    MONGO_URI="mongodb://127.0.0.1:27017/guinee_avicole" node backend/scripts/migrate-json-to-mongo.js
*/

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const ROOT = path.join(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const QUOTES_FILE = path.join(DATA_DIR, 'quotes.json');
const FARM_CONTACTS_FILE = path.join(DATA_DIR, 'farm-contacts.json');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/guinee_avicole';

(async () => {
  try {
    // Connect Mongo
    await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 4000 });
    console.log(`✅ Connected to MongoDB: ${MONGO_URI}`);

    // Define Schemas (align with start-server.js)
    const QuoteSchema = new mongoose.Schema({
      name: { type: String, required: true },
      email: { type: String, required: true },
      phone: { type: String, default: '' },
      projectType: { type: String, required: true },
      budget: { type: String, default: '' },
      details: { type: String, required: true },
      status: { type: String, enum: ['new','in_progress','closed'], default: 'new' },
      assignee: { type: String, default: '' },
      notes: [{ text: String, author: String, createdAt: { type: Date, default: Date.now } }]
    }, { timestamps: true });
    const Quote = mongoose.models.Quote || mongoose.model('Quote', QuoteSchema);

    const FarmContactSchema = new mongoose.Schema({
      ticketId: { type: Number, index: true },
      farmId: { type: Number, required: true },
      farmName: { type: String, required: true },
      receivedAt: { type: Date, default: Date.now },
      name: { type: String, required: true },
      email: { type: String, required: true },
      message: { type: String, required: true },
      status: { type: String, enum: ['new','processed'], default: 'new' }
    }, { timestamps: true });
    const FarmContact = mongoose.models.FarmContact || mongoose.model('FarmContact', FarmContactSchema);

    let quotesInserted = 0;
    let contactsInserted = 0;

    // Migrate Quotes
    if (fs.existsSync(QUOTES_FILE)) {
      const raw = fs.readFileSync(QUOTES_FILE, 'utf-8');
      const arr = JSON.parse(raw);
      if (Array.isArray(arr) && arr.length) {
        console.log(`➡️  Migrating ${arr.length} quotes from JSON...`);
        for (const q of arr) {
          try {
            // Avoid duplicates: try to find similar record
            const exists = await Quote.findOne({
              email: q.email,
              projectType: q.projectType,
              details: q.details,
              // createdAt might not exist; try approximate
            }).lean();
            if (exists) continue;
            const doc = new Quote({
              name: q.name,
              email: q.email,
              phone: q.phone || '',
              projectType: q.projectType,
              budget: q.budget || '',
              details: q.details,
              status: q.status || 'new',
              assignee: q.assignee || '',
              notes: Array.isArray(q.notes) ? q.notes.map(n => ({ text: n.text, author: n.author || 'admin', createdAt: n.createdAt ? new Date(n.createdAt) : new Date() })) : []
            });
            if (q.createdAt) doc.set('createdAt', new Date(q.createdAt));
            if (q.updatedAt) doc.set('updatedAt', new Date(q.updatedAt));
            await doc.save();
            quotesInserted++;
          } catch (e) {
            console.warn('Quote migration skipped due to error:', e?.message);
          }
        }
      } else {
        console.log('No quotes to migrate.');
      }
    } else {
      console.log('quotes.json not found, skipping.');
    }

    // Migrate Farm Contacts
    if (fs.existsSync(FARM_CONTACTS_FILE)) {
      const raw = fs.readFileSync(FARM_CONTACTS_FILE, 'utf-8');
      const arr = JSON.parse(raw);
      if (Array.isArray(arr) && arr.length) {
        console.log(`➡️  Migrating ${arr.length} farm contacts from JSON...`);
        for (const m of arr) {
          try {
            const exists = await FarmContact.findOne({ ticketId: m.ticketId }).lean();
            if (exists) continue;
            const doc = new FarmContact({
              ticketId: m.ticketId,
              farmId: m.farmId,
              farmName: m.farmName,
              receivedAt: m.receivedAt ? new Date(m.receivedAt) : new Date(),
              name: m.name,
              email: m.email,
              message: m.message,
              status: m.status || 'new'
            });
            await doc.save();
            contactsInserted++;
          } catch (e) {
            console.warn('FarmContact migration skipped due to error:', e?.message);
          }
        }
      } else {
        console.log('No farm contacts to migrate.');
      }
    } else {
      console.log('farm-contacts.json not found, skipping.');
    }

    console.log('✅ Migration completed.');
    console.log(`   Quotes inserted: ${quotesInserted}`);
    console.log(`   Farm contacts inserted: ${contactsInserted}`);

    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('❌ Migration failed:', err);
    try { await mongoose.disconnect(); } catch {}
    process.exit(1);
  }
})();
