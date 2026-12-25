export {
  type Database,
  openDatabase,
  readConfig,
  type Transaction,
} from "./app/database.ts";
export type { Dialect, Queries } from "./data/driver.ts";
export type { DatabaseConfig } from "./domain/config.ts";
export {
  CommitUnknown,
  type ConstraintKind,
  ConstraintViolation,
  DatabaseBusy,
  type DatabaseError,
  DatabaseUnavailable,
  InvalidConfig,
  NestedTransaction,
  QueryFailed,
} from "./domain/errors.ts";
