// Entry point for hosts that run a file at the repository root, such as
// HostStack's Pterodactyl panel (its "Main file" field is limited to 15
// characters and defaults to index.js). It just starts the backend; settings
// are read from the .env file next to this one.
require('./backend/src/server');
