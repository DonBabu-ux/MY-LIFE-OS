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
import m020 from './020_subscriptionstate';
import m021 from './021_packagecatalog';
import m022 from './022_trialhistory';
import m023 from './023_ai_usage_ledger';
import m024 from './024_aiusage_reservations';
import m025 from './025_notificationtemplates';
import m026 from './026_notificationhistory';
import m027 from './027_notificationpreferences';
import m028 from './028_analyticsevents';
import m029 from './029_analyticssessions';
import m030 from './030_devicediagnostics';
import m031 from './031_userengagement';
import m032 from './032_advertisingpreferences';
import m033 from './033_campaigninteractions';
import m034 from './034_subscriptioncache';
import m035 from './035_localentitlements';
import m036 from './036_ai_model_hub';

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
  { id: 20, sql: m020 },
  { id: 21, sql: m021 },
  { id: 22, sql: m022 },
  { id: 23, sql: m023 },
  { id: 24, sql: m024 },
  { id: 25, sql: m025 },
  { id: 26, sql: m026 },
  { id: 27, sql: m027 },
  { id: 28, sql: m028 },
  { id: 29, sql: m029 },
  { id: 30, sql: m030 },
  { id: 31, sql: m031 },
  { id: 32, sql: m032 },
  { id: 33, sql: m033 },
  { id: 34, sql: m034 },
  { id: 35, sql: m035 },
  { id: 36, sql: m036 },
];
