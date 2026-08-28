"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const path_1 = __importDefault(require("path"));
const demo_1 = __importDefault(require("./routes/demo"));
const intents_1 = __importDefault(require("./routes/intents"));
const solvers_1 = __importDefault(require("./routes/solvers"));
const executions_1 = __importDefault(require("./routes/executions"));
const app = (0, express_1.default)();
const PORT = process.env.PORT || 4000;
// Middleware
app.use((0, cors_1.default)());
app.use(express_1.default.json());
// Serve static frontend files from 'files (1)' directory
app.use(express_1.default.static(path_1.default.join(__dirname, '../..', 'files (1)')));
// Routes
app.use('/', demo_1.default); // Mounts GET /health and POST /api/demo/reset
app.use('/api/intents', intents_1.default);
app.use('/api/solvers', solvers_1.default);
app.use('/api/executions', executions_1.default);
// Start server
app.listen(PORT, () => {
    console.log(`Intent-Based Solver Marketplace backend running on port ${PORT}`);
});
