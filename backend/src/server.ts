import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import farmerRoutes from './routes/farmer.routes';
import organizationRoutes from './routes/organization.routes';
import smsRoutes from './routes/sms.routes';
import authRoutes from './routes/auth.routes';
import dashboardRoutes from './routes/dashboard.routes';

dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json()); // Allows us to read JSON data from the frontend

// Routes
app.use('/api/farmers', farmerRoutes);
app.use('/api/organizations', organizationRoutes);
app.use('/api/sms', smsRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);

// Health Check Route (Good for testing if the server is alive)
app.get('/', (req, res) => {
    res.send('AgriAssist SL API is running perfectly.');
});

// Global 404 Fallback
app.use((req, res) => {
    res.status(404).json({ error: `Route ${req.method} ${req.path} not found` });
});
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(` Server is running on http://localhost:${PORT}`);
});