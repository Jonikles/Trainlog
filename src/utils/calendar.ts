import { db } from '../db';
import type { Routine, RoutineDay, Run, Session } from '../types';
import { startOfLocalDay, startOfNextLocalDay } from './session';

/**
 * Calendar day status types for the routine calendar view
 */
export type CalendarDayStatus = 'pending' | 'completed' | 'skipped' | 'sick' | 'rest' | 'run';

/**
 * Calendar day data structure
 */
export interface CalendarDay {
  date: Date;
  templateId: string | null;
  templateName: string | null;
  sessionId: string | null;
  /** A run logged that day, shown when there was no gym session */
  runId: string | null;
  status: CalendarDayStatus;
}

/**
 * Whole calendar days from a to b in local time. Rounded so the 23/25-hour
 * days around DST transitions don't shift the result by one.
 */
function calendarDaysBetween(a: Date, b: Date): number {
  return Math.round((startOfLocalDay(b.getTime()) - startOfLocalDay(a.getTime())) / (24 * 60 * 60 * 1000));
}

/**
 * Get days in a month
 */
function getDaysInMonth(year: number, month: number): Date[] {
  const days: Date[] = [];
  const date = new Date(year, month, 1);
  while (date.getMonth() === month) {
    days.push(new Date(date));
    date.setDate(date.getDate() + 1);
  }
  return days;
}

/** Status for a calendar day given its scheduled template and the session that day */
function getDayStatus(templateId: string | null, session: Session | undefined): CalendarDayStatus {
  if (!templateId) return 'rest';
  // Only treat as completed if status is explicitly set or session has completedAt.
  // No session (past or future) shows as pending.
  if (session) return session.status ?? (session.completedAt ? 'completed' : 'pending');
  return 'pending';
}

/**
 * One calendar day. A gym session that day wins; otherwise a run slot is done
 * once a run is logged that day, and a run logged on a day without a planned
 * workout shows as done too.
 */
function buildDay(
  date: Date,
  slot: RoutineDay | null | undefined,
  session: Session | undefined,
  run: Run | undefined,
  templateName: (id: string) => string | null
): CalendarDay {
  const templateId = session ? session.templateId ?? null : slot?.templateId ?? null;
  const base = { date, templateId, templateName: templateId ? templateName(templateId) : null, sessionId: null, runId: null };
  if (session) return { ...base, sessionId: session.id, status: getDayStatus(templateId, session) };
  if (run && !templateId) return { ...base, templateName: 'Run', runId: run.id, status: 'completed' };
  if (slot?.run) return { ...base, templateName: 'Run', status: 'run' };
  return { ...base, status: getDayStatus(templateId, undefined) };
}

/** Runs that started between two times, by local day */
async function runsByDay(from: number, to: number): Promise<Map<number, Run>> {
  const runs = await db.runs.where('startedAt').between(from, to, true, false).toArray();
  const map = new Map<number, Run>();
  for (const r of runs) {
    const key = startOfLocalDay(r.startedAt);
    if (!map.has(key)) map.set(key, r);
  }
  return map;
}

/** Find the session (if any) that started on the given local day */
function findSessionOnDay(sessions: Session[], date: Date): Session | undefined {
  const dayStart = startOfLocalDay(date.getTime());
  const dayEnd = startOfNextLocalDay(date.getTime());
  return sessions.find((s) => s.startedAt >= dayStart && s.startedAt < dayEnd);
}

async function getTemplateMap(routine: Routine) {
  const templateIds = routine.schedule
    .map((d) => d.templateId)
    .filter((id): id is string => !!id);
  const templates = await db.templates.bulkGet(templateIds);
  return new Map(templates.filter(Boolean).map((t) => [t!.id, t!]));
}

/**
 * Calculate calendar days for a fixed routine
 * Maps day of week to template
 */
async function getFixedRoutineCalendar(
  routine: Routine,
  year: number,
  month: number
): Promise<CalendarDay[]> {
  const days = getDaysInMonth(year, month);
  const result: CalendarDay[] = [];

  // Get all sessions for this routine in this month (indexed range query)
  const startOfMonth = new Date(year, month, 1).getTime();
  const startOfNextMonth = new Date(year, month + 1, 1).getTime();

  const sessions = await db.sessions
    .where('startedAt')
    .between(startOfMonth, startOfNextMonth, true, false)
    .filter((s) => s.routineId === routine.id)
    .toArray();

  const templateMap = await getTemplateMap(routine);
  const runs = await runsByDay(startOfMonth, startOfNextMonth);

  for (const date of days) {
    const scheduleDay = routine.schedule.find((d) => d.dayIndex === date.getDay());
    result.push(
      buildDay(
        date,
        scheduleDay,
        findSessionOnDay(sessions, date),
        runs.get(startOfLocalDay(date.getTime())),
        (id) => templateMap.get(id)?.name ?? null
      )
    );
  }

  return result;
}

/**
 * Which schedule slot a rolling routine lands on for a day, counted in whole
 * days from today. A rolling routine has no fixed calendar: the saved
 * `currentPosition` is the next slot to do, and it moves on by one each day
 * (a workout, a skip, or a rest day passing). So today is `currentPosition`,
 * or tomorrow is if today's slot has already been dealt with.
 *
 * Returns null where the slot cannot be derived from the position: past days,
 * and today once it has been dealt with. Those come from the logged sessions.
 */
export function rollingSlotForDay(
  scheduleLength: number,
  currentPosition: number,
  daysFromToday: number,
  actedToday: boolean
): number | null {
  if (scheduleLength <= 0 || daysFromToday < 0) return null;
  if (daysFromToday === 0 && actedToday) return null;
  const offset = daysFromToday - (actedToday ? 1 : 0);
  return (((currentPosition + offset) % scheduleLength) + scheduleLength) % scheduleLength;
}

/**
 * Calculate calendar days for a rolling routine.
 * Past days show what was logged; today and later follow the saved position,
 * the same one Home uses for today's workout.
 */
async function getRollingRoutineCalendar(
  routine: Routine,
  year: number,
  month: number
): Promise<CalendarDay[]> {
  const days = getDaysInMonth(year, month);
  const result: CalendarDay[] = [];

  const startOfMonth = new Date(year, month, 1).getTime();
  const startOfNextMonth = new Date(year, month + 1, 1).getTime();
  const todayStart = startOfLocalDay(Date.now());
  const today = new Date(todayStart);

  // Finished sessions of this routine in this month, plus today's (which may be in another month)
  const sessions = await db.sessions
    .where('routineId')
    .equals(routine.id)
    .filter(
      (s) =>
        s.completedAt != null &&
        ((s.startedAt >= startOfMonth && s.startedAt < startOfNextMonth) || s.startedAt >= todayStart)
    )
    .toArray();
  sessions.sort((a, b) => a.startedAt - b.startedAt);

  const templateIds = new Set<string>();
  for (const d of routine.schedule) if (d.templateId) templateIds.add(d.templateId);
  for (const s of sessions) if (s.templateId) templateIds.add(s.templateId);
  const templates = await db.templates.bulkGet([...templateIds]);
  const templateMap = new Map(templates.filter(Boolean).map((t) => [t!.id, t!]));

  const actedToday = findSessionOnDay(sessions, today) !== undefined;
  const runs = await runsByDay(startOfMonth, startOfNextMonth);

  for (const date of days) {
    const session = findSessionOnDay(sessions, date);
    const slot = rollingSlotForDay(
      routine.schedule.length,
      routine.currentPosition ?? 0,
      calendarDaysBetween(today, date),
      actedToday
    );

    // A logged day shows what was actually done; otherwise the slot the position gives.
    // A past day with nothing logged had nothing due: missed workouts are logged as skipped.
    result.push(
      buildDay(
        date,
        slot !== null ? routine.schedule[slot] : null,
        session,
        runs.get(startOfLocalDay(date.getTime())),
        (id) => templateMap.get(id)?.name ?? null
      )
    );
  }

  return result;
}

/**
 * Get calendar data for a routine
 */
export async function getRoutineCalendar(
  routine: Routine,
  year: number,
  month: number
): Promise<CalendarDay[]> {
  if (routine.type === 'fixed') {
    return getFixedRoutineCalendar(routine, year, month);
  } else {
    return getRollingRoutineCalendar(routine, year, month);
  }
}
