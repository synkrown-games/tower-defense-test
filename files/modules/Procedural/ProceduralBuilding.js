class ProceduralBuilding extends Module {
    static namespace = "Procedural,Rendering,Drawing";
    static allowMultiple = false;
    static color = "#6a5a4aff";

    static getIcon() {
        return '🏠';
    }
    
    static getDescription() {
        return 'Generates procedural top-down view buildings with rooftops, chimneys, and details';
    }

    constructor() {
        super();

        // Seed for randomization
        this.seed = 12345;
        this.randomizeSeed = false;

        // Building type
        this.buildingStyle = "house"; // house, shop, tavern, castle, tower, barn, temple, ruins
        this.width = 80;
        this.height = 60;
        this.sizeVariation = 0.1;

        // Roof settings
        this.roofStyle = "peaked"; // peaked, flat, domed, thatched, tiled, slanted
        this.roofColor = "#8a4a3a";
        this.roofColorSecondary = "#7a3a2a";
        this.roofHighlight = "#9a5a4a";
        this.roofRidgeVisible = true;
        this.roofRidgeColor = "#6a3a2a";
        this.roofOverhang = 5;

        // Walls (visible edges from top-down)
        this.wallVisible = true;
        this.wallHeight = 8;
        this.wallColor = "#c4a882";
        this.wallColorDark = "#a48862";
        this.wallStyle = "stone"; // stone, wood, brick, plaster

        // Chimney
        this.chimneyEnabled = true;
        this.chimneyCount = 1;
        this.chimneySize = 8;
        this.chimneyColor = "#5a4a4a";
        this.chimneySmoke = true;
        this.chimneySmokeColor = "#888888";

        // Windows (skylights visible from top)
        this.skylightEnabled = true;
        this.skylightCount = 2;
        this.skylightSize = 6;
        this.skylightColor = "#88ccff";
        this.skylightGlow = true;

        // Door canopy/entrance marker
        this.entranceVisible = true;
        this.entranceWidth = 15;
        this.entranceDepth = 8;
        this.entranceSide = "south"; // north, south, east, west
        this.entranceColor = "#6a4a3a";

        // Details
        this.showWeathering = true;
        this.weatheringIntensity = 0.3;
        this.showMoss = false;
        this.mossAmount = 0.2;
        this.mossColor = "#4a6a4a";
        this.showRoofTiles = true;
        this.tileRows = 6;

        // Tower specific
        this.towerBattlements = true;
        this.battlementCount = 8;
        this.battlementSize = 6;

        // Castle specific
        this.castleTowers = true;
        this.castleTowerCount = 4;
        this.castleTowerSize = 20;
        this.castleFlag = true;
        this.flagColor = "#cc3333";

        // Temple specific
        this.templeColumns = true;
        this.columnCount = 6;
        this.templeGlow = true;
        this.templeGlowColor = "#ffdd88";

        // Ruins specific
        this.ruinsDecay = 0.5;
        this.ruinsDebris = true;

        // Shading
        this.lightAngle = 315;
        this.lightIntensity = 0.4;
        this.ambientOcclusion = true;
        this.aoIntensity = 0.3;

        // Outline
        this.showOutline = true;
        this.outlineWidth = 2;
        this.outlineColor = "#3a2a2a";

        // Shadow
        this.showShadow = true;
        this.shadowOpacity = 0.4;
        this.shadowBlur = 8;
        this.shadowOffsetX = 6;
        this.shadowOffsetY = 8;
        this.shadowColor = "#000000";

        // Internal state
        this._cachedSeed = null;
        this._roofTiles = [];
        this._skylights = [];
        this._chimneys = [];
        this._weatheringSpots = [];
        this._mossPatches = [];
        this._debris = [];
        this._smokeParticles = [];

        // Canvas caching for performance (disabled when smoke is active)
        this._cachedCanvas = null;
        this._cachedCtx = null;
        this._cacheValid = false;
        this._cacheKey = null;
        this.enableCaching = true;

        //this._generateBuilding();
    }

    getPropertyMetadata() {
        return [
            // ═══════════════════════════════════════════════════════════════
            // 🎲 RANDOMIZATION
            // ═══════════════════════════════════════════════════════════════
            { type: 'groupStart', label: '🎲 Randomization' },
                { key: 'seed', label: 'Seed', type: 'number', min: 0, max: 999999 },
                { key: 'randomizeSeed', label: 'Randomize on Start', type: 'boolean' },
                { key: 'enableCaching', label: 'Enable Caching', type: 'boolean', hint: 'Cache rendering (auto-disabled with smoke)' },
                { type: 'button', label: '🎲 Randomize Now', action: 'randomizeAll' },
                { type: 'button', label: '🔄 Regenerate', action: 'regenerate' },
            { type: 'groupEnd' },

            // ═══════════════════════════════════════════════════════════════
            // 🏠 BUILDING TYPE
            // ═══════════════════════════════════════════════════════════════
            { type: 'groupStart', label: '🏠 Building Type' },
                { key: 'buildingStyle', label: 'Style', type: 'select', options: ['house', 'shop', 'tavern', 'castle', 'tower', 'barn', 'temple', 'ruins'] },
                { key: 'width', label: 'Width', type: 'number', min: 30, max: 200 },
                { key: 'height', label: 'Height', type: 'number', min: 30, max: 200 },
                { key: 'sizeVariation', label: 'Size Variation', type: 'slider', min: 0, max: 0.3, step: 0.01 },
            { type: 'groupEnd' },

            // ═══════════════════════════════════════════════════════════════
            // 🏚️ ROOF
            // ═══════════════════════════════════════════════════════════════
            { type: 'groupStart', label: '🏚️ Roof' },
                { key: 'roofStyle', label: 'Style', type: 'select', options: ['peaked', 'flat', 'domed', 'thatched', 'tiled', 'slanted'] },
                { key: 'roofColor', label: 'Color', type: 'color' },
                { key: 'roofColorSecondary', label: 'Secondary', type: 'color' },
                { key: 'roofHighlight', label: 'Highlight', type: 'color' },
                { key: 'roofRidgeVisible', label: 'Show Ridge', type: 'boolean' },
                { key: 'roofRidgeColor', label: 'Ridge Color', type: 'color', showIf: { roofRidgeVisible: true } },
                { key: 'roofOverhang', label: 'Overhang', type: 'number', min: 0, max: 15 },
                { key: 'showRoofTiles', label: 'Show Tiles', type: 'boolean' },
                { key: 'tileRows', label: 'Tile Rows', type: 'number', min: 2, max: 12, showIf: { showRoofTiles: true } },
            { type: 'groupEnd' },

            // ═══════════════════════════════════════════════════════════════
            // 🧱 WALLS
            // ═══════════════════════════════════════════════════════════════
            { type: 'groupStart', label: '🧱 Walls' },
                { key: 'wallVisible', label: 'Visible', type: 'boolean' },
                { key: 'wallHeight', label: 'Height', type: 'number', min: 3, max: 20, showIf: { wallVisible: true } },
                { key: 'wallStyle', label: 'Style', type: 'select', options: ['stone', 'wood', 'brick', 'plaster'], showIf: { wallVisible: true } },
                { key: 'wallColor', label: 'Color', type: 'color', showIf: { wallVisible: true } },
                { key: 'wallColorDark', label: 'Shadow Color', type: 'color', showIf: { wallVisible: true } },
            { type: 'groupEnd' },

            // ═══════════════════════════════════════════════════════════════
            // 🔥 CHIMNEY
            // ═══════════════════════════════════════════════════════════════
            { type: 'groupStart', label: '🔥 Chimney' },
                { key: 'chimneyEnabled', label: 'Enabled', type: 'boolean' },
                { key: 'chimneyCount', label: 'Count', type: 'number', min: 1, max: 4, showIf: { chimneyEnabled: true } },
                { key: 'chimneySize', label: 'Size', type: 'number', min: 4, max: 15, showIf: { chimneyEnabled: true } },
                { key: 'chimneyColor', label: 'Color', type: 'color', showIf: { chimneyEnabled: true } },
                { key: 'chimneySmoke', label: 'Smoke', type: 'boolean', showIf: { chimneyEnabled: true } },
                { key: 'chimneySmokeColor', label: 'Smoke Color', type: 'color', showIf: (m) => m.chimneyEnabled && m.chimneySmoke },
            { type: 'groupEnd' },

            // ═══════════════════════════════════════════════════════════════
            // 🪟 SKYLIGHTS
            // ═══════════════════════════════════════════════════════════════
            { type: 'groupStart', label: '🪟 Skylights' },
                { key: 'skylightEnabled', label: 'Enabled', type: 'boolean' },
                { key: 'skylightCount', label: 'Count', type: 'number', min: 1, max: 6, showIf: { skylightEnabled: true } },
                { key: 'skylightSize', label: 'Size', type: 'number', min: 3, max: 12, showIf: { skylightEnabled: true } },
                { key: 'skylightColor', label: 'Color', type: 'color', showIf: { skylightEnabled: true } },
                { key: 'skylightGlow', label: 'Glow', type: 'boolean', showIf: { skylightEnabled: true } },
            { type: 'groupEnd' },

            // ═══════════════════════════════════════════════════════════════
            // 🚪 ENTRANCE
            // ═══════════════════════════════════════════════════════════════
            { type: 'groupStart', label: '🚪 Entrance' },
                { key: 'entranceVisible', label: 'Visible', type: 'boolean' },
                { key: 'entranceSide', label: 'Side', type: 'select', options: ['north', 'south', 'east', 'west'], showIf: { entranceVisible: true } },
                { key: 'entranceWidth', label: 'Width', type: 'number', min: 8, max: 30, showIf: { entranceVisible: true } },
                { key: 'entranceDepth', label: 'Depth', type: 'number', min: 4, max: 15, showIf: { entranceVisible: true } },
                { key: 'entranceColor', label: 'Color', type: 'color', showIf: { entranceVisible: true } },
            { type: 'groupEnd' },

            // ═══════════════════════════════════════════════════════════════
            // 🏰 CASTLE SETTINGS
            // ═══════════════════════════════════════════════════════════════
            { type: 'groupStart', label: '🏰 Castle Settings', showIf: { buildingStyle: 'castle' } },
                { key: 'castleTowers', label: 'Corner Towers', type: 'boolean' },
                { key: 'castleTowerCount', label: 'Tower Count', type: 'number', min: 2, max: 6, showIf: { castleTowers: true } },
                { key: 'castleTowerSize', label: 'Tower Size', type: 'number', min: 10, max: 40, showIf: { castleTowers: true } },
                { key: 'castleFlag', label: 'Show Flag', type: 'boolean' },
                { key: 'flagColor', label: 'Flag Color', type: 'color', showIf: { castleFlag: true } },
            { type: 'groupEnd' },

            // ═══════════════════════════════════════════════════════════════
            // 🗼 TOWER SETTINGS
            // ═══════════════════════════════════════════════════════════════
            { type: 'groupStart', label: '🗼 Tower Settings', showIf: { buildingStyle: 'tower' } },
                { key: 'towerBattlements', label: 'Battlements', type: 'boolean' },
                { key: 'battlementCount', label: 'Count', type: 'number', min: 4, max: 16, showIf: { towerBattlements: true } },
                { key: 'battlementSize', label: 'Size', type: 'number', min: 3, max: 12, showIf: { towerBattlements: true } },
            { type: 'groupEnd' },

            // ═══════════════════════════════════════════════════════════════
            // ⛪ TEMPLE SETTINGS
            // ═══════════════════════════════════════════════════════════════
            { type: 'groupStart', label: '⛪ Temple Settings', showIf: { buildingStyle: 'temple' } },
                { key: 'templeColumns', label: 'Columns', type: 'boolean' },
                { key: 'columnCount', label: 'Column Count', type: 'number', min: 4, max: 12, showIf: { templeColumns: true } },
                { key: 'templeGlow', label: 'Inner Glow', type: 'boolean' },
                { key: 'templeGlowColor', label: 'Glow Color', type: 'color', showIf: { templeGlow: true } },
            { type: 'groupEnd' },

            // ═══════════════════════════════════════════════════════════════
            // 🏚️ RUINS SETTINGS
            // ═══════════════════════════════════════════════════════════════
            { type: 'groupStart', label: '🏚️ Ruins Settings', showIf: { buildingStyle: 'ruins' } },
                { key: 'ruinsDecay', label: 'Decay Amount', type: 'slider', min: 0.1, max: 1, step: 0.05 },
                { key: 'ruinsDebris', label: 'Show Debris', type: 'boolean' },
            { type: 'groupEnd' },

            // ═══════════════════════════════════════════════════════════════
            // 🌿 WEATHERING
            // ═══════════════════════════════════════════════════════════════
            { type: 'groupStart', label: '🌿 Weathering' },
                { key: 'showWeathering', label: 'Show Weathering', type: 'boolean' },
                { key: 'weatheringIntensity', label: 'Intensity', type: 'slider', min: 0, max: 1, step: 0.05, showIf: { showWeathering: true } },
                { key: 'showMoss', label: 'Show Moss', type: 'boolean' },
                { key: 'mossAmount', label: 'Moss Amount', type: 'slider', min: 0, max: 0.5, step: 0.05, showIf: { showMoss: true } },
                { key: 'mossColor', label: 'Moss Color', type: 'color', showIf: { showMoss: true } },
            { type: 'groupEnd' },

            // ═══════════════════════════════════════════════════════════════
            // 💡 SHADING
            // ═══════════════════════════════════════════════════════════════
            { type: 'groupStart', label: '💡 Shading' },
                { key: 'lightAngle', label: 'Light Angle', type: 'number', min: 0, max: 360 },
                { key: 'lightIntensity', label: 'Light Intensity', type: 'slider', min: 0, max: 1, step: 0.05 },
                { key: 'ambientOcclusion', label: 'Ambient Occlusion', type: 'boolean' },
                { key: 'aoIntensity', label: 'AO Intensity', type: 'slider', min: 0, max: 1, step: 0.05, showIf: { ambientOcclusion: true } },
            { type: 'groupEnd' },

            // ═══════════════════════════════════════════════════════════════
            // ✏️ OUTLINE
            // ═══════════════════════════════════════════════════════════════
            { type: 'groupStart', label: '✏️ Outline' },
                { key: 'showOutline', label: 'Show Outline', type: 'boolean' },
                { key: 'outlineWidth', label: 'Width', type: 'number', min: 1, max: 6, showIf: { showOutline: true } },
                { key: 'outlineColor', label: 'Color', type: 'color', showIf: { showOutline: true } },
            { type: 'groupEnd' },

            // ═══════════════════════════════════════════════════════════════
            // 🌑 SHADOW
            // ═══════════════════════════════════════════════════════════════
            { type: 'groupStart', label: '🌑 Shadow' },
                { key: 'showShadow', label: 'Show Shadow', type: 'boolean' },
                { key: 'shadowColor', label: 'Color', type: 'color', showIf: { showShadow: true } },
                { key: 'shadowOpacity', label: 'Opacity', type: 'slider', min: 0, max: 1, step: 0.01, showIf: { showShadow: true } },
                { key: 'shadowBlur', label: 'Blur', type: 'number', min: 0, max: 20, showIf: { showShadow: true } },
                { key: 'shadowOffsetX', label: 'Offset X', type: 'number', min: -30, max: 30, showIf: { showShadow: true } },
                { key: 'shadowOffsetY', label: 'Offset Y', type: 'number', min: -30, max: 30, showIf: { showShadow: true } },
            { type: 'groupEnd' },

            // ═══════════════════════════════════════════════════════════════
            // 📦 PRESETS
            // ═══════════════════════════════════════════════════════════════
            { type: 'groupStart', label: '📦 Presets' },
                { type: 'button', label: '🏠 Cottage', action: 'presetCottage' },
                { type: 'button', label: '🏪 Shop', action: 'presetShop' },
                { type: 'button', label: '🍺 Tavern', action: 'presetTavern' },
                { type: 'button', label: '🏰 Castle', action: 'presetCastle' },
                { type: 'button', label: '🗼 Watchtower', action: 'presetWatchtower' },
                { type: 'button', label: '🏚️ Barn', action: 'presetBarn' },
                { type: 'button', label: '⛪ Temple', action: 'presetTemple' },
                { type: 'button', label: '🏚️ Ruins', action: 'presetRuins' },
                { type: 'button', label: '🏔️ Stone House', action: 'presetStoneHouse' },
                { type: 'button', label: '🌿 Overgrown', action: 'presetOvergrown' },
            { type: 'groupEnd' },
        ];
    }

    // Seeded random
    _seededRandom() {
        this._currentSeed = (this._currentSeed * 1103515245 + 12345) & 0x7fffffff;
        return this._currentSeed / 0x7fffffff;
    }

    _initSeed(seed) {
        this._currentSeed = seed || this.seed;
    }

    // Actions
    randomizeAll() {
        this.seed = Math.floor(Math.random() * 999999);
        this._generateBuilding();
        this._refreshInspector();
    }

    regenerate() {
        this._generateBuilding();
        this._refreshInspector();
    }

    // Presets
    presetCottage() {
        this.buildingStyle = "house";
        this.width = 60;
        this.height = 50;
        this.roofStyle = "thatched";
        this.roofColor = "#8a7a5a";
        this.roofColorSecondary = "#7a6a4a";
        this.wallStyle = "plaster";
        this.wallColor = "#e8dcc8";
        this.chimneyEnabled = true;
        this.chimneyCount = 1;
        this.chimneySmoke = true;
        this.skylightEnabled = false;
        this.showMoss = true;
        this.mossAmount = 0.15;
        this._generateBuilding();
        this._refreshInspector();
    }

    presetShop() {
        this.buildingStyle = "shop";
        this.width = 70;
        this.height = 55;
        this.roofStyle = "slanted";
        this.roofColor = "#6a4a3a";
        this.wallStyle = "wood";
        this.wallColor = "#c4a070";
        this.chimneyEnabled = false;
        this.skylightEnabled = true;
        this.skylightCount = 3;
        this.entranceVisible = true;
        this.entranceWidth = 20;
        this.showMoss = false;
        this._generateBuilding();
        this._refreshInspector();
    }

    presetTavern() {
        this.buildingStyle = "tavern";
        this.width = 90;
        this.height = 70;
        this.roofStyle = "peaked";
        this.roofColor = "#5a3a2a";
        this.wallStyle = "wood";
        this.wallColor = "#a08060";
        this.chimneyEnabled = true;
        this.chimneyCount = 2;
        this.chimneySmoke = true;
        this.skylightEnabled = true;
        this.skylightCount = 4;
        this.skylightGlow = true;
        this.entranceWidth = 18;
        this._generateBuilding();
        this._refreshInspector();
    }

    presetCastle() {
        this.buildingStyle = "castle";
        this.width = 120;
        this.height = 100;
        this.roofStyle = "flat";
        this.roofColor = "#6a6a6a";
        this.wallStyle = "stone";
        this.wallColor = "#9a9a8a";
        this.wallHeight = 15;
        this.chimneyEnabled = false;
        this.castleTowers = true;
        this.castleTowerCount = 4;
        this.castleTowerSize = 25;
        this.castleFlag = true;
        this.flagColor = "#cc3333";
        this.showWeathering = true;
        this._generateBuilding();
        this._refreshInspector();
    }

    presetWatchtower() {
        this.buildingStyle = "tower";
        this.width = 40;
        this.height = 40;
        this.roofStyle = "peaked";
        this.roofColor = "#5a4a4a";
        this.wallStyle = "stone";
        this.wallColor = "#8a8a7a";
        this.wallHeight = 12;
        this.towerBattlements = true;
        this.battlementCount = 8;
        this.chimneyEnabled = false;
        this.skylightEnabled = false;
        this.entranceVisible = false;
        this._generateBuilding();
        this._refreshInspector();
    }

    presetBarn() {
        this.buildingStyle = "barn";
        this.width = 100;
        this.height = 60;
        this.roofStyle = "peaked";
        this.roofColor = "#8a3a2a";
        this.wallStyle = "wood";
        this.wallColor = "#8a5a3a";
        this.wallHeight = 10;
        this.chimneyEnabled = false;
        this.skylightEnabled = false;
        this.entranceVisible = true;
        this.entranceWidth = 25;
        this.showWeathering = true;
        this.weatheringIntensity = 0.4;
        this._generateBuilding();
        this._refreshInspector();
    }

    presetTemple() {
        this.buildingStyle = "temple";
        this.width = 80;
        this.height = 100;
        this.roofStyle = "domed";
        this.roofColor = "#d4c4a4";
        this.wallStyle = "stone";
        this.wallColor = "#e8e0d0";
        this.templeColumns = true;
        this.columnCount = 8;
        this.templeGlow = true;
        this.templeGlowColor = "#ffee88";
        this.chimneyEnabled = false;
        this._generateBuilding();
        this._refreshInspector();
    }

    presetRuins() {
        this.buildingStyle = "ruins";
        this.width = 80;
        this.height = 70;
        this.roofStyle = "flat";
        this.wallStyle = "stone";
        this.wallColor = "#7a7a6a";
        this.ruinsDecay = 0.6;
        this.ruinsDebris = true;
        this.chimneyEnabled = false;
        this.skylightEnabled = false;
        this.showMoss = true;
        this.mossAmount = 0.4;
        this.showWeathering = true;
        this.weatheringIntensity = 0.6;
        this._generateBuilding();
        this._refreshInspector();
    }

    presetStoneHouse() {
        this.buildingStyle = "house";
        this.width = 70;
        this.height = 55;
        this.roofStyle = "tiled";
        this.roofColor = "#5a5a5a";
        this.wallStyle = "stone";
        this.wallColor = "#b0a898";
        this.chimneyEnabled = true;
        this.chimneySmoke = true;
        this.skylightEnabled = true;
        this.skylightCount = 2;
        this.showWeathering = true;
        this._generateBuilding();
        this._refreshInspector();
    }

    presetOvergrown() {
        this.buildingStyle = "house";
        this.width = 65;
        this.height = 50;
        this.roofStyle = "thatched";
        this.roofColor = "#6a7a5a";
        this.wallStyle = "stone";
        this.wallColor = "#8a8a7a";
        this.showMoss = true;
        this.mossAmount = 0.45;
        this.mossColor = "#4a6a3a";
        this.showWeathering = true;
        this.weatheringIntensity = 0.5;
        this.chimneyEnabled = true;
        this.chimneySmoke = false;
        this._generateBuilding();
        this._refreshInspector();
    }

    _refreshInspector() {
        if (window.editor && window.editor.inspector) {
            if (window.editor.inspector.refreshModuleUI) {
                window.editor.inspector.refreshModuleUI(this);
            }
            if (window.editor.refreshCanvas) {
                window.editor.refreshCanvas();
            }
            if (this.gameObject && this.gameObject.scene) {
                this.gameObject.scene.dirty = true;
            }
        }
    }

    _generateBuilding() {
        this._initSeed(this.seed);
        this._roofTiles = [];
        this._skylights = [];
        this._chimneys = [];
        this._weatheringSpots = [];
        this._mossPatches = [];
        this._debris = [];
        this._smokeParticles = [];
        this._cachedSeed = this.seed;

        const w = this.width;
        const h = this.height;

        // Generate roof tiles
        if (this.showRoofTiles && this.roofStyle !== 'flat' && this.roofStyle !== 'domed') {
            this._generateRoofTiles();
        }

        // Generate skylights
        if (this.skylightEnabled) {
            for (let i = 0; i < this.skylightCount; i++) {
                this._skylights.push({
                    x: (this._seededRandom() - 0.5) * w * 0.5,
                    y: (this._seededRandom() - 0.5) * h * 0.4,
                    size: this.skylightSize * (0.8 + this._seededRandom() * 0.4),
                    rotation: this._seededRandom() * 0.2 - 0.1
                });
            }
        }

        // Generate chimneys
        if (this.chimneyEnabled) {
            for (let i = 0; i < this.chimneyCount; i++) {
                const side = this._seededRandom() > 0.5 ? 1 : -1;
                this._chimneys.push({
                    x: side * (w * 0.2 + this._seededRandom() * w * 0.15),
                    y: -h * 0.25 + this._seededRandom() * h * 0.2,
                    size: this.chimneySize * (0.8 + this._seededRandom() * 0.4)
                });
            }
        }

        // Generate weathering
        if (this.showWeathering) {
            const spotCount = Math.floor(20 * this.weatheringIntensity);
            for (let i = 0; i < spotCount; i++) {
                this._weatheringSpots.push({
                    x: (this._seededRandom() - 0.5) * w,
                    y: (this._seededRandom() - 0.5) * h,
                    size: 3 + this._seededRandom() * 8,
                    opacity: 0.1 + this._seededRandom() * 0.2
                });
            }
        }

        // Generate moss
        if (this.showMoss) {
            const patchCount = Math.floor(15 * this.mossAmount);
            for (let i = 0; i < patchCount; i++) {
                this._mossPatches.push({
                    x: (this._seededRandom() - 0.5) * w * 1.1,
                    y: (this._seededRandom() - 0.5) * h * 1.1,
                    size: 5 + this._seededRandom() * 12,
                    opacity: 0.4 + this._seededRandom() * 0.4
                });
            }
        }

        // Generate debris for ruins
        if (this.buildingStyle === 'ruins' && this.ruinsDebris) {
            const debrisCount = Math.floor(20 * this.ruinsDecay);
            for (let i = 0; i < debrisCount; i++) {
                this._debris.push({
                    x: (this._seededRandom() - 0.5) * w * 1.5,
                    y: (this._seededRandom() - 0.5) * h * 1.5,
                    size: 2 + this._seededRandom() * 6,
                    rotation: this._seededRandom() * Math.PI * 2,
                    type: this._seededRandom() > 0.5 ? 'stone' : 'wood'
                });
            }
        }

        // Initialize smoke particles
        if (this.chimneySmoke) {
            for (let i = 0; i < 8; i++) {
                this._smokeParticles.push({
                    x: 0,
                    y: 0,
                    size: 3 + Math.random() * 4,
                    opacity: 0.3 + Math.random() * 0.3,
                    speed: 5 + Math.random() * 10,
                    drift: (Math.random() - 0.5) * 2
                });
            }
        }
    }

    _generateRoofTiles() {
        const w = this.width;
        const h = this.height;
        
        for (let row = 0; row < this.tileRows; row++) {
            const rowY = -h/2 + (row / this.tileRows) * h;
            const tilesInRow = Math.floor(w / 8);
            
            for (let col = 0; col < tilesInRow; col++) {
                const offset = (row % 2) * 4;
                this._roofTiles.push({
                    x: -w/2 + offset + col * 8,
                    y: rowY,
                    width: 8,
                    height: h / this.tileRows,
                    shade: 0.9 + this._seededRandom() * 0.2
                });
            }
        }
    }

    start() {
        if (this.randomizeSeed) {
            this.seed = Math.floor(Math.random() * 999999);
        }
        this._generateBuilding();
    }

    loop(deltaTime) {
        if (this._cachedSeed !== this.seed) {
            this._generateBuilding();
        }

        // Update smoke particles
        if (this.chimneyEnabled && this.chimneySmoke) {
            for (const smoke of this._smokeParticles) {
                smoke.y -= smoke.speed * deltaTime;
                smoke.x += smoke.drift * deltaTime;
                smoke.size += 2 * deltaTime;
                smoke.opacity -= 0.15 * deltaTime;

                if (smoke.opacity <= 0) {
                    smoke.y = 0;
                    smoke.x = 0;
                    smoke.size = 3 + Math.random() * 4;
                    smoke.opacity = 0.3 + Math.random() * 0.3;
                }
            }
        }
    }

    draw(ctx) {
        if (this._skylights.length === 0 && this.skylightEnabled) {
            this._generateBuilding();
        }

        // Use cached canvas if caching is enabled and no smoke animation
        const canCache = this.enableCaching && !(this.chimneyEnabled && this.chimneySmoke);
        
        if (canCache) {
            const cacheKey = this._getCacheKey();
            
            if (!this._cacheValid || this._cacheKey !== cacheKey) {
                this._renderToCache();
                this._cacheKey = cacheKey;
                this._cacheValid = true;
            }
            
            if (this._cachedCanvas) {
                ctx.save();
                const padding = Math.max(30, this.shadowBlur + Math.abs(this.shadowOffsetX) + Math.abs(this.shadowOffsetY));
                const maxW = this.width + this.roofOverhang * 2 + padding * 2;
                const maxH = this.height + this.roofOverhang * 2 + this.wallHeight + padding * 2;
                ctx.drawImage(
                    this._cachedCanvas,
                    -maxW / 2,
                    -maxH / 2
                );
                ctx.restore();
            }
            return;
        }

        this._drawDirect(ctx);
    }

    _getCacheKey() {
        return `${this.seed}_${this.buildingStyle}_${this.width}_${this.height}_${this.roofStyle}_${this.roofColor}_` +
               `${this.roofColorSecondary}_${this.roofHighlight}_${this.roofRidgeVisible}_${this.roofRidgeColor}_${this.roofOverhang}_` +
               `${this.wallVisible}_${this.wallHeight}_${this.wallColor}_${this.wallColorDark}_${this.wallStyle}_` +
               `${this.chimneyEnabled}_${this.chimneyCount}_${this.chimneySize}_${this.chimneyColor}_` +
               `${this.skylightEnabled}_${this.skylightCount}_${this.skylightSize}_${this.skylightColor}_${this.skylightGlow}_` +
               `${this.entranceVisible}_${this.entranceWidth}_${this.entranceDepth}_${this.entranceSide}_${this.entranceColor}_` +
               `${this.showWeathering}_${this.weatheringIntensity}_${this.showMoss}_${this.mossAmount}_${this.showRoofTiles}_${this.tileRows}_` +
               `${this.showOutline}_${this.outlineWidth}_${this.outlineColor}_` +
               `${this.showShadow}_${this.shadowOpacity}_${this.shadowBlur}_${this.shadowOffsetX}_${this.shadowOffsetY}_${this.shadowColor}`;
    }

    _renderToCache() {
        const padding = Math.max(30, this.shadowBlur + Math.abs(this.shadowOffsetX) + Math.abs(this.shadowOffsetY));
        const maxW = this.width + this.roofOverhang * 2 + padding * 2;
        const maxH = this.height + this.roofOverhang * 2 + this.wallHeight + padding * 2;
        
        if (!this._cachedCanvas) {
            this._cachedCanvas = document.createElement('canvas');
            this._cachedCtx = this._cachedCanvas.getContext('2d');
            this._cachedCtx.imageSmoothingEnabled = false;
        }
        
        if (this._cachedCanvas.width !== maxW || this._cachedCanvas.height !== maxH) {
            this._cachedCanvas.width = maxW;
            this._cachedCanvas.height = maxH;
        }
        
        this._cachedCtx.clearRect(0, 0, maxW, maxH);
        this._cachedCtx.save();
        this._cachedCtx.translate(maxW / 2, maxH / 2);
        this._drawDirect(this._cachedCtx);
        this._cachedCtx.restore();
    }

    invalidateCache() {
        this._cacheValid = false;
    }

    _drawDirect(ctx) {
        ctx.save();

        // Draw shadow
        if (this.showShadow) {
            this._drawShadow(ctx);
        }

        // Draw based on building style
        switch (this.buildingStyle) {
            case "castle":
                this._drawCastle(ctx);
                break;
            case "tower":
                this._drawTower(ctx);
                break;
            case "temple":
                this._drawTemple(ctx);
                break;
            case "ruins":
                this._drawRuins(ctx);
                break;
            default:
                this._drawStandardBuilding(ctx);
                break;
        }

        ctx.restore();
    }

    _drawShadow(ctx) {
        ctx.save();
        ctx.translate(this.shadowOffsetX, this.shadowOffsetY);
        ctx.globalAlpha = this.shadowOpacity;
        ctx.filter = `blur(${this.shadowBlur}px)`;
        ctx.fillStyle = this.shadowColor;

        if (this.buildingStyle === "tower") {
            ctx.beginPath();
            ctx.arc(0, 0, Math.max(this.width, this.height) * 0.5, 0, Math.PI * 2);
            ctx.fill();
        } else {
            ctx.fillRect(-this.width/2 - this.roofOverhang, -this.height/2 - this.roofOverhang,
                        this.width + this.roofOverhang * 2, this.height + this.roofOverhang * 2);
        }

        ctx.restore();
    }

    _drawStandardBuilding(ctx) {
        const w = this.width;
        const h = this.height;
        const overhang = this.roofOverhang;

        // Draw walls (visible from sides - shows building height)
        if (this.wallVisible) {
            this._drawWalls(ctx, w, h);
        }

        // Draw roof base
        this._drawRoof(ctx, w, h, overhang);

        // Draw roof tiles
        if (this.showRoofTiles && this.roofStyle !== 'flat' && this.roofStyle !== 'domed') {
            this._drawRoofTiles(ctx);
        }

        // Draw roof ridge
        if (this.roofRidgeVisible && (this.roofStyle === 'peaked' || this.roofStyle === 'slanted')) {
            this._drawRoofRidge(ctx, w, h);
        }

        // Draw weathering
        if (this.showWeathering) {
            this._drawWeathering(ctx);
        }

        // Draw moss
        if (this.showMoss) {
            this._drawMoss(ctx);
        }

        // Draw entrance
        if (this.entranceVisible) {
            this._drawEntrance(ctx, w, h);
        }

        // Draw skylights
        if (this.skylightEnabled) {
            this._drawSkylights(ctx);
        }

        // Draw chimneys
        if (this.chimneyEnabled) {
            this._drawChimneys(ctx);
        }

        // Draw outline
        if (this.showOutline) {
            ctx.strokeStyle = this.outlineColor;
            ctx.lineWidth = this.outlineWidth;
            ctx.strokeRect(-w/2 - overhang, -h/2 - overhang, w + overhang * 2, h + overhang * 2);
        }
    }

    _drawWalls(ctx, w, h) {
        const wallH = this.wallHeight;
        
        // Create wall texture based on style
        ctx.fillStyle = this.wallColorDark;
        
        // South wall (bottom, in shadow)
        ctx.fillRect(-w/2, h/2, w, wallH);
        
        // East wall (right side)
        ctx.fillStyle = this.wallColor;
        ctx.beginPath();
        ctx.moveTo(w/2, -h/2);
        ctx.lineTo(w/2 + wallH * 0.5, -h/2 + wallH * 0.3);
        ctx.lineTo(w/2 + wallH * 0.5, h/2 + wallH);
        ctx.lineTo(w/2, h/2);
        ctx.closePath();
        ctx.fill();

        // Add brick/stone pattern
        if (this.wallStyle === 'brick' || this.wallStyle === 'stone') {
            ctx.strokeStyle = this._adjustColor(this.wallColorDark, 0.8);
            ctx.lineWidth = 0.5;
            
            for (let y = h/2; y < h/2 + wallH; y += 4) {
                ctx.beginPath();
                ctx.moveTo(-w/2, y);
                ctx.lineTo(w/2, y);
                ctx.stroke();
            }
        }
    }

    _drawRoof(ctx, w, h, overhang) {
        const gradient = ctx.createLinearGradient(-w/2, -h/2, w/2, h/2);
        gradient.addColorStop(0, this.roofHighlight);
        gradient.addColorStop(0.5, this.roofColor);
        gradient.addColorStop(1, this.roofColorSecondary);

        ctx.fillStyle = gradient;

        switch (this.roofStyle) {
            case "peaked":
            case "thatched":
            case "tiled":
                ctx.fillRect(-w/2 - overhang, -h/2 - overhang, w + overhang * 2, h + overhang * 2);
                break;
                
            case "domed":
                ctx.beginPath();
                ctx.ellipse(0, 0, w/2 + overhang, h/2 + overhang, 0, 0, Math.PI * 2);
                ctx.fill();
                
                // Dome highlight
                const domeGradient = ctx.createRadialGradient(-w*0.15, -h*0.15, 0, 0, 0, w/2);
                domeGradient.addColorStop(0, this.roofHighlight);
                domeGradient.addColorStop(0.5, 'transparent');
                ctx.fillStyle = domeGradient;
                ctx.fill();
                break;
                
            case "flat":
                ctx.fillRect(-w/2 - overhang, -h/2 - overhang, w + overhang * 2, h + overhang * 2);
                
                // Flat roof edge
                ctx.strokeStyle = this.roofColorSecondary;
                ctx.lineWidth = 3;
                ctx.strokeRect(-w/2 - overhang + 2, -h/2 - overhang + 2, 
                              w + overhang * 2 - 4, h + overhang * 2 - 4);
                break;
                
            case "slanted":
                ctx.beginPath();
                ctx.moveTo(-w/2 - overhang, -h/2 - overhang);
                ctx.lineTo(w/2 + overhang, -h/2 - overhang + 10);
                ctx.lineTo(w/2 + overhang, h/2 + overhang);
                ctx.lineTo(-w/2 - overhang, h/2 + overhang - 5);
                ctx.closePath();
                ctx.fill();
                break;
        }

        // Thatched texture
        if (this.roofStyle === 'thatched') {
            ctx.strokeStyle = this._adjustColor(this.roofColor, 0.85);
            ctx.lineWidth = 1;
            
            for (let i = 0; i < 30; i++) {
                const x = -w/2 + Math.random() * w;
                const y = -h/2 + Math.random() * h;
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(x + 5 + Math.random() * 5, y + 2);
                ctx.stroke();
            }
        }
    }

    _drawRoofTiles(ctx) {
        ctx.fillStyle = this.roofColorSecondary;
        
        for (const tile of this._roofTiles) {
            ctx.globalAlpha = tile.shade;
            ctx.fillRect(tile.x, tile.y, tile.width - 1, tile.height - 1);
        }
        ctx.globalAlpha = 1;
    }

    _drawRoofRidge(ctx, w, h) {
        ctx.strokeStyle = this.roofRidgeColor;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';

        if (this.roofStyle === 'slanted') {
            ctx.beginPath();
            ctx.moveTo(-w/2 - this.roofOverhang, -h/2 - this.roofOverhang);
            ctx.lineTo(w/2 + this.roofOverhang, -h/2 - this.roofOverhang + 10);
            ctx.stroke();
        } else {
            ctx.beginPath();
            ctx.moveTo(-w/2 - this.roofOverhang, 0);
            ctx.lineTo(w/2 + this.roofOverhang, 0);
            ctx.stroke();
        }
    }

    _drawWeathering(ctx) {
        for (const spot of this._weatheringSpots) {
            ctx.globalAlpha = spot.opacity;
            ctx.fillStyle = "#3a3a3a";
            ctx.beginPath();
            ctx.arc(spot.x, spot.y, spot.size, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    }

    _drawMoss(ctx) {
        for (const patch of this._mossPatches) {
            ctx.globalAlpha = patch.opacity;
            ctx.fillStyle = this.mossColor;
            ctx.beginPath();
            ctx.arc(patch.x, patch.y, patch.size, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    }

    _drawEntrance(ctx, w, h) {
        ctx.fillStyle = this.entranceColor;
        
        let x, y, ew, eh;
        
        switch (this.entranceSide) {
            case "north":
                x = -this.entranceWidth / 2;
                y = -h/2 - this.roofOverhang - this.entranceDepth;
                ew = this.entranceWidth;
                eh = this.entranceDepth;
                break;
            case "south":
                x = -this.entranceWidth / 2;
                y = h/2 + this.roofOverhang;
                ew = this.entranceWidth;
                eh = this.entranceDepth;
                break;
            case "east":
                x = w/2 + this.roofOverhang;
                y = -this.entranceWidth / 2;
                ew = this.entranceDepth;
                eh = this.entranceWidth;
                break;
            case "west":
                x = -w/2 - this.roofOverhang - this.entranceDepth;
                y = -this.entranceWidth / 2;
                ew = this.entranceDepth;
                eh = this.entranceWidth;
                break;
        }

        // Canopy/awning
        ctx.fillRect(x, y, ew, eh);
        
        // Door indication (darker area)
        ctx.fillStyle = this._adjustColor(this.entranceColor, 0.7);
        ctx.fillRect(x + ew * 0.2, y + eh * 0.2, ew * 0.6, eh * 0.6);

        if (this.showOutline) {
            ctx.strokeStyle = this.outlineColor;
            ctx.lineWidth = this.outlineWidth;
            ctx.strokeRect(x, y, ew, eh);
        }
    }

    _drawSkylights(ctx) {
        for (const skylight of this._skylights) {
            ctx.save();
            ctx.translate(skylight.x, skylight.y);
            ctx.rotate(skylight.rotation);

            // Glow effect
            if (this.skylightGlow) {
                ctx.shadowColor = this.skylightColor;
                ctx.shadowBlur = 8;
            }

            // Skylight frame
            ctx.fillStyle = "#4a4a4a";
            ctx.fillRect(-skylight.size - 1, -skylight.size - 1, 
                        skylight.size * 2 + 2, skylight.size * 2 + 2);

            // Glass
            ctx.fillStyle = this.skylightColor;
            ctx.globalAlpha = 0.7;
            ctx.fillRect(-skylight.size, -skylight.size, 
                        skylight.size * 2, skylight.size * 2);

            // Cross frame
            ctx.globalAlpha = 1;
            ctx.fillStyle = "#3a3a3a";
            ctx.fillRect(-0.5, -skylight.size, 1, skylight.size * 2);
            ctx.fillRect(-skylight.size, -0.5, skylight.size * 2, 1);

            ctx.restore();
        }
    }

    _drawChimneys(ctx) {
        for (const chimney of this._chimneys) {
            ctx.save();
            ctx.translate(chimney.x, chimney.y);

            // Chimney body
            ctx.fillStyle = this.chimneyColor;
            ctx.fillRect(-chimney.size/2, -chimney.size/2, chimney.size, chimney.size);

            // Chimney top rim
            ctx.fillStyle = this._adjustColor(this.chimneyColor, 0.8);
            ctx.fillRect(-chimney.size/2 - 1, -chimney.size/2 - 2, chimney.size + 2, 3);

            // Inner dark (chimney opening)
            ctx.fillStyle = "#2a2a2a";
            ctx.fillRect(-chimney.size/2 + 2, -chimney.size/2 + 2, 
                        chimney.size - 4, chimney.size - 4);

            // Draw smoke
            if (this.chimneySmoke) {
                for (const smoke of this._smokeParticles) {
                    ctx.globalAlpha = smoke.opacity;
                    ctx.fillStyle = this.chimneySmokeColor;
                    ctx.beginPath();
                    ctx.arc(smoke.x, smoke.y - chimney.size/2, smoke.size, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.globalAlpha = 1;
            }

            if (this.showOutline) {
                ctx.strokeStyle = this.outlineColor;
                ctx.lineWidth = 1;
                ctx.strokeRect(-chimney.size/2, -chimney.size/2, chimney.size, chimney.size);
            }

            ctx.restore();
        }
    }

    _drawCastle(ctx) {
        const w = this.width;
        const h = this.height;

        // Main castle body
        ctx.fillStyle = this.wallColor;
        ctx.fillRect(-w/2, -h/2, w, h);

        // Inner courtyard
        ctx.fillStyle = this._adjustColor(this.wallColor, 0.7);
        ctx.fillRect(-w/2 + 15, -h/2 + 15, w - 30, h - 30);

        // Corner towers
        if (this.castleTowers) {
            const towers = [
                { x: -w/2, y: -h/2 },
                { x: w/2 - this.castleTowerSize, y: -h/2 },
                { x: -w/2, y: h/2 - this.castleTowerSize },
                { x: w/2 - this.castleTowerSize, y: h/2 - this.castleTowerSize }
            ];

            for (let i = 0; i < Math.min(this.castleTowerCount, towers.length); i++) {
                const tower = towers[i];
                
                // Tower base
                ctx.fillStyle = this.wallColor;
                ctx.beginPath();
                ctx.arc(tower.x + this.castleTowerSize/2, tower.y + this.castleTowerSize/2, 
                       this.castleTowerSize/2, 0, Math.PI * 2);
                ctx.fill();

                // Tower top
                ctx.fillStyle = this._adjustColor(this.wallColor, 1.1);
                ctx.beginPath();
                ctx.arc(tower.x + this.castleTowerSize/2, tower.y + this.castleTowerSize/2, 
                       this.castleTowerSize/2 - 3, 0, Math.PI * 2);
                ctx.fill();

                // Battlements on tower
                this._drawBattlements(ctx, tower.x + this.castleTowerSize/2, 
                                     tower.y + this.castleTowerSize/2, 
                                     this.castleTowerSize/2, 6);
            }
        }

        // Wall battlements
        this._drawWallBattlements(ctx, w, h);

        // Flag
        if (this.castleFlag && this.castleTowers) {
            ctx.save();
            ctx.translate(-w/2 + this.castleTowerSize/2, -h/2 + this.castleTowerSize/2);
            
            // Flag pole
            ctx.fillStyle = "#5a5a5a";
            ctx.fillRect(-1, -20, 2, 20);

            // Flag
            ctx.fillStyle = this.flagColor;
            ctx.beginPath();
            ctx.moveTo(1, -20);
            ctx.lineTo(15, -15);
            ctx.lineTo(1, -10);
            ctx.closePath();
            ctx.fill();

            ctx.restore();
        }

        // Weathering and moss
        if (this.showWeathering) this._drawWeathering(ctx);
        if (this.showMoss) this._drawMoss(ctx);

        // Entrance
        if (this.entranceVisible) {
            this._drawCastleGate(ctx, w, h);
        }

        // Outline
        if (this.showOutline) {
            ctx.strokeStyle = this.outlineColor;
            ctx.lineWidth = this.outlineWidth;
            ctx.strokeRect(-w/2, -h/2, w, h);
        }
    }

    _drawWallBattlements(ctx, w, h) {
        ctx.fillStyle = this.wallColor;
        const size = 5;
        const gap = 8;

        // Top wall
        for (let x = -w/2 + 10; x < w/2 - 10; x += gap) {
            ctx.fillRect(x, -h/2 - size, size, size);
        }
        // Bottom wall
        for (let x = -w/2 + 10; x < w/2 - 10; x += gap) {
            ctx.fillRect(x, h/2, size, size);
        }
        // Left wall
        for (let y = -h/2 + 10; y < h/2 - 10; y += gap) {
            ctx.fillRect(-w/2 - size, y, size, size);
        }
        // Right wall
        for (let y = -h/2 + 10; y < h/2 - 10; y += gap) {
            ctx.fillRect(w/2, y, size, size);
        }
    }

    _drawBattlements(ctx, cx, cy, radius, count) {
        ctx.fillStyle = this.wallColor;
        const size = 4;
        
        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2;
            const x = cx + Math.cos(angle) * (radius + size/2) - size/2;
            const y = cy + Math.sin(angle) * (radius + size/2) - size/2;
            ctx.fillRect(x, y, size, size);
        }
    }

    _drawCastleGate(ctx, w, h) {
        // Gatehouse
        const gateW = 25;
        const gateH = 15;
        
        ctx.fillStyle = this._adjustColor(this.wallColor, 0.9);
        ctx.fillRect(-gateW/2, h/2 - 5, gateW, gateH + 5);

        // Gate opening
        ctx.fillStyle = "#2a2a2a";
        ctx.fillRect(-gateW/2 + 3, h/2 - 2, gateW - 6, gateH);

        // Portcullis lines
        ctx.strokeStyle = "#4a4a4a";
        ctx.lineWidth = 2;
        for (let x = -gateW/2 + 6; x < gateW/2 - 3; x += 4) {
            ctx.beginPath();
            ctx.moveTo(x, h/2);
            ctx.lineTo(x, h/2 + gateH - 3);
            ctx.stroke();
        }
    }

    _drawTower(ctx) {
        const r = Math.min(this.width, this.height) / 2;

        // Tower base
        ctx.fillStyle = this.wallColor;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();

        // Inner tower (roof)
        const gradient = ctx.createRadialGradient(-r * 0.2, -r * 0.2, 0, 0, 0, r);
        gradient.addColorStop(0, this.roofHighlight);
        gradient.addColorStop(0.5, this.roofColor);
        gradient.addColorStop(1, this.roofColorSecondary);
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(0, 0, r - 5, 0, Math.PI * 2);
        ctx.fill();

        // Battlements
        if (this.towerBattlements) {
            this._drawBattlements(ctx, 0, 0, r, this.battlementCount);
        }

        // Center spire
        ctx.fillStyle = this.roofRidgeColor;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.15, 0, Math.PI * 2);
        ctx.fill();

        // Weathering
        if (this.showWeathering) this._drawWeathering(ctx);
        if (this.showMoss) this._drawMoss(ctx);

        // Outline
        if (this.showOutline) {
            ctx.strokeStyle = this.outlineColor;
            ctx.lineWidth = this.outlineWidth;
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.stroke();
        }
    }

    _drawTemple(ctx) {
        const w = this.width;
        const h = this.height;

        // Temple platform
        ctx.fillStyle = this._adjustColor(this.wallColor, 0.9);
        ctx.fillRect(-w/2 - 10, -h/2 - 10, w + 20, h + 20);

        // Main temple body
        ctx.fillStyle = this.wallColor;
        ctx.fillRect(-w/2, -h/2, w, h);

        // Columns
        if (this.templeColumns) {
            ctx.fillStyle = this._adjustColor(this.wallColor, 1.15);
            const colSpacing = w / (this.columnCount / 2 + 1);
            
            // Top columns
            for (let i = 1; i <= this.columnCount / 2; i++) {
                const x = -w/2 + i * colSpacing;
                ctx.beginPath();
                ctx.arc(x, -h/2 - 5, 4, 0, Math.PI * 2);
                ctx.fill();
            }
            // Bottom columns
            for (let i = 1; i <= this.columnCount / 2; i++) {
                const x = -w/2 + i * colSpacing;
                ctx.beginPath();
                ctx.arc(x, h/2 + 5, 4, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // Roof/dome
        this._drawRoof(ctx, w * 0.8, h * 0.8, 0);

        // Temple glow
        if (this.templeGlow) {
            ctx.save();
            const glowGradient = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.4);
            glowGradient.addColorStop(0, this.templeGlowColor);
            glowGradient.addColorStop(1, 'transparent');
            ctx.globalAlpha = 0.4;
            ctx.fillStyle = glowGradient;
            ctx.beginPath();
            ctx.arc(0, 0, w * 0.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        // Outline
        if (this.showOutline) {
            ctx.strokeStyle = this.outlineColor;
            ctx.lineWidth = this.outlineWidth;
            ctx.strokeRect(-w/2, -h/2, w, h);
        }
    }

    _drawRuins(ctx) {
        const w = this.width;
        const h = this.height;
        const decay = this.ruinsDecay;

        // Broken foundation
        ctx.fillStyle = this.wallColor;
        
        // Draw irregular broken walls
        this._initSeed(this.seed + 1000);
        
        const segments = 8;
        ctx.beginPath();
        ctx.moveTo(-w/2, -h/2);
        
        for (let i = 0; i <= segments; i++) {
            const t = i / segments;
            const x = -w/2 + t * w;
            const breakage = this._seededRandom() * h * decay * 0.3;
            ctx.lineTo(x, -h/2 + breakage);
        }
        
        ctx.lineTo(w/2, h/2 - this._seededRandom() * h * decay * 0.2);
        
        for (let i = segments; i >= 0; i--) {
            const t = i / segments;
            const x = -w/2 + t * w;
            const breakage = this._seededRandom() * h * decay * 0.3;
            ctx.lineTo(x, h/2 - breakage);
        }
        
        ctx.closePath();
        ctx.fill();

        // Remaining wall sections
        ctx.fillStyle = this._adjustColor(this.wallColor, 0.85);
        for (let i = 0; i < 3; i++) {
            if (this._seededRandom() > decay) {
                const x = -w/2 + this._seededRandom() * w * 0.8;
                const y = -h/2 + this._seededRandom() * h * 0.8;
                const wallW = 10 + this._seededRandom() * 20;
                const wallH = 5 + this._seededRandom() * 10;
                ctx.fillRect(x, y, wallW, wallH);
            }
        }

        // Debris
        if (this.ruinsDebris) {
            for (const debris of this._debris) {
                ctx.save();
                ctx.translate(debris.x, debris.y);
                ctx.rotate(debris.rotation);
                
                if (debris.type === 'stone') {
                    ctx.fillStyle = this._adjustColor(this.wallColor, 0.7);
                    ctx.beginPath();
                    ctx.arc(0, 0, debris.size, 0, Math.PI * 2);
                    ctx.fill();
                } else {
                    ctx.fillStyle = "#6a5040";
                    ctx.fillRect(-debris.size, -debris.size/3, debris.size * 2, debris.size/1.5);
                }
                
                ctx.restore();
            }
        }

        // Heavy moss and weathering
        if (this.showMoss) this._drawMoss(ctx);
        if (this.showWeathering) this._drawWeathering(ctx);

        // Outline
        if (this.showOutline) {
            ctx.strokeStyle = this.outlineColor;
            ctx.lineWidth = this.outlineWidth;
            ctx.stroke();
        }
    }

    _adjustColor(hex, factor) {
        const rgb = this._hexToRgb(hex);
        const r = Math.min(255, Math.round(rgb.r * factor));
        const g = Math.min(255, Math.round(rgb.g * factor));
        const b = Math.min(255, Math.round(rgb.b * factor));
        return `rgb(${r}, ${g}, ${b})`;
    }

    _hexToRgb(hex) {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16)
        } : { r: 0, g: 0, b: 0 };
    }

    // ═══════════════════════════════════════════════════════════════════════
    // COLLIDER API METHODS
    // ═══════════════════════════════════════════════════════════════════════

    /**
     * Get polygon collider data from the building shape
     * @param {boolean} worldSpace - If true, returns points in world space
     * @returns {Object} Polygon collider data { vertices: [{x, y}, ...], center: {x, y} }
     */
    getPolygonCollider(worldSpace = false) {
        const hw = this.width / 2 + this.roofOverhang;
        const hh = this.height / 2 + this.roofOverhang;
        
        let vertices = [
            { x: -hw, y: -hh },
            { x: hw, y: -hh },
            { x: hw, y: hh },
            { x: -hw, y: hh }
        ];

        let center = { x: 0, y: 0 };

        if (worldSpace && this.gameObject) {
            const go = this.gameObject;
            const goRad = (go.rotation || 0) * Math.PI / 180;
            const cos = Math.cos(goRad);
            const sin = Math.sin(goRad);
            const scaleX = go.scale?.x || 1;
            const scaleY = go.scale?.y || 1;

            vertices = vertices.map(v => ({
                x: go.x + (v.x * scaleX * cos - v.y * scaleY * sin),
                y: go.y + (v.x * scaleX * sin + v.y * scaleY * cos)
            }));
            center = { x: go.x, y: go.y };
        }

        return { vertices, center, pointCount: vertices.length };
    }

    /**
     * Get box collider data for the building
     * @param {Object} options - Collider options
     * @param {boolean} options.angleBased - If true (default), creates angled box. If false, axis-aligned rectangle
     * @param {boolean} options.worldSpace - If true, returns box in world space
     * @param {boolean} options.includeOverhang - If true (default), includes roof overhang in size
     * @returns {Object} Box collider data { x, y, width, height, angle, vertices }
     */
    getBoxCollider(options = {}) {
        const { angleBased = true, worldSpace = false, includeOverhang = true } = options;

        const overhang = includeOverhang ? this.roofOverhang : 0;
        const width = this.width + overhang * 2;
        const height = this.height + overhang * 2;

        const hw = width / 2;
        const hh = height / 2;
        let vertices = [
            { x: -hw, y: -hh },
            { x: hw, y: -hh },
            { x: hw, y: hh },
            { x: -hw, y: hh }
        ];

        let result = {
            x: 0,
            y: 0,
            width,
            height,
            angle: 0,
            vertices
        };

        if (worldSpace && this.gameObject) {
            const go = this.gameObject;
            const goRad = (go.rotation || 0) * Math.PI / 180;
            const cos = Math.cos(goRad);
            const sin = Math.sin(goRad);
            const scaleX = go.scale?.x || 1;
            const scaleY = go.scale?.y || 1;

            result.x = go.x;
            result.y = go.y;
            result.width *= scaleX;
            result.height *= scaleY;
            result.angle = angleBased ? (go.rotation || 0) : 0;
            
            if (angleBased) {
                result.vertices = vertices.map(v => ({
                    x: go.x + (v.x * scaleX * cos - v.y * scaleY * sin),
                    y: go.y + (v.x * scaleX * sin + v.y * scaleY * cos)
                }));
            } else {
                result.vertices = vertices.map(v => ({
                    x: go.x + v.x * scaleX,
                    y: go.y + v.y * scaleY
                }));
            }
        }

        return result;
    }

    /**
     * Get circle collider data (bounding circle)
     * @param {boolean} worldSpace - If true, returns in world space
     * @returns {Object} Circle collider data { x, y, radius }
     */
    getCircleCollider(worldSpace = false) {
        const hw = this.width / 2 + this.roofOverhang;
        const hh = this.height / 2 + this.roofOverhang;
        const radius = Math.sqrt(hw * hw + hh * hh);
        
        let result = { x: 0, y: 0, radius };

        if (worldSpace && this.gameObject) {
            const go = this.gameObject;
            const avgScale = ((go.scale?.x || 1) + (go.scale?.y || 1)) / 2;
            result.x = go.x;
            result.y = go.y;
            result.radius *= avgScale;
        }

        return result;
    }

    toJSON() {
        const json = super.toJSON();
        json.type = 'ProceduralBuilding';
        json.seed = this.seed;
        json.randomizeSeed = this.randomizeSeed;
        json.buildingStyle = this.buildingStyle;
        json.width = this.width;
        json.height = this.height;
        json.sizeVariation = this.sizeVariation;
        json.roofStyle = this.roofStyle;
        json.roofColor = this.roofColor;
        json.roofColorSecondary = this.roofColorSecondary;
        json.roofHighlight = this.roofHighlight;
        json.roofRidgeVisible = this.roofRidgeVisible;
        json.roofRidgeColor = this.roofRidgeColor;
        json.roofOverhang = this.roofOverhang;
        json.wallVisible = this.wallVisible;
        json.wallHeight = this.wallHeight;
        json.wallColor = this.wallColor;
        json.wallColorDark = this.wallColorDark;
        json.wallStyle = this.wallStyle;
        json.chimneyEnabled = this.chimneyEnabled;
        json.chimneyCount = this.chimneyCount;
        json.chimneySize = this.chimneySize;
        json.chimneyColor = this.chimneyColor;
        json.chimneySmoke = this.chimneySmoke;
        json.chimneySmokeColor = this.chimneySmokeColor;
        json.skylightEnabled = this.skylightEnabled;
        json.skylightCount = this.skylightCount;
        json.skylightSize = this.skylightSize;
        json.skylightColor = this.skylightColor;
        json.skylightGlow = this.skylightGlow;
        json.entranceVisible = this.entranceVisible;
        json.entranceWidth = this.entranceWidth;
        json.entranceDepth = this.entranceDepth;
        json.entranceSide = this.entranceSide;
        json.entranceColor = this.entranceColor;
        json.showWeathering = this.showWeathering;
        json.weatheringIntensity = this.weatheringIntensity;
        json.showMoss = this.showMoss;
        json.mossAmount = this.mossAmount;
        json.mossColor = this.mossColor;
        json.showRoofTiles = this.showRoofTiles;
        json.tileRows = this.tileRows;
        json.towerBattlements = this.towerBattlements;
        json.battlementCount = this.battlementCount;
        json.battlementSize = this.battlementSize;
        json.castleTowers = this.castleTowers;
        json.castleTowerCount = this.castleTowerCount;
        json.castleTowerSize = this.castleTowerSize;
        json.castleFlag = this.castleFlag;
        json.flagColor = this.flagColor;
        json.templeColumns = this.templeColumns;
        json.columnCount = this.columnCount;
        json.templeGlow = this.templeGlow;
        json.templeGlowColor = this.templeGlowColor;
        json.ruinsDecay = this.ruinsDecay;
        json.ruinsDebris = this.ruinsDebris;
        json.lightAngle = this.lightAngle;
        json.lightIntensity = this.lightIntensity;
        json.ambientOcclusion = this.ambientOcclusion;
        json.aoIntensity = this.aoIntensity;
        json.showOutline = this.showOutline;
        json.outlineWidth = this.outlineWidth;
        json.outlineColor = this.outlineColor;
        json.showShadow = this.showShadow;
        json.shadowOpacity = this.shadowOpacity;
        json.shadowBlur = this.shadowBlur;
        json.shadowOffsetX = this.shadowOffsetX;
        json.shadowOffsetY = this.shadowOffsetY;
        json.shadowColor = this.shadowColor;
        return json;
    }

    static fromJSON(json) {
        const module = new ProceduralBuilding();
        module.enabled = json.enabled !== undefined ? json.enabled : true;
        module.seed = json.seed ?? 12345;
        module.randomizeSeed = json.randomizeSeed ?? false;
        module.buildingStyle = json.buildingStyle ?? "house";
        module.width = json.width ?? 80;
        module.height = json.height ?? 60;
        module.sizeVariation = json.sizeVariation ?? 0.1;
        module.roofStyle = json.roofStyle ?? "peaked";
        module.roofColor = json.roofColor ?? "#8a4a3a";
        module.roofColorSecondary = json.roofColorSecondary ?? "#7a3a2a";
        module.roofHighlight = json.roofHighlight ?? "#9a5a4a";
        module.roofRidgeVisible = json.roofRidgeVisible ?? true;
        module.roofRidgeColor = json.roofRidgeColor ?? "#6a3a2a";
        module.roofOverhang = json.roofOverhang ?? 5;
        module.wallVisible = json.wallVisible ?? true;
        module.wallHeight = json.wallHeight ?? 8;
        module.wallColor = json.wallColor ?? "#c4a882";
        module.wallColorDark = json.wallColorDark ?? "#a48862";
        module.wallStyle = json.wallStyle ?? "stone";
        module.chimneyEnabled = json.chimneyEnabled ?? true;
        module.chimneyCount = json.chimneyCount ?? 1;
        module.chimneySize = json.chimneySize ?? 8;
        module.chimneyColor = json.chimneyColor ?? "#5a4a4a";
        module.chimneySmoke = json.chimneySmoke ?? true;
        module.chimneySmokeColor = json.chimneySmokeColor ?? "#888888";
        module.skylightEnabled = json.skylightEnabled ?? true;
        module.skylightCount = json.skylightCount ?? 2;
        module.skylightSize = json.skylightSize ?? 6;
        module.skylightColor = json.skylightColor ?? "#88ccff";
        module.skylightGlow = json.skylightGlow ?? true;
        module.entranceVisible = json.entranceVisible ?? true;
        module.entranceWidth = json.entranceWidth ?? 15;
        module.entranceDepth = json.entranceDepth ?? 8;
        module.entranceSide = json.entranceSide ?? "south";
        module.entranceColor = json.entranceColor ?? "#6a4a3a";
        module.showWeathering = json.showWeathering ?? true;
        module.weatheringIntensity = json.weatheringIntensity ?? 0.3;
        module.showMoss = json.showMoss ?? false;
        module.mossAmount = json.mossAmount ?? 0.2;
        module.mossColor = json.mossColor ?? "#4a6a4a";
        module.showRoofTiles = json.showRoofTiles ?? true;
        module.tileRows = json.tileRows ?? 6;
        module.towerBattlements = json.towerBattlements ?? true;
        module.battlementCount = json.battlementCount ?? 8;
        module.battlementSize = json.battlementSize ?? 6;
        module.castleTowers = json.castleTowers ?? true;
        module.castleTowerCount = json.castleTowerCount ?? 4;
        module.castleTowerSize = json.castleTowerSize ?? 20;
        module.castleFlag = json.castleFlag ?? true;
        module.flagColor = json.flagColor ?? "#cc3333";
        module.templeColumns = json.templeColumns ?? true;
        module.columnCount = json.columnCount ?? 6;
        module.templeGlow = json.templeGlow ?? true;
        module.templeGlowColor = json.templeGlowColor ?? "#ffdd88";
        module.ruinsDecay = json.ruinsDecay ?? 0.5;
        module.ruinsDebris = json.ruinsDebris ?? true;
        module.lightAngle = json.lightAngle ?? 315;
        module.lightIntensity = json.lightIntensity ?? 0.4;
        module.ambientOcclusion = json.ambientOcclusion ?? true;
        module.aoIntensity = json.aoIntensity ?? 0.3;
        module.showOutline = json.showOutline ?? true;
        module.outlineWidth = json.outlineWidth ?? 2;
        module.outlineColor = json.outlineColor ?? "#3a2a2a";
        module.showShadow = json.showShadow ?? true;
        module.shadowOpacity = json.shadowOpacity ?? 0.4;
        module.shadowBlur = json.shadowBlur ?? 8;
        module.shadowOffsetX = json.shadowOffsetX ?? 6;
        module.shadowOffsetY = json.shadowOffsetY ?? 8;
        module.shadowColor = json.shadowColor ?? "#000000";
        module._generateBuilding();
        return module;
    }

    clone() {
        return ProceduralBuilding.fromJSON(this.toJSON());
    }
}

// Register module globally
if (typeof window !== 'undefined') {
    window.ProceduralBuilding = ProceduralBuilding;
}

if (typeof Module !== 'undefined') {
    Module.register('ProceduralBuilding', ProceduralBuilding);
}
