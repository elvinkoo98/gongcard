const config = require('./config');

if (config.databaseUrl) {
  module.exports = require('./postgres-database');
} else {
  module.exports = require('./json-database');
}
