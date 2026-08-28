import express from 'express';
import cors from 'cors';
import path from 'path';
import demoRouter from './routes/demo';
import intentsRouter from './routes/intents';
import solversRouter from './routes/solvers';
import executionsRouter from './routes/executions';

const app = express();
const PORT = process.env.PORT || 4000;

// Middleware
app.use(cors());
app.use(express.json());

// Serve static frontend files from 'files (1)' directory
app.use(express.static(path.join(__dirname, '../..', 'files (1)')));

// Routes
app.use('/', demoRouter); // Mounts GET /health and POST /api/demo/reset
app.use('/api/intents', intentsRouter);
app.use('/api/solvers', solversRouter);
app.use('/api/executions', executionsRouter);

// Start server
app.listen(PORT, () => {
  console.log(`Intent-Based Solver Marketplace backend running on port ${PORT}`);
});
