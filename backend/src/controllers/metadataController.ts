import { Response } from 'express';
import * as metadataService from '../services/metadataService';
import { AuthRequest } from '../middlewares/auth';

export const getMetadata = async (req: AuthRequest, res: Response) => {
  try {
    const organizationId = req.activeOrgId;
    if (!organizationId) {
      return res.status(403).json({ success: false, message: 'Organization context missing' });
    }
    const type = req.query.type as any;
    const data = await metadataService.getMetadata(organizationId, type);
    res.json({ success: true, data });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createMetadata = async (req: AuthRequest, res: Response) => {
  try {
    const organizationId = req.activeOrgId;
    if (!organizationId) {
      return res.status(403).json({ success: false, message: 'Organization context missing' });
    }
    const saved = await metadataService.createMetadata({
      ...req.body,
      organizationId
    });
    res.status(201).json({ success: true, data: saved });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updateMetadata = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const organizationId = req.activeOrgId;
    if (!organizationId) {
      return res.status(403).json({ success: false, message: 'Organization context missing' });
    }
    const updated = await metadataService.updateMetadata(id as string, req.body);
    res.json({ success: true, data: updated });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteMetadata = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const organizationId = req.activeOrgId;
    if (!organizationId) {
      return res.status(403).json({ success: false, message: 'Organization context missing' });
    }
    await metadataService.deleteMetadata(id as string);
    res.json({ success: true, message: 'Metadata deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const seedMetadata = async (req: AuthRequest, res: Response) => {
  try {
    const organizationId = req.activeOrgId;
    if (!organizationId) {
      return res.status(403).json({ success: false, message: 'Organization context missing' });
    }
    await metadataService.seedDefaults(organizationId);
    res.json({ success: true, message: 'Default priorities and scopes seeded successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

