const { Sequelize } = require('sequelize');
const env = require('./env');

const options = {
  dialect: 'mysql',
  logging: env.db.logging ? (sql) => console.log(`[sql] ${sql}`) : false,
  // Store and read DATETIME columns as UTC.
  timezone: '+00:00',
  define: {
    // camelCase attributes in JS, snake_case columns in MySQL.
    underscored: true,
    charset: 'utf8mb4',
    collate: 'utf8mb4_unicode_ci',
  },
  dialectOptions: {
    // Return DECIMAL columns (prices, amounts) as JS numbers, not strings.
    decimalNumbers: true,
    ...(env.db.ssl ? { ssl: { rejectUnauthorized: true } } : {}),
  },
  pool: { max: env.db.poolMax, min: 0, acquire: 30000, idle: 10000 },
};

const sequelize = env.db.url
  ? new Sequelize(env.db.url, options)
  : new Sequelize(env.db.name, env.db.user, env.db.password, {
      ...options,
      host: env.db.host,
      port: env.db.port,
    });

// Upgrades existing tables in place: adds any column a model defines that the
// table doesn't have yet. Never alters or drops existing columns. Runs before
// sync() so new indexes can find their columns. Foreign keys for the added
// columns are attached afterwards, once every referenced table exists.
const addMissingColumns = async () => {
  const qi = sequelize.getQueryInterface();
  const pendingForeignKeys = [];

  for (const model of Object.values(sequelize.models)) {
    const table = model.getTableName();
    let existing;
    try {
      existing = await qi.describeTable(table);
    } catch {
      continue; // new table: sync() creates it whole
    }

    for (const attr of Object.values(model.rawAttributes)) {
      const column = attr.field;
      const { references, onDelete, onUpdate, ...definition } = attr;
      const current = existing[column];

      if (!current) {
        await qi.addColumn(table, column, { ...definition, primaryKey: false });
        // eslint-disable-next-line no-console
        console.log(`[db] Added column ${table}.${column}`);
        if (references) pendingForeignKeys.push({ table, column, references, onDelete, onUpdate });
        continue;
      }
      if (attr.primaryKey) continue;

      // Safe widening only: allow NULL where the model now does, and add new
      // ENUM values. Never narrows, renames or drops anything.
      const relaxNull = attr.allowNull !== false && current.allowNull === false;
      const dbEnum = /^ENUM\((.*)\)$/i.exec(String(current.type));
      const newEnumValues =
        dbEnum && Array.isArray(attr.values)
          ? attr.values.filter((v) => !dbEnum[1].split(',').map((x) => x.trim().replace(/^'|'$/g, '')).includes(v))
          : [];
      if (relaxNull || newEnumValues.length) {
        await qi.changeColumn(table, column, { ...definition, primaryKey: false, unique: false });
        // eslint-disable-next-line no-console
        console.log(
          `[db] Updated column ${table}.${column}` +
            `${relaxNull ? ' (now nullable)' : ''}${newEnumValues.length ? ` (+ ${newEnumValues.join(', ')})` : ''}`
        );
      }
    }
  }

  return async () => {
    for (const fk of pendingForeignKeys) {
      try {
        await qi.addConstraint(fk.table, {
          fields: [fk.column],
          type: 'foreign key',
          references: { table: fk.references.model, field: fk.references.key },
          onDelete: fk.onDelete,
          onUpdate: fk.onUpdate,
        });
      } catch (err) {
        // eslint-disable-next-line no-console
        console.warn(`[db] Could not add foreign key ${fk.table}.${fk.column}: ${err.message}`);
      }
    }
  };
};

// Waits for MySQL at boot (it can be slow to come up on a shared host)
// instead of crashing at once, which would make PM2 give up restarting.
const RETRY_DELAYS_MS = [2000, 5000, 10000, 20000, 30000];
const authenticateWithRetry = async () => {
  for (let attempt = 0; ; attempt += 1) {
    try {
      await sequelize.authenticate();
      return;
    } catch (err) {
      if (attempt >= RETRY_DELAYS_MS.length) throw err;
      const wait = RETRY_DELAYS_MS[attempt];
      const why = err.message || (err.parent && err.parent.code) || err.name;
      // eslint-disable-next-line no-console
      console.warn(`[db] MySQL not reachable (${why}); retrying in ${wait / 1000}s…`);
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
};

const connectDB = async () => {
  try {
    await authenticateWithRetry();
    // Registers every model and its associations.
    require('../models');
    if (env.db.sync) {
      const attachForeignKeys = await addMissingColumns();
      // Creates missing tables and indexes only. Never drops or alters columns.
      await sequelize.sync();
      await attachForeignKeys();
    }
    const { host, database } = sequelize.config;
    // eslint-disable-next-line no-console
    console.log(`[db] MySQL connected: ${host}/${database}`);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error(`[db] MySQL connection failed: ${err.message}`);
    process.exit(1);
  }
};

module.exports = { sequelize, connectDB };
