const NodeCache = require('node-cache');

// 60-second TTL; one shared instance for the whole process
module.exports = new NodeCache({ stdTTL: 60 });
