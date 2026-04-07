import { io } from '../socket';
import { Notification } from '../models/Notification';
import { Project } from '../models/Project';
import { User } from '../models/User';

/**
 * Unified Notification Engine
 */
export const NotificationEngine = {
  
  /**
   * Notify a specific user
   */
  async notifyUser(recipientId: string | any, orgId: string, payload: {
    type: string;
    title: string;
    message: string;
    ticketId?: string;
    projectId?: string;
  }) {
    try {
      const notif = await Notification.create({
        ...payload,
        recipientId,
        organizationId: orgId,
        isRead: false
      });
      if (io) io.to(recipientId.toString()).emit('notification', notif);
      return notif;
    } catch (err) {
      console.error('NotificationEngine.notifyUser Error:', err);
    }
  },

  /**
   * Notify all members of a project
   */
  async notifyProject(projectId: string, orgId: string, payload: {
    type: string;
    title: string;
    message: string;
    ticketId?: string;
    excludeUserId?: string;
  }) {
    try {
      const project = await Project.findById(projectId).lean();
      if (!project) return;

      const recipients = new Set<string>([project.createdBy.toString()]);
      project.members?.forEach((m: any) => {
        if (m.userId) recipients.add(m.userId.toString());
      });

      if (payload.excludeUserId) recipients.delete(payload.excludeUserId);

      const notifications = await Promise.all([...recipients].map(uid => 
        Notification.create({
          ...payload,
          recipientId: uid,
          organizationId: orgId,
          projectId,
          isRead: false
        })
      ));

      notifications.forEach(notif => {
        if (io) io.to(notif.recipientId.toString()).emit('notification', notif);
      });
    } catch (err) {
      console.error('NotificationEngine.notifyProject Error:', err);
    }
  },

  /**
   * Notify all members of an organization
   */
  async notifyOrganization(orgId: string, payload: {
    type: string;
    title: string;
    message: string;
    projectId?: string;
    excludeUserId?: string;
  }) {
    try {
      // For large orgs, this should be a background job. For now, we'll fetch all users.
      const users = await User.find({ 'memberships.organizationId': orgId }).select('_id').lean();
      
      const recipients = users.map(u => u._id.toString());
      const filtered = payload.excludeUserId ? recipients.filter(id => id !== payload.excludeUserId) : recipients;

      const notifications = await Promise.all(filtered.map(uid => 
        Notification.create({
          ...payload,
          recipientId: uid,
          organizationId: orgId,
          isRead: false
        })
      ));

      notifications.forEach(notif => {
        if (io) io.to(notif.recipientId.toString()).emit('notification', notif);
      });
    } catch (err) {
      console.error('NotificationEngine.notifyOrganization Error:', err);
    }
  }
};
