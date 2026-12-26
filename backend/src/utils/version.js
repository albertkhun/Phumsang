const fs = require('fs');
const path = require('path');

// Which commit this process is running, shown on /api/health so a deploy can
// be checked from a browser. Read from .git (the host clones the repo) once,
// at startup: pulling new code without restarting still shows the old commit,
// which is what is really running. Null when there is no .git folder.
const readCommit = (gitDir = path.join(__dirname, '../../../.git')) => {
  try {
    const read = (file) => fs.readFileSync(path.join(gitDir, file), 'utf8');
    const head = read('HEAD').trim();
    let hash = head;
    if (head.startsWith('ref: ')) {
      const ref = head.slice(5);
      try {
        hash = read(ref).trim();
      } catch {
        // Refs are moved into one file when git tidies up.
        const line = read('packed-refs').split('\n').find((l) => l.endsWith(` ${ref}`));
        hash = line ? line.split(' ')[0] : '';
      }
    }
    return /^[0-9a-f]{40}/.test(hash) ? hash.slice(0, 7) : null;
  } catch {
    return null;
  }
};

module.exports = { readCommit, commit: readCommit(), startedAt: new Date().toISOString() };
