// This file is required for Expo/React Native SQLite migrations - https://orm.drizzle.team/quick-sqlite/expo

import journal from './meta/_journal.json';
import m0000 from './0000_brainy_exiles.sql';
import m0001 from './0001_unusual_ted_forrester.sql';
import m0002 from './0002_short_black_panther.sql';
import m0003 from './0003_chilly_nico_minoru.sql';
import m0004 from './0004_swift_warstar.sql';
import m0005 from './0005_expense_notes.sql';
import m0006 from './0006_sync_outbox.sql';
import m0007 from './0007_photo_storage.sql';
import m0008 from './0008_unread.sql';
import m0009 from './0009_trip_album.sql';
import m0010 from './0010_trip_lock.sql';
import m0011 from './0011_events.sql';

  export default {
    journal,
    migrations: {
      m0000,
m0001,
m0002,
m0003,
m0004,
m0005,
m0006,
m0007,
m0008,
m0009,
m0010,
m0011
    }
  }
  