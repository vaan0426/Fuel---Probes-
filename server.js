// FUEL CALIBRATION - Transpress (Fuel-Probe): стартира сървъра с базата в Neon.
import { createApp } from './lib/app.js';
import { pgStoreFromEnv } from './lib/store.js';

const store = await pgStoreFromEnv();
const app = await createApp({ store, secure: process.env.NODE_ENV !== 'development' });
const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`Fuel-Probe слуша на порт ${port}`));
