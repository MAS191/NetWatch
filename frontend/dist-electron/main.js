"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const path_1 = __importDefault(require("path"));
let mainWindow;
// IPC Handler for App Icons
electron_1.ipcMain.handle('get-app-icon', (_event, exePath) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        if (!exePath)
            return null;
        const icon = yield electron_1.app.getFileIcon(exePath);
        return icon.toDataURL();
    }
    catch (error) {
        console.error('Failed to get icon for:', exePath, error);
        return null;
    }
}));
// Helper for making requests with retry logic
const makeRequest = (url_1, ...args_1) => __awaiter(void 0, [url_1, ...args_1], void 0, function* (url, retries = 3) {
    for (let attempt = 1; attempt <= retries; attempt++) {
        try {
            return yield new Promise((resolve, reject) => {
                const request = electron_1.net.request(url);
                request.on('response', (response) => {
                    let data = '';
                    response.on('data', (chunk) => { data += chunk.toString(); });
                    response.on('end', () => {
                        try {
                            if (response.statusCode >= 200 && response.statusCode < 300) {
                                resolve(JSON.parse(data));
                            }
                            else {
                                resolve(null);
                            }
                        }
                        catch (e) {
                            resolve(null);
                        }
                    });
                    response.on('error', (err) => reject(err)); // Propagate to retry loop
                });
                request.on('error', (error) => {
                    reject(error); // Propagate to retry loop
                });
                request.end();
            });
        }
        catch (error) {
            console.warn(`Request failed [${url}] (Attempt ${attempt}/${retries}):`, error);
            if (attempt === retries) {
                return null;
            }
            // Wait a bit before retrying (exponential backoff: 500ms, 1000ms, 2000ms)
            yield new Promise(r => setTimeout(r, 500 * Math.pow(2, attempt - 1)));
        }
    }
    return null;
});
electron_1.ipcMain.handle('fetch-public-ip', () => __awaiter(void 0, void 0, void 0, function* () {
    return yield makeRequest('https://api.ipify.org?format=json');
}));
electron_1.ipcMain.handle('fetch-ip-info', (_event, ip) => __awaiter(void 0, void 0, void 0, function* () {
    return yield makeRequest(`https://api.iplocation.net/?ip=${ip}`);
}));
const isDev = process.env.NODE_ENV === 'development' || !electron_1.app.isPackaged;
function createWindow() {
    mainWindow = new electron_1.BrowserWindow({
        width: 1200,
        height: 800,
        frame: false, // Remove default title bar
        backgroundColor: '#0f172a', // Match app background
        titleBarStyle: 'hidden', // Hide native title bar but keep window controls overlay (optional, but frame: false is better for full custom)
        webPreferences: {
            preload: path_1.default.join(__dirname, 'preload.js'),
            nodeIntegration: true,
            contextIsolation: false,
        },
    });
    // Window Control Handlers
    electron_1.ipcMain.on('window-minimize', () => mainWindow === null || mainWindow === void 0 ? void 0 : mainWindow.minimize());
    electron_1.ipcMain.on('window-maximize', () => {
        if (mainWindow === null || mainWindow === void 0 ? void 0 : mainWindow.isMaximized()) {
            mainWindow.unmaximize();
        }
        else {
            mainWindow === null || mainWindow === void 0 ? void 0 : mainWindow.maximize();
        }
    });
    electron_1.ipcMain.on('window-close', () => mainWindow === null || mainWindow === void 0 ? void 0 : mainWindow.close());
    if (isDev) {
        mainWindow.loadURL('http://localhost:5173');
        mainWindow.webContents.openDevTools();
    }
    else {
        // Fallback for non-dev scenario, though we mostly expect dev usage now
        mainWindow.loadFile(path_1.default.join(__dirname, '../dist/index.html'));
    }
    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}
// Disable Autofill to silence DevTools warnings about missing features
electron_1.app.commandLine.appendSwitch('disable-features', 'Autofill,PasswordManager');
electron_1.app.whenReady().then(() => {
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
//# sourceMappingURL=main.js.map