// Loaded before the browser (kit.js, `HUMMINGBIRD_AS`): it takes itself for that version, so that what is told after an update can be tried for any of them.
const { app } = require('electron'), set = app.setVersion.bind(app);
app.setVersion = () => set(process.env.HUMMINGBIRD_AS);
