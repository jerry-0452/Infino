import { Sprint } from '../models/Sprint';
import { Ticket } from '../models/Ticket';
import { User } from '../models/User';
import { CustomError } from '../utils/CustomError';
import { HTTP_STATUS } from '../constants';
import { startOfDay, endOfDay, eachDayOfInterval, format, isBefore, isAfter, isSameDay } from 'date-fns';
import { isDoneWorkflowStatus, isInProgressWorkflowStatus } from '../utils/ticketInsights';

export const getActiveSprintStatsService = async (projectId: string, orgId: string) => {
  const activeSprint = await Sprint.findOne({ 
    projectId, 
    organizationId: orgId,
    status: 'ACTIVE' 
  });

  if (!activeSprint) return null;

  const tickets = await Ticket.find({ 
    sprintId: activeSprint._id,
    organizationId: orgId,
    isDeleted: false,
  }).populate('assignedUsers', 'firstName lastName email photoUrl');

  // Basic Metrics
  const total = tickets.length;
  const done = tickets.filter(t => isDoneWorkflowStatus(t.status)).length;
  const inProgress = tickets.filter(t => isInProgressWorkflowStatus(t.status)).length;
  const stuck = tickets.filter(t => (t.priority === 'CRITICAL' || t.priority === 'HIGH') && !isDoneWorkflowStatus(t.status)).length;
  const completionRate = total > 0 ? Math.round((done / total) * 100) : 0;

  // Member Stats
  const memberSet = new Set();
  const members: any[] = [];
  tickets.forEach(t => {
    (t.assignedUsers || []).forEach((u: any) => {
      if (!memberSet.has(u._id)) {
        memberSet.add(u._id);
        members.push(u);
      }
    });
  });

  // Burn-down Data
  const days = eachDayOfInterval({
    start: new Date(activeSprint.startDate),
    end: new Date(activeSprint.endDate)
  });

  const burnDownData = days.map(day => {
    const dayEnd = endOfDay(day);
    // Ideal: linear decrease from total to 0
    const ideal = total - (total / (days.length - 1)) * days.indexOf(day);
    
    // Actual: total - tickets completed before or on this day
    const completedOnOrBefore = tickets.filter(t => 
      isDoneWorkflowStatus(t.status) && t.updatedAt && isBefore(new Date(t.updatedAt), dayEnd)
    ).length;
    
    const remaining = total - completedOnOrBefore;

    return {
      date: format(day, 'MMM d'),
      remaining: Math.max(0, remaining),
      ideal: Math.max(0, Math.round(ideal * 10) / 10)
    };
  });

  // Velocity Calculation (simple points/day estimate)
  const elapsedDays = days.filter(d => isBefore(d, new Date())).length;
  const velocity = elapsedDays > 0 ? (done / elapsedDays) : 0;

  // Team Morale Logic
  let moraleStatus = "Squad is maintaining steady progress.";
  if (velocity > (total / days.length) * 1.2) {
    moraleStatus = "Squad is currently overachieving target velocity.";
  } else if (velocity < (total / days.length) * 0.8 && elapsedDays > 3) {
    moraleStatus = "Pace is trailing. Strategic reallocation suggested.";
  }

  return {
    sprint: activeSprint,
    stats: {
      total,
      done,
      inProgress,
      stuck,
      completionRate,
      progress: completionRate,
      remainingDays: Math.max(0, differenceInDaysEx(new Date(activeSprint.endDate), new Date())),
    },
    members,
    burnDownData,
    insights: {
      velocity: velocity.toFixed(1),
      qaVerification: 75, // Sample placeholder or add actual QA status field logic
      morale: moraleStatus
    },
    missionLogs: tickets.map(t => ({
      _id: t._id,
      title: t.title,
      status: t.status,
      priority: t.priority,
      assignedUsers: t.assignedUsers || [],
    }))
  };
};

function differenceInDaysEx(dateLeft: Date, dateRight: Date): number {
  const diffTime = dateLeft.getTime() - dateRight.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}
