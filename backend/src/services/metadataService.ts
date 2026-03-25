import { TicketMetadata } from '../models/TicketMetadata';
import { ITicketMetadata } from '../types';

export const getMetadata = async (organizationId: string, type?: 'PRIORITY' | 'SCOPE') => {
  const query: any = { organizationId };
  if (type) query.type = type;
  
  let data = await TicketMetadata.find(query).sort({ order: 1 });
  
  // If no metadata at all for this org, auto-seed defaults once
  if (data.length === 0) {
    const totalCount = await TicketMetadata.countDocuments({ organizationId });
    if (totalCount === 0) {
       await seedDefaults(organizationId);
       data = await TicketMetadata.find(query).sort({ order: 1 });
    }
  }

  return data;
};

export const createMetadata = async (data: Partial<ITicketMetadata>) => {
  const metadata = new TicketMetadata(data);
  return await metadata.save();
};

export const updateMetadata = async (id: string, data: Partial<ITicketMetadata>) => {
  return await TicketMetadata.findByIdAndUpdate(id, data, { new: true });
};

export const deleteMetadata = async (id: string) => {
  return await TicketMetadata.findByIdAndDelete(id);
};

export const seedDefaults = async (organizationId: string) => {
  // Wipe existing metadata of types PRIORITY and SCOPE to fix 'double double' duplicates
  await TicketMetadata.deleteMany({ 
    organizationId, 
    type: { $in: ['PRIORITY', 'SCOPE'] } 
  });

  const priorities = [
    { name: 'FIRST', label: 'First', type: 'PRIORITY', color: 'bg-indigo-500', order: 0 },
    { name: 'CRITICAL', label: 'Critical', type: 'PRIORITY', color: 'bg-red-500', order: 1 },
    { name: 'HIGH', label: 'High', type: 'PRIORITY', color: 'bg-amber-500', order: 2 },
    { name: 'MEDIUM', label: 'Medium', type: 'PRIORITY', color: 'bg-blue-500', order: 3 },
    { name: 'LOW', label: 'Low', type: 'PRIORITY', color: 'bg-emerald-500', order: 4 },
  ];

  const scopes = [
    { name: 'QA', label: 'QA', type: 'SCOPE', icon: 'ShieldCheck', order: 0 },
    { name: 'DEV-OPS', label: 'DevOps', type: 'SCOPE', icon: 'Settings', order: 1 },
    { name: 'UI/UX', label: 'UI/UX', type: 'SCOPE', icon: 'Figma', order: 2 },
    { name: 'DATABASE', label: 'Database', type: 'SCOPE', icon: 'Database', order: 3 },
    { name: 'BACKEND', label: 'Backend', type: 'SCOPE', icon: 'Server', order: 4 },
    { name: 'FRONTEND', label: 'Frontend', type: 'SCOPE', icon: 'Layout', order: 5 },
  ];

  // Map to individual inserts (create) instead of upserts since we wiped
  const toInsert = [
    ...priorities.map(p => ({ ...p, organizationId })),
    ...scopes.map(s => ({ ...s, organizationId }))
  ];

  await TicketMetadata.insertMany(toInsert);
};
