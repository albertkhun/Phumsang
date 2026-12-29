const { Transaction } = require('sequelize');
const { sequelize } = require('../config/db');

// MySQL rolled a transaction back because of other traffic, not because of
// anything the request did: running it again normally succeeds.
const isDeadlock = (err) => (err.parent || err.original || {}).code === 'ER_LOCK_DEADLOCK';
const isLockTimeout = (err) => (err.parent || err.original || {}).code === 'ER_LOCK_WAIT_TIMEOUT';

const MAX_ATTEMPTS = 5;

/**
 * Runs `work(t)` in a transaction, again from the start when MySQL reports a
 * deadlock. `work` must therefore load whatever it changes itself: a model
 * instance saved in a rolled-back attempt still looks saved.
 *
 * READ COMMITTED: checks see the latest committed rows, and searching for
 * rows that don't exist takes no gap locks (which is what makes bookings for
 * unrelated dates deadlock under MySQL's default level).
 */
const runTransaction = async (work) => {
  for (let attempt = 1; ; attempt += 1) {
    try {
      // eslint-disable-next-line no-await-in-loop
      return await sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED }, work);
    } catch (err) {
      if (!isDeadlock(err) || attempt >= MAX_ATTEMPTS) throw err;
      // eslint-disable-next-line no-await-in-loop
      await new Promise((resolve) => setTimeout(resolve, 20 * attempt + Math.random() * 30));
    }
  }
};

module.exports = { runTransaction, isDeadlock, isLockTimeout };
