import m001 from './001_init';
import m002 from './002_finance';
import m003 from './003_receipts';
import m004 from './004_shopping';
import m005 from './005_notes_diary';
import m006 from './006_planner';
import m007 from './007_usage_activity';
import m008 from './008_contacts';
import m009 from './009_sync';
import m010 from './010_local_intelligence';
import m011 from './011_ai';
import m012 from './012_office';
import m013 from './013_budgets';
import m014 from './014_investments';
import m015 from './015_recurring_income';
import m016 from './016_events';
import m017 from './017_reminders';
import m018 from './018_mpesaaccount';
import m019 from './019_users';

export const migrations = [
  { id: 1, sql: m001 },
  { id: 2, sql: m002 },
  { id: 3, sql: m003 },
  { id: 4, sql: m004 },
  { id: 5, sql: m005 },
  { id: 6, sql: m006 },
  { id: 7, sql: m007 },
  { id: 8, sql: m008 },
  { id: 9, sql: m009 },
  { id: 10, sql: m010 },
  { id: 11, sql: m011 },
  { id: 12, sql: m012 },
  { id: 13, sql: m013 },
  { id: 14, sql: m014 },
  { id: 15, sql: m015 },
  { id: 16, sql: m016 },
  { id: 17, sql: m017 },
  { id: 18, sql: m018 },
  { id: 19, sql: m019 },
];
