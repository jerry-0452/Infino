import { Project } from '../models/Project';
import { Board } from '../models/Board';
import { TicketColumn } from '../models/TicketColumn';
import { Ticket } from '../models/Ticket';
import { Group } from '../models/Group';
import { User } from '../models/User';
import { CustomError } from '../utils/CustomError';
import { HTTP_STATUS } from '../constants';
import { NotificationEngine } from '../utils/notification';

export const createProjectService = async (data: { name: string; organizationId: string; description?: string }, userId: string) => {
  const project = await Project.create({
    ...data,
    createdBy: userId,
    members: [
      {
        userId,
        permissions: {
          canViewTickets: true,
          canCreateTickets: true,
          canEditTickets: true,
          canDeleteTickets: true,
          canAssignTickets: true,
          canManageMetadata: true,
          canInviteMembers: true,
        },
      },
    ],
  });

  const board = await Board.create({
    name: `${data.name} Board`,
    description: 'Default board',
    color: '#6d4aa2',
    projectId: (project as any)._id,
    organizationId: data.organizationId,
    createdBy: userId,
    order: 0,
  });

  const defaultColumns = ['To Do', 'In Progress', 'QA', 'Done'];
  const COLUMN_WIDTH = 258;
  const COLUMN_GAP = 14;
  const DEFAULT_TOP = 12;

  await Promise.all(
    defaultColumns.map((name, index) =>
      TicketColumn.create({
        name,
        order: index,
        projectId: (project as any)._id,
        boardId: board._id,
        organizationId: data.organizationId,
        posX: index * (COLUMN_WIDTH + COLUMN_GAP),
        posY: DEFAULT_TOP
      })
    )
  );

  return project;
};

export const getProjectsService = async (orgId: string, userId: string) => {
  // SaaS Multi-tenancy: Show projects user has access to
  // User has access if they are ADMIN of org OR they/their group is a member of project
  const user = await User.findById(userId);
  if (!user) throw new CustomError('User not found', HTTP_STATUS.UNAUTHORIZED);

  const orgMembership = user.memberships.find(m => String(m.organizationId) === String(orgId));
  if (!orgMembership) throw new CustomError('User not in organization', HTTP_STATUS.FORBIDDEN);

  if (orgMembership.role === 'ADMIN') {
    return await Project.find({ organizationId: orgId });
  }

  // Find groups user belongs to
  const userGroups = await Group.find({ organizationId: orgId, members: userId }).select('_id');
  const groupIds = userGroups.map(g => (g as any)._id);

  return await Project.find({
    organizationId: orgId,
    $or: [
      { 'members.userId': userId },
      { groups: { $in: groupIds } }
    ]
  });
};

export const updateProjectMembersService = async (projectId: string, payload: { userIds?: string[], groupIds?: string[] }, orgId: string) => {
  const project = await Project.findOne({ _id: projectId, organizationId: orgId });
  if (!project) throw new CustomError('Project not found', HTTP_STATUS.NOT_FOUND);

  const oldMemberIds = new Set(project.members.map(m => String(m.userId)));

  if (payload.userIds) {
    const newMemberIds = payload.userIds.filter(id => !oldMemberIds.has(id));

    // Merge existing members or create new with defaults
    const newMembers = payload.userIds.map(uid => {
      const existing = project.members.find(m => String(m.userId) === uid);
      if (existing) return existing;
      return { 
        userId: uid, 
        permissions: { 
          canViewTickets: true, 
          canCreateTickets: true, 
          canEditTickets: true, 
          canDeleteTickets: false,
          canAssignTickets: true,
          canManageMetadata: false,
          canInviteMembers: false,
        } 
      };
    });
    project.members = newMembers as any;

    // Notify NEW members
    newMemberIds.forEach(uid => {
      NotificationEngine.notifyUser(uid, orgId, {
        type: 'PROJECT_ASSIGNMENT',
        title: 'Access Granted',
        message: `DEPLOYMENT: You have been assigned to Project: ${project.name}. Code access initialized.`,
        projectId: String(project._id)
      });
    });
  }

  if (payload.groupIds) {
    project.groups = payload.groupIds;
  }

  await project.save();
  return project;
};

export const updateMemberPermissionsService = async (projectId: string, userId: string, permissions: any, orgId: string) => {
   const project = await Project.findOne({ _id: projectId, organizationId: orgId });
   if (!project) throw new CustomError('Project not found', HTTP_STATUS.NOT_FOUND);
 
   const member = project.members.find(m => String(m.userId) === String(userId));
   if (!member) throw new CustomError('Member not in project', HTTP_STATUS.NOT_FOUND);
 
   member.permissions = { ...member.permissions, ...permissions } as any;
   await project.save();
   return project;
};

export const getProjectByIdService = async (projectId: string, orgId: string) => {
  const project = await Project.findOne({ _id: projectId, organizationId: orgId })
    .populate('members.userId', 'firstName lastName email')
    .populate('groups', 'name');
  if (!project) throw new CustomError('Project not found', HTTP_STATUS.NOT_FOUND);
  return project;
};

export const updateProjectService = async (projectId: string, updateData: any, userId: string) => {
  const project = await Project.findByIdAndUpdate(projectId, updateData, { returnDocument: 'after' });
  if (!project) throw new CustomError('Project not found', HTTP_STATUS.NOT_FOUND);
  return project;
};

export const deleteProjectService = async (projectId: string, userId: string) => {
  const project = await Project.findByIdAndDelete(projectId);
  if (!project) throw new CustomError('Project not found', HTTP_STATUS.NOT_FOUND);
  await Board.deleteMany({ projectId });
  await TicketColumn.deleteMany({ projectId });
  await Ticket.deleteMany({ projectId });
  return project;
};
