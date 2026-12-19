import { app, ipcMain, IpcMainInvokeEvent, shell, systemPreferences } from 'electron';
import path from 'path';
import MainUtils from './mainUtils';
import DataTableManager from './dataTable/dataTableManager';
import Constants from './constants';
import CommonUtils from './commonUtils';
import checkUpdateRequest from './utils/network/checkUpdate';
import createLogger from './utils/functions/createLogger';
import isValidAsarFile from './utils/functions/isValidAsarFile';
require('@electron/remote/main').initialize();
const say = require('say');

const logger = createLogger('main/ipcMainHelper.ts');
/**
 * ipc process 의 이벤트를 등록한다.
 * 실제 로직은 mainUtils 에서 동작한다.
 * MVC 의 Controller 와 비슷한 역할을 한다.
 * 추가하는 로직은 일반적으로 다음 프로세스에 들어갈 인자의 가공이다.
 *
 * main.js 에서 선언되어있다.
 * 이 클래스의 ipc event 들은 mainWindow, workspace 와 관련이 있다.
 */
new (class {
    constructor() {
        ipcMain.handle('saveProject', this.saveProject.bind(this));
        ipcMain.handle('loadProject', this.loadProject.bind(this));
        ipcMain.handle('resetDirectory', this.resetSaveDirectory.bind(this));
        ipcMain.handle('exportObject', this.exportObject.bind(this));
        ipcMain.handle('importObjects', this.importObjects.bind(this));
        ipcMain.handle('importObjectsFromResource', this.importObjectsFromResource.bind(this));
        ipcMain.handle('importPictures', this.importPictures.bind(this));
        ipcMain.handle('importPicturesFromResource', this.importPicturesFromResource.bind(this));
        ipcMain.handle('importPictureFromCanvas', this.importPictureFromCanvas.bind(this));
        ipcMain.handle('captureBlockImage', this.captureBlockImage.bind(this));
        ipcMain.handle('importSounds', this.importSounds.bind(this));
        ipcMain.handle('importSoundsFromResource', this.importSoundsFromResource.bind(this));
        ipcMain.handle('createTableInfo', this.createTables.bind(this));
        ipcMain.handle('getTable', this.getTable.bind(this));
        ipcMain.handle('staticDownload', this.staticDownload.bind(this));
        ipcMain.handle('tempResourceDownload', this.tempResourceDownload.bind(this));
        ipcMain.handle('saveExcel', this.saveExcel.bind(this));
        ipcMain.handle('writeFile', this.writeFile.bind(this));
        ipcMain.handle('openUrl', this.openUrl.bind(this));
        ipcMain.handle('checkUpdate', this.checkUpdate.bind(this));
        ipcMain.handle('quit', this.quitApplication.bind(this));
        ipcMain.handle('checkPermission', this.checkPermission.bind(this));
        ipcMain.handle('getOpenSourceText', () => ''); // 별다른 표기 필요없음
        ipcMain.handle('isValidAsarFile', this.checkIsValidAsarFile.bind(this));
        ipcMain.handle('saveSoundBuffer', this.saveSoundBuffer.bind(this));
        ipcMain.handle('run-tts', this.runTts.bind(this));
        ipcMain.handle('openAiLearningTrainWindow', this.openAiLearningTrainWindow.bind(this));
        ipcMain.handle('openAiLearningInputWindow', this.openAiLearningInputWindow.bind(this));
        ipcMain.handle('getEntryTables', this.getEntryTables.bind(this));
        ipcMain.handle('local-fetch', this.localFetch.bind(this));
        ipcMain.handle('saveAiModel', this.saveAiModel.bind(this));
        ipcMain.handle('loadAiModel', this.loadAiModel.bind(this));
        ipcMain.handle('getMyModels', this.getMyModels.bind(this));
        ipcMain.handle('deleteMyModel', this.deleteMyModel.bind(this));

        ipcMain.on('trainComplete', (event, modelData) => {
            const { BrowserWindow } = require('electron');
            const allWindows = BrowserWindow.getAllWindows();

            // Refine search: look for a window that is not the sender and has a valid webContents
            // In Entry Offline, the main window is the one that loads main.html
            const mainWindow = allWindows.find((win: any) => {
                try {
                    if (win.isDestroyed() || win.webContents.id === event.sender.id) {
                        return false;
                    }
                    const url = win.webContents.getURL();
                    return url && url.includes('main.html');
                } catch (e) {
                    return false;
                }
            }) || allWindows.find((win: any) => !win.isDestroyed() && win.webContents.id !== event.sender.id);

            if (mainWindow) {
                mainWindow.webContents.send('trainComplete-result', modelData);
            } else {
                console.error('[ipcMainHelper] Could not find recipient window for trainComplete!');
            }
        });

        // Relay spectrogram data from the speech input popup back to the main window
        ipcMain.on('speechInputResult', (event, specData) => {
            const { BrowserWindow } = require('electron');
            const allWindows = BrowserWindow.getAllWindows();
            const mainWindow = allWindows.find((win: any) => {
                try {
                    if (win.isDestroyed() || win.webContents.id === event.sender.id) return false;
                    const url = win.webContents.getURL();
                    return url && url.includes('main.html');
                } catch (e) { return false; }
            });
            if (mainWindow) {
                mainWindow.webContents.send('speechInputResult', specData);
            }
        });

        // Relay close event from the speech input popup back to the main window
        ipcMain.on('speechInputClose', (event) => {
            const { BrowserWindow } = require('electron');
            const allWindows = BrowserWindow.getAllWindows();
            const mainWindow = allWindows.find((win: any) => {
                try {
                    if (win.isDestroyed() || win.webContents.id === event.sender.id) return false;
                    const url = win.webContents.getURL();
                    return url && url.includes('main.html');
                } catch (e) { return false; }
            });
            if (mainWindow) {
                mainWindow.webContents.send('speechInputClose');
            }
        });
    }

    async runTts(event: IpcMainInvokeEvent, text: string, voiceName: string) {
        logger.verbose(`run-tts called with voice: ${voiceName}`);
        if (process.platform === 'darwin') {
            logger.warn('run-tts called on macOS, which is not supported for local TTS.');
            throw new Error('Local TTS is only supported on Windows.');
        }
        return new Promise((resolve, reject) => {
            try {
                say.speak(text, voiceName, 1.0, (err: any) => {
                    if (err) {
                        logger.warn(`run-tts say.speak failed with ${voiceName}, error: ${err}`);

                        // Fallback attempt with RHVoice prefix
                        logger.verbose(`run-tts trying RHVoice prefix: RHVoice ${voiceName}`);
                        say.speak(text, `RHVoice ${voiceName}`, 1.0, (err2: any) => {
                            if (err2) {
                                logger.error(`run-tts RHVoice prefix also failed: ${err2}`);
                                reject(err2);
                            } else {
                                resolve(true);
                            }
                        });
                    } else {
                        resolve(true);
                    }
                });
            } catch (e) {
                logger.error(`run-tts caught exception: ${e}`);
                reject(e);
            }
        });
    }

    async saveProject(event: IpcMainInvokeEvent, project: ObjectLike, targetPath: string) {
        logger.verbose(`saveProject called, ${targetPath}`);
        return await MainUtils.saveProject(project, targetPath);
    }

    async loadProject(event: IpcMainInvokeEvent, filePath: string) {
        logger.verbose(`loadProject called, ${filePath}`);
        try {
            return await MainUtils.loadProject(filePath);
        } catch (e) {
            logger.error('loadProject failed, ${e.message}');
            throw e;
        }
    }

    async resetSaveDirectory() {
        logger.verbose('resetSaveDirectory called');
        await MainUtils.resetSaveDirectory();
    }

    async exportObject(event: IpcMainInvokeEvent, filePath: string, object: any) {
        logger.verbose(`exportObject called, ${filePath}`);
        await MainUtils.exportObject(filePath, object);
    }

    async importObjects(event: IpcMainInvokeEvent, filePaths: string[]) {
        logger.verbose(`importObjects called, ${filePaths}`);
        if (!filePaths || filePaths.length === 0) {
            return [];
        }

        return await MainUtils.importObjects(filePaths);
    }

    async importObjectsFromResource(event: IpcMainInvokeEvent, objects: ObjectLike[]) {
        if (!objects || objects.length === 0) {
            logger.warn('importObjectsFromResource event called with no objects argument');
            return [];
        }

        return await MainUtils.importObjectsFromResource(objects);
    }

    // 외부 이미지 업로드시.
    async importPictures(event: IpcMainInvokeEvent, filePaths: string[]) {
        logger.verbose(`importPictures called ${filePaths}`);
        if (!filePaths || filePaths.length === 0) {
            return [];
        }

        return await MainUtils.importPicturesToTemp(filePaths, event.sender);
    }

    async importPicturesFromResource(event: IpcMainInvokeEvent, pictures: ObjectLike[]) {
        return await MainUtils.importPicturesFromResource(pictures);
    }

    async importPictureFromCanvas(event: IpcMainInvokeEvent, data: ObjectLike[]) {
        logger.verbose('importPictureFromCanvas called');
        return await MainUtils.importPictureFromCanvas(data);
    }

    async captureBlockImage(event: IpcMainInvokeEvent, images: any, filePath: string) {
        return await MainUtils.captureBlockImage(images, filePath);
    }

    async importSounds(event: IpcMainInvokeEvent, filePaths: string[]) {
        logger.verbose(`importSounds called ${filePaths}`);
        if (!filePaths || filePaths.length === 0) {
            return [];
        }

        return await MainUtils.importSoundsToTemp(filePaths);
    }

    async importSoundsFromResource(event: IpcMainInvokeEvent, sounds: ObjectLike[]) {
        return await MainUtils.importSoundsFromResource(sounds);
    }

    async createTables(event: IpcMainInvokeEvent, filePaths: string[]) {
        return await Promise.all(
            filePaths.map(DataTableManager.makeTableInfo.bind(DataTableManager))
        );
    }

    async getTable(event: IpcMainInvokeEvent, hashId: string) {
        return DataTableManager.getTable(hashId);
    }

    /**
     * main/static 아래의 데이터를 다운로드 한다.
     * @param event
     * @param {Array<string>}unresolvedFilePathArray separator 가 없는 경로 목록
     * @param targetFilePath
     */
    async staticDownload(
        event: IpcMainInvokeEvent,
        unresolvedFilePathArray: string[],
        targetFilePath: string
    ) {
        const resolvedFilePath = path.join(...unresolvedFilePathArray);
        const staticFilePath = path.resolve(
            app.getAppPath(),
            'src',
            'main',
            'static',
            resolvedFilePath
        );
        await MainUtils.downloadFile(staticFilePath, targetFilePath).catch((err) => {
            console.error(err);
        });
    }

    /**
     * temp 에 있는 리소스를 다운로드 한다. fileurl 이 있는 경우 이를 우선한다.
     * 이미지, 사운드 개별 다운로드에 사용된다.
     *
     * @param event
     * @param {Object}entryObject 다운로드할 엔트리 오브젝트 정보. fileurl 이 존재하면 이 경로를 우선한다.
     * @param {string=}type 경로를 결정할 타입. image, sound 중 하나
     * @param {string}targetFilePath
     */
    async tempResourceDownload(
        event: IpcMainInvokeEvent,
        entryObject: any,
        type: string,
        targetFilePath: string
    ) {
        let typedPath = '';
        if (entryObject.fileurl) {
            typedPath = entryObject.fileurl;
            // 기본 이미지 및 사운드인 경우 상대경로이므로 기준 위치 수정
            if (typedPath.startsWith('renderer')) {
                typedPath = path.resolve(app.getAppPath(), 'src', typedPath);
            } else if (typedPath.startsWith('../../..')) {
                typedPath = typedPath.replace('../../../', '');
                typedPath = path.resolve(app.getAppPath(), typedPath);
            }
        } else {
            switch (type) {
                case 'image':
                    typedPath = path.join(
                        Constants.tempImagePath(entryObject.filename),
                        CommonUtils.getFileNameWithExtension(entryObject, 'png')
                    );
                    break;
                case 'sound':
                    typedPath = path.join(
                        Constants.tempSoundPath(entryObject.filename),
                        CommonUtils.getFileNameWithExtension(entryObject, 'mp3')
                    );
                    break;
            }
        }

        if (typedPath === '') {
            throw new Error('invalid Type');
        } else {
            return await MainUtils.downloadFile(typedPath, targetFilePath);
        }
    }

    async saveExcel(event: IpcMainInvokeEvent, filePath: string, array: any[]) {
        return await MainUtils.saveExcel(filePath, array);
    }

    async writeFile(event: IpcMainInvokeEvent, data: any, filePath: string) {
        return await MainUtils.writeFile(data, filePath);
    }

    quitApplication() {
        app.quit();
    }

    async checkPermission(event: IpcMainInvokeEvent, type: 'microphone' | 'camera') {
        if (process.platform === 'darwin') {
            logger.info(`[MacOS] input Media ${type} permission requested,`);
            const accessStatus = systemPreferences.getMediaAccessStatus(type);
            if (accessStatus !== 'granted') {
                await systemPreferences.askForMediaAccess('microphone');
                await systemPreferences.askForMediaAccess('camera');
            }
        }
    }

    async checkIsValidAsarFile(event: IpcMainInvokeEvent) {
        try {
            const result = await isValidAsarFile();
            console.log('isValidAsarFile', result);
            return result;
        } catch (e) {
            console.log(e);
            return false;
        }
    }

    async checkUpdate() {
        const data = await checkUpdateRequest();
        return [global.sharedObject.version, data];
    }

    async saveSoundBuffer(event: IpcMainInvokeEvent, buffer: ArrayBuffer, prevFileUrl: string) {
        return MainUtils.saveSoundBuffer(buffer, prevFileUrl);
    }

    openUrl(event: IpcMainInvokeEvent, url: string) {
        logger.info(`openUrl called : ${url}`);
        shell.openExternal(url);
    }

    async openAiLearningTrainWindow(event: IpcMainInvokeEvent, lang: string = 'ko') {
        const { BrowserWindow } = require('electron');
        const trainWindow = new BrowserWindow({
            width: 1040,
            height: 700,
            show: true,
            webPreferences: {
                nodeIntegration: true,
                contextIsolation: false,
                preload: path.resolve(
                    app.getAppPath(),
                    'src',
                    'preload_build',
                    'preload.bundle.js'
                ),
            },
        });

        const remoteMain = require('@electron/remote/main');
        remoteMain.enable(trainWindow.webContents);

        const trainUrl = `file:///${path.resolve(
            app.getAppPath(),
            'src',
            'renderer',
            'views',
            'ai_model_selection.html'
        )}?lang=${lang}`;

        trainWindow.loadURL(trainUrl);
    }

    async openAiLearningInputWindow(event: IpcMainInvokeEvent, opts: { recordTime?: number; labels?: string[] } = {}) {
        const { BrowserWindow } = require('electron');
        const { recordTime = 3000, labels = [] } = opts;

        const inputWindow = new BrowserWindow({
            width: 500,
            height: 360,
            resizable: false,
            show: true,
            alwaysOnTop: true,
            webPreferences: {
                nodeIntegration: true,
                contextIsolation: false,
                preload: path.resolve(
                    app.getAppPath(),
                    'src',
                    'preload_build',
                    'preload.bundle.js'
                ),
            },
        });

        const remoteMain = require('@electron/remote/main');
        remoteMain.enable(inputWindow.webContents);

        const encodedLabels = encodeURIComponent(JSON.stringify(labels));
        const url = `file:///${path.resolve(
            app.getAppPath(),
            'src',
            'renderer',
            'views',
            'ai_learning_popup_speech.html'
        )}?recordTime=${recordTime}&labels=${encodedLabels}`;

        inputWindow.loadURL(url);
    }

    async getEntryTables() {
        const { BrowserWindow } = require('electron');
        const allWindows = BrowserWindow.getAllWindows();

        const mainWindow = allWindows.find((win: any) => {
            try {
                if (win.isDestroyed()) return false;
                const url = win.webContents.getURL();
                return url && (url.includes('main.html') || url.includes('entry.html'));
            } catch (e) {
                return false;
            }
        });

        if (mainWindow) {
            try {
                const result = await mainWindow.webContents.executeJavaScript(`
                    (function() {
                        try {
                            const E = window.Entry;
                            if (!E) return { error: 'Entry not found' };
                            
                            let tables = [];
                            
                            // 1. Try exportProject
                            if (typeof E.exportProject === 'function') {
                                const project = E.exportProject();
                                if (project && project.tables) {
                                    tables = project.tables;
                                }
                            }
                            
                            // 2. Try DataTable (Direct)
                            if (tables.length === 0 && E.DataTable) {
                                const dt = E.DataTable;
                                tables = dt.tables || dt._tables || dt.dataTables || [];
                            }
                            
                            // 3. Try playground.dataTable
                            if (tables.length === 0 && E.playground && E.playground.dataTable) {
                                const pdt = E.playground.dataTable;
                                tables = pdt.tables || pdt._tables || pdt.dataTables || [];
                                if (tables.length === 0 && typeof pdt.getSource === 'function') {
                                    tables = pdt.getSource();
                                }
                            }
                            
                            if (tables && Array.isArray(tables) && tables.length > 0) {
                                return {
                                    success: true,
                                    data: tables.map(t => {
                                        try {
                                            const obj = (typeof t.toJSON === 'function') ? t.toJSON() : t;
                                            return {
                                                id: obj.id || obj._id,
                                                name: obj.name,
                                                fields: obj.fields || (obj.table ? obj.table[0] : []),
                                                data: (function() {
                                                    const rawData = obj.origin || obj.rows || (obj.table ? obj.table.slice(1) : obj.data || []);
                                                    if (Array.isArray(rawData) && rawData.length > 0 && typeof rawData[0] === 'object' && rawData[0] !== null && 'value' in rawData[0]) {
                                                        return rawData.map(item => item.value);
                                                    }
                                                    return rawData;
                                                })()
                                            };
                                        } catch(e) {
                                            return { id: 'err', name: 'error' };
                                        }
                                    })
                                };
                            }
                            
                            return { error: 'No tables found' };
                        } catch (e) {
                            return { error: 'JS Error: ' + e.message };
                        }
                    })()
                `);

                if (result.success) {
                    return result.data;
                } else {
                    console.warn('[ipcMainHelper] getEntryTables failed:', result.error);
                    return [];
                }
            } catch (e) {
                return [];
            }
        }
        return [];
    }

    async localFetch(event: IpcMainInvokeEvent, urlStr: string) {
        logger.verbose(`local-fetch called: ${urlStr}`);
        const fs = require('fs');
        try {
            let requestPath = '';
            if (urlStr.includes('http://localhost')) {
                requestPath = urlStr.replace('http://localhost', '');
            } else if (urlStr.includes('renderer/resources/lib/tensorflow/models')) {
                requestPath = urlStr.split('renderer/resources/lib/tensorflow/models')[1];
            } else if (!urlStr.includes('://')) {
                // Relative paths from the speech popup, e.g. 'speech-commands/model.json'
                requestPath = urlStr;
            } else {
                throw new Error(`Invalid local fetch url: ${urlStr}`);
            }

            const filePath = path.join(
                app.getAppPath(),
                'src',
                'renderer',
                'resources',
                'lib',
                'tensorflow',
                'models',
                requestPath
            );
            
            if (!fs.existsSync(filePath)) {
                throw new Error(`File not found: ${filePath}`);
            }
            
            return fs.readFileSync(filePath);
        } catch (e) {
            logger.error(`local-fetch failed: ${e}`);
            throw e;
        }
    }

    private getMyModelsConfigPath() {
        const userDataPath = app.getPath('userData');
        return path.join(userDataPath, 'my_ai_models.json');
    }

    async getMyModels(event: IpcMainInvokeEvent) {
        const fs = require('fs');
        try {
            const configPath = this.getMyModelsConfigPath();
            if (fs.existsSync(configPath)) {
                return JSON.parse(fs.readFileSync(configPath, 'utf-8'));
            }
            return [];
        } catch (e: any) {
            logger.error(`getMyModels failed: ${e}`);
            return [];
        }
    }

    async deleteMyModel(event: IpcMainInvokeEvent, filePath: string) {
        const fs = require('fs');
        try {
            const configPath = this.getMyModelsConfigPath();
            if (fs.existsSync(configPath)) {
                let models = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
                models = models.filter((m: any) => m.filePath !== filePath);
                fs.writeFileSync(configPath, JSON.stringify(models));
                return { success: true };
            }
            return { success: false, error: 'Config not found' };
        } catch (e: any) {
            logger.error(`deleteMyModel failed: ${e}`);
            return { success: false, error: e.message };
        }
    }

    async saveAiModel(event: IpcMainInvokeEvent, modelData: any, defaultName: string) {
        const { dialog } = require('electron');
        const fs = require('fs');
        try {
            const baseName = String(defaultName || modelData?.name || 'model')
                .replace(/[\\/:*?"<>|]/g, '_')
                .trim() || 'model';
            const { filePath } = await dialog.showSaveDialog({
                title: 'Save AI Model',
                defaultPath: `${baseName}.entm`,
                filters: [{ name: 'Entry Model', extensions: ['entm'] }]
            });
            
            if (filePath) {
                fs.writeFileSync(filePath, JSON.stringify(modelData));
                
                // Track the saved model
                try {
                    const configPath = this.getMyModelsConfigPath();
                    let myModels = [];
                    if (fs.existsSync(configPath)) {
                        myModels = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
                    }
                    const newModelInfo = {
                        name: modelData.name || 'Unknown Model',
                        type: modelData.type || 'unknown',
                        filePath: filePath,
                        timestamp: Date.now()
                    };
                    const existingIdx = myModels.findIndex((m: any) => m.filePath === filePath);
                    if (existingIdx !== -1) myModels.splice(existingIdx, 1);
                    myModels.unshift(newModelInfo);
                    fs.writeFileSync(configPath, JSON.stringify(myModels));
                } catch (e: any) {
                    logger.error(`Failed to update my models config: ${e}`);
                }

                return { success: true, filePath };
            }
            return { success: false, canceled: true };
        } catch (e: any) {
            logger.error(`saveAiModel failed: ${e}`);
            return { success: false, error: e.message };
        }
    }

    async loadAiModel(event: IpcMainInvokeEvent, targetFilePath?: string) {
        const { dialog } = require('electron');
        const fs = require('fs');
        try {
            let selectedPath = targetFilePath;
            if (!selectedPath) {
                const { filePaths } = await dialog.showOpenDialog({
                    title: 'Load AI Model',
                    properties: ['openFile'],
                    filters: [{ name: 'Entry Model', extensions: ['entm'] }]
                });
                if (filePaths && filePaths.length > 0) {
                    selectedPath = filePaths[0];
                }
            }
            
            if (selectedPath) {
                if (!fs.existsSync(selectedPath)) {
                    return { success: false, error: 'File does not exist' };
                }
                const data = JSON.parse(fs.readFileSync(selectedPath, 'utf-8'));
                if (!data || typeof data !== 'object' || !data.type) {
                    return { success: false, error: 'Invalid .entm file (missing model type)' };
                }
                return { success: true, data };
            }
            return { success: false, canceled: true };
        } catch (e: any) {
            logger.error(`loadAiModel failed: ${e}`);
            return { success: false, error: e.message };
        }
    }
})();
