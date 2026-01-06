"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const child_process_1 = require("child_process");
let mainWindow;
let pythonProcess;
const PY_DIST_FOLDER = 'backend-dist'; // For built app
const PY_SRC_FOLDER = '../../backend'; // For dev
const PY_MODULE = 'app.main'; // Module to run
const isDev = process.env.NODE_ENV === 'development' || !electron_1.app.isPackaged;
function createWindow() {
    mainWindow = new electron_1.BrowserWindow({
        width: 1200,
        height: 800,
        webPreferences: {
            preload: path_1.default.join(__dirname, 'preload.js'),
            nodeIntegration: true,
            contextIsolation: false,
        },
    });
    if (isDev) {
        mainWindow.loadURL('http://localhost:5173');
        mainWindow.webContents.openDevTools();
    }
    else {
        mainWindow.loadFile(path_1.default.join(__dirname, '../dist/index.html'));
    }
    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}
function startPythonBackend() {
    var _a, _b;
    let scriptPath = path_1.default.join(__dirname, PY_SRC_FOLDER, 'app', 'main.py');
    let pythonExecutable = 'python';
    // Check for venv in dev mode
    const venvPython = path_1.default.resolve(__dirname, '../../backend/venv/Scripts/python.exe');
    if (fs_1.default.existsSync(venvPython)) {
        console.log("Using venv python:", venvPython);
        pythonExecutable = venvPython;
    }
    if (!isDev) {
        // In production, we might have a bundled executable or a specific python path
        // For this MVP, we assume python is available or bundled in a specific way
        // A common way is to bundle the backend as an executable using PyInstaller
        // and place it in resources.
        // scriptPath = path.join(process.resourcesPath, 'backend', 'netwatch-backend.exe');
        // pythonExecutable = scriptPath;
        console.log("Production mode: Python backend start logic needs to be adapted for packaging.");
    }
    console.log(`Starting Python backend: ${pythonExecutable} ${scriptPath}`);
    // We run the module app.main. 
    // When running from dist-electron/main.js, __dirname is frontend/dist-electron
    // We want to go to netwatch/backend
    const backendCwd = path_1.default.resolve(__dirname, '../../backend');
    console.log(`Backend CWD: ${backendCwd}`);
    pythonProcess = (0, child_process_1.spawn)(pythonExecutable, ['-m', 'app.main'], {
        cwd: backendCwd,
    });
    (_a = pythonProcess.stdout) === null || _a === void 0 ? void 0 : _a.on('data', (data) => {
        console.log(`[Python]: ${data}`);
    });
    (_b = pythonProcess.stderr) === null || _b === void 0 ? void 0 : _b.on('data', (data) => {
        console.error(`[Python Error]: ${data}`);
    });
    pythonProcess.on('close', (code) => {
        console.log(`Python process exited with code ${code}`);
    });
}
electron_1.app.whenReady().then(() => {
    startPythonBackend();
    createWindow();
    electron_1.app.on('activate', () => {
        if (electron_1.BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});
electron_1.app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        electron_1.app.quit();
    }
});
electron_1.app.on('will-quit', () => {
    if (pythonProcess) {
        pythonProcess.kill();
    }
});
//# sourceMappingURL=main.js.map