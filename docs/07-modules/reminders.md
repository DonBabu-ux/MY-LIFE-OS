# Reminders module

Purpose: create standalone time-based reminders independent of tasks.

- Migration: `017_reminders.ts` creates the `standalone_reminders` table additively.
- Shared types/validation: `shared/src/entities/StandaloneReminder.ts`, `shared/src/validators/reminder.schema.ts`.
- Data access: `app/src/db/repositories/reminderRepository.ts`.
- Service: `app/src/features/reminders/services/reminderService.ts` schedules/cancels native notifications.
- Screen: `app/src/features/reminders/screens/RemindersScreen.tsx`, route `Reminders` in the Plan tab.

Notification permission is requested explicitly. If native scheduling is unavailable, the reminder is still stored locally and the UI says it may not alert. No notification is silently scheduled.
