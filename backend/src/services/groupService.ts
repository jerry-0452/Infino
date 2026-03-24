import { Group } from '../models/Group';
import { User } from '../models/User';
import { Project } from '../models/Project';
import { CustomError } from '../utils/CustomError';
import { HTTP_STATUS } from '../constants';

export const createGroupService = async (data: any, orgId: string) => {
  // Validate members belong to org
  if (data.members?.length > 0) {
    const validCount = await User.countDocuments({ 
        _id: { $in: data.members }, 
        'memberships.organizationId': orgId 
    });
    if (validCount !== data.members.length) {
      throw new CustomError('One or more members do not belong to this organization', HTTP_STATUS.BAD_REQUEST);
    }
  }

  return await Group.create({ ...data, organizationId: orgId });
};

export const getGroupsService = async (orgId: string) => {
  return await Group.find({ organizationId: orgId }).populate('members', 'firstName lastName email');
};

export const updateGroupService = async (groupId: string, data: any, orgId: string) => {
  const group = await Group.findOne({ _id: groupId, organizationId: orgId });
  if (!group) throw new CustomError('Group not found', HTTP_STATUS.NOT_FOUND);

  return await Group.findByIdAndUpdate(groupId, { $set: data }, { returnDocument: 'after' });
};

export const deleteGroupService = async (groupId: string, orgId: string) => {
  const group = await Group.findOne({ _id: groupId, organizationId: orgId });
  if (!group) throw new CustomError('Group not found', HTTP_STATUS.NOT_FOUND);

  // Remove from projects
  await Project.updateMany({ groups: groupId }, { $pull: { groups: groupId } });
  
  await Group.findByIdAndDelete(groupId);
};
