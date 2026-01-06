import { app, BrowserWindow, ipcMain, net } from 'electron';
import path from 'path';

let mainWindow: BrowserWindow | null;

// IPC Handler for App Icons
ipcMain.handle('get-app-icon', async (_event, exePath) => {
  try {
    if (!exePath) return null;
    const icon = await app.getFileIcon(exePath);
    return icon.toDataURL();
  } catch (error) {
    console.error('Failed to get icon for:', exePath, error);
    return null;
  }
});

// Helper for making requests with retry logic
const makeRequest = async (url: string, retries = 3): Promise<any> => {
    for (let attempt = 1; attempt <= retries; attempt++) {
        try {
            return await new Promise((resolve, reject) => {
                const request = net.request(url);
                
                request.on('response', (response) => {
                    let data = '';
                    response.on('data', (chunk) => { data += chunk.toString(); });
                    response.on('end', () => {
                        try {
                            if (response.statusCode >= 200 && response.statusCode < 300) {
                                resolve(JSON.parse(data));
                            } else {
                                resolve(null);
                            }
                        } catch (e) {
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
        } catch (error) {
            console.warn(`Request failed [${url}] (Attempt ${attempt}/${retries}):`, error);
            if (attempt === retries) {
                return null;
            }
            // Wait a bit before retrying (exponential backoff: 500ms, 1000ms, 2000ms)
            await new Promise(r => setTimeout(r, 500 * Math.pow(2, attempt - 1)));
        }
    }
    return null;
};

ipcMain.handle('fetch-public-ip', async () => {
    return await makeRequest('https://api.ipify.org?format=json');
});

ipcMain.handle('fetch-ip-info', async (_event, ip) => {
    return await makeRequest(`https://api.iplocation.net/?ip=${ip}`);
});


const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    frame: false, // Remove default title bar
    backgroundColor: '#0f172a', // Match app background
    titleBarStyle: 'hidden', // Hide native title bar but keep window controls overlay (optional, but frame: false is better for full custom)
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

  // Window Control Handlers
  ipcMain.on('window-minimize', () => mainWindow?.minimize());
  ipcMain.on('window-maximize', () => {
    if (mainWindow?.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow?.maximize();
    }
  });
  ipcMain.on('window-close', () => mainWindow?.close());

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    // Fallback for non-dev scenario, though we mostly expect dev usage now
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Disable Autofill to silence DevTools warnings about missing features
app.commandLine.appendSwitch('disable-features', 'Autofill,PasswordManager');

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
