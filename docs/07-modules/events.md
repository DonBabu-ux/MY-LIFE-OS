# Events module

Purpose: create and browse calendar events with day, week and month views.

- Migration: `016_events.ts` creates the `events` table additively.
- Shared types/validation: `shared/src/entities/CalendarEvent.ts`, `shared/src/validators/event.schema.ts`.
- Data access: `app/src/db/repositories/eventRepository.ts`.
- Service: `app/src/features/events/services/eventService.ts`.
- Screen: `app/src/features/events/screens/EventsScreen.tsx`, route `Events` in the Plan tab.

Events are stored locally with ISO timestamps. No external calendar sync is performed.
