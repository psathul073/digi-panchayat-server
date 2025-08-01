import express from 'express';
import cors from 'cors';
import env from 'dotenv';
import checkAuth from './Middleware/checkAuth.js';
import services from './Routes/Services.js';
import users from './Routes/Users.js';
import logs from './Routes/Logs.js';
import status from './Routes/Status.js';
import Requests from './Routes/Requests.js';

const app = express();
const PORT = 4000;
env.config();

app.use(cors({
    origin: process.env.FRONTEND_URL, // ✅ FULL URL with https
    credentials: true, // ✅ To send cookies
}));

app.use(express.json()); // Parses incoming JSON requests


app.set('trust proxy', 1); // Important for Render working...

app.use('/service', checkAuth, services); // service routes.
app.use('/users', checkAuth, users); // users routes.
app.use('/logs', checkAuth, logs); // logs routes.
app.use('/status', checkAuth, status); // status show routes.
app.use('/requests', checkAuth, Requests); // Requests route.

app.listen(PORT, () => console.log(`Server is running on ${PORT} ☑️`));