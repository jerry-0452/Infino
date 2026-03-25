import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { Organization } from '../models/Organization';
import { seedDefaults } from '../services/metadataService';

dotenv.config();

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/infino';

async function seedAll() {
  try {
    console.log('🌱 Starting global metadata seeding...');
    await mongoose.connect(MONGO_URI);
    console.log('✅ Connected to MongoDB');

    const orgs = await Organization.find({});
    console.log(`Found ${orgs.length} organizations to seed.`);

    for (const org of orgs) {
      console.log(`  Seeding org: ${org.name} (${org._id})`);
      await seedDefaults(org._id as any);
    }

    console.log('✨ Seeding complete!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Seeding failed:', error);
    process.exit(1);
  }
}

seedAll();
