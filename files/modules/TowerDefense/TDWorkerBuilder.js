/**
 * TDWorkerBuilder Module
 * Tower Defense worker unit that pathfinds to pending turret sites and constructs them.
 * Namespace: TowerDefense
 *
 * Features:
 * - A* pathfinding on the placement grid, treating placed turrets as obstacles
 * - Smooth movement with acceleration, deceleration, and turning
 * - Manages a queue of pending build jobs (FIFO)
 * - Triggers construction FX on TDPlacement pre-build markers
 * - Returns to spawn after idle timeout
 */

class TDWorkerBuilder extends Module {
    constructor() {
        super();

        // ── Movement ──────────────────────────────────────────────────────────
        this.moveSpeed      = 120;   // px/s top speed
        this.acceleration   = 280;   // px/s²
        this.deceleration   = 320;   // px/s²
        this.turnSpeed      = 5.0;   // rad/s max turning rate
        this.arrivalRadius  = 14;    // px – "close enough" to a waypoint
        this.buildRadius    = 36;    // px – triggers construction FX

        // ── Idle ─────────────────────────────────────────────────────────────
        this.returnIdleTime = 10;    // seconds idle before returning home

        // ── Visual ───────────────────────────────────────────────────────────
        this.workerColor    = '#e8c97a';
        this.workerSize     = 14;    // radius of the drawn circle

        // ── Internal runtime state ───────────────────────────────────────────
        this._buildQueue    = [];    // { x, y, pendingEntry } objects
        this._currentJob    = null;
        this._path          = [];    // world-space waypoints
        this._pathIdx       = 0;
        this._vx            = 0;
        this._vy            = 0;
        this._angle         = 0;     // facing angle (radians)
        this._state         = 'idle'; // 'idle' | 'moving' | 'building' | 'returning'
        this._idleTimer     = 0;
        this._homeX         = 0;
        this._homeY         = 0;
        this._placement     = null;  // TDPlacement module ref
        this._buildTimer    = 0;     // small dwell time at site
        this._buildDwell    = 0.4;   // seconds to "hammer" before spawning turret
    }

    // ── Metadata ──────────────────────────────────────────────────────────────
    static namespace = 'TowerDefense';
    static priority  = 25;

    static getIcon()        { return '👷'; }
    static getDescription() { return 'Worker unit that pathfinds to turret sites and builds them'; }

    // ── Editable properties ───────────────────────────────────────────────────
    static getEditableProperties() {
        return {
            _header_move: { type: 'header', label: '🚶 Movement' },
            moveSpeed:     { type: 'slider', label: 'Move Speed',     default: 120, min: 20,  max: 400 },
            acceleration:  { type: 'slider', label: 'Acceleration',   default: 280, min: 50,  max: 800 },
            deceleration:  { type: 'slider', label: 'Deceleration',   default: 320, min: 50,  max: 800 },
            turnSpeed:     { type: 'slider', label: 'Turn Speed',     default: 5.0, min: 0.5, max: 15,  step: 0.1 },
            arrivalRadius: { type: 'slider', label: 'Arrival Radius', default: 14,  min: 4,   max: 40 },
            buildRadius:   { type: 'slider', label: 'Build Radius',   default: 36,  min: 10,  max: 80 },

            _header_idle: { type: 'header', label: '⏱️ Idle' },
            returnIdleTime: { type: 'slider', label: 'Return Idle Time (s)', default: 10, min: 1, max: 60 },

            _header_visual: { type: 'header', label: '🎨 Visual' },
            workerColor: { type: 'color', label: 'Worker Color', default: '#e8c97a' },
            workerSize:  { type: 'slider', label: 'Worker Size', default: 14, min: 6, max: 30 }
        };
    }

    // ── Lifecycle ─────────────────────────────────────────────────────────────
    start() {
        this._homeX  = this.x;
        this._homeY  = this.y;
        this._angle  = 0;
        this._vx = this._vy = 0;
        this._state  = 'idle';
        this._idleTimer = 0;
        this._buildQueue = [];
        this._currentJob = null;
        this._path = [];
        this._pathIdx = 0;
        this._buildTimer = 0;

        // Cache placement module ref
        this._findPlacement();
    }

    loop(deltaTime) {
        if (!this._placement) this._findPlacement();

        switch (this._state) {
            case 'idle':      this._updateIdle(deltaTime);      break;
            case 'moving':    this._updateMoving(deltaTime);    break;
            case 'building':  this._updateBuilding(deltaTime);  break;
            case 'returning': this._updateReturning(deltaTime); break;
        }
    }

    /*draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this._angle);

        const r = this.workerSize;

        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath();
        ctx.ellipse(2, r * 0.6, r * 0.8, r * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();

        // Body
        const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 0, 0, 0, r);
        grad.addColorStop(0, this._lighten(this.workerColor, 40));
        grad.addColorStop(1, this.workerColor);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();

        // Hard-hat
        ctx.fillStyle = '#f5a623';
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.55, r * 0.7, r * 0.38, 0, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#e09000';
        ctx.fillRect(-r * 0.75, -r * 0.55, r * 1.5, r * 0.18);

        // Direction arrow
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(r * 1.2, 0);
        ctx.stroke();

        // State indicator dot
        const dotColor = { idle: '#888', moving: '#44ff88', building: '#ffaa00', returning: '#88aaff' }[this._state] || '#fff';
        ctx.fillStyle = dotColor;
        ctx.beginPath();
        ctx.arc(0, -r * 0.1, 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }*/

    onDestroy() {
        this._buildQueue = [];
        this._currentJob = null;
        this._path = [];
        this._placement = null;
    }

    // ── Public API ────────────────────────────────────────────────────────────

    /**
     * Called by TDPlacement to enqueue a new build job.
     * @param {number} wx  World X of turret site
     * @param {number} wy  World Y of turret site
     * @param {object} pendingEntry  The pending entry object from TDPlacement._pendingBuilds
     */
    enqueueBuild(wx, wy, pendingEntry) {
        this._buildQueue.push({ x: wx, y: wy, pendingEntry });
        this._idleTimer = 0; // reset idle countdown

        if (this._state === 'idle' || this._state === 'returning') {
            this._startNextJob();
        }
    }

    // ── State handlers ────────────────────────────────────────────────────────

    _updateIdle(deltaTime) {
        this._applyFriction(deltaTime);
        this._idleTimer += deltaTime;
        if (this._idleTimer >= this.returnIdleTime && this._buildQueue.length === 0) {
            this._goHome();
        }
        if (this._buildQueue.length > 0) {
            this._startNextJob();
        }
    }

    _updateMoving(deltaTime) {
        if (!this._currentJob) { this._state = 'idle'; return; }

        // Check arrival at current waypoint
        if (this._path.length > 0 && this._pathIdx < this._path.length) {
            const wp = this._path[this._pathIdx];
            const dx = wp.x - this.x;
            const dy = wp.y - this.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < this.arrivalRadius) {
                this._pathIdx++;
                if (this._pathIdx >= this._path.length) {
                    // Arrived at destination cell centre – check build proximity
                }
            }
        }

        // Steer towards current waypoint
        const target = this._path[Math.min(this._pathIdx, this._path.length - 1)];
        if (target) {
            this._steerTowards(target.x, target.y, deltaTime);
        }

        // Check proximity to build site
        const job = this._currentJob;
        const bdx = job.x - this.x;
        const bdy = job.y - this.y;
        const bdist = Math.sqrt(bdx * bdx + bdy * bdy);
        if (bdist <= this.buildRadius) {
            this._state = 'building';
            this._buildTimer = 0;
            this._vx = 0;
            this._vy = 0;
        }
    }

    _updateBuilding(deltaTime) {
        this._applyFriction(deltaTime);
        this._buildTimer += deltaTime;
        if (this._buildTimer >= this._buildDwell) {
            // Trigger construction on placement
            if (this._placement && this._currentJob) {
                this._placement._finalizePendingBuild(this._currentJob.pendingEntry.id);
            }
            this._currentJob = null;

            if (this._buildQueue.length > 0) {
                this._startNextJob();
            } else {
                this._state = 'idle';
                this._idleTimer = 0;
            }
        }
    }

    _updateReturning(deltaTime) {
        const dx = this._homeX - this.x;
        const dy = this._homeY - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < this.arrivalRadius) {
            this._vx = 0;
            this._vy = 0;
            this.x = this._homeX;
            this.y = this._homeY;
            this._state = 'idle';
            this._idleTimer = 0;
            return;
        }

        // Check if new job came in while returning
        if (this._buildQueue.length > 0) {
            this._startNextJob();
            return;
        }

        this._steerTowards(this._homeX, this._homeY, deltaTime);
    }

    // ── Navigation helpers ────────────────────────────────────────────────────

    _startNextJob() {
        if (this._buildQueue.length === 0) return;
        this._currentJob = this._buildQueue.shift();
        this._path = this._computePath(this.x, this.y, this._currentJob.x, this._currentJob.y);
        this._pathIdx = 0;
        this._state = 'moving';
        this._idleTimer = 0;
    }

    _goHome() {
        this._state = 'returning';
        this._path = this._computePath(this.x, this.y, this._homeX, this._homeY);
        this._pathIdx = 0;
    }

    /**
     * A* pathfinding on the placement grid.
     * Returns an array of {x, y} world positions.
     */
    _computePath(fromX, fromY, toX, toY) {
        if (!this._placement) return [{ x: toX, y: toY }];

        const gs = this._placement.gridSize;

        // Grid coords
        const startGX = Math.floor(fromX / gs);
        const startGY = Math.floor(fromY / gs);
        const endGX   = Math.floor(toX   / gs);
        const endGY   = Math.floor(toY   / gs);

        if (startGX === endGX && startGY === endGY) {
            return [{ x: toX, y: toY }];
        }

        // Build obstacle set from placed turrets (excluding the destination)
        const obstacles = new Set();
        const placed = this._placement._placedTurrets || [];
        for (const t of placed) {
            const gx = Math.floor(t.x / gs);
            const gy = Math.floor(t.y / gs);
            // Don't block destination cell
            if (gx === endGX && gy === endGY) continue;
            obstacles.add(`${gx},${gy}`);
        }

        // A* with grid bounds derived from engine viewport (generous)
        const GRID_W = 80, GRID_H = 60; // generous bounds
        const key = (gx, gy) => `${gx},${gy}`;
        const h = (gx, gy) => Math.abs(gx - endGX) + Math.abs(gy - endGY);

        const open = new Map(); // key -> node
        const closed = new Set();

        const startNode = { gx: startGX, gy: startGY, g: 0, f: h(startGX, startGY), parent: null };
        open.set(key(startGX, startGY), startNode);

        let iterations = 0;
        const MAX_ITER = 2000;

        while (open.size > 0 && iterations++ < MAX_ITER) {
            // Pick lowest f
            let best = null;
            for (const node of open.values()) {
                if (!best || node.f < best.f) best = node;
            }

            open.delete(key(best.gx, best.gy));
            closed.add(key(best.gx, best.gy));

            if (best.gx === endGX && best.gy === endGY) {
                // Reconstruct path
                const waypoints = [];
                let n = best;
                while (n) {
                    waypoints.unshift({ x: n.gx * gs + gs / 2, y: n.gy * gs + gs / 2 });
                    n = n.parent;
                }
                // Replace last waypoint with exact target
                if (waypoints.length > 0) waypoints[waypoints.length - 1] = { x: toX, y: toY };
                return this._smoothPath(waypoints);
            }

            const dirs = [
                [1,0],[-1,0],[0,1],[0,-1],
                [1,1],[1,-1],[-1,1],[-1,-1]
            ];

            for (const [dx, dy] of dirs) {
                const nx = best.gx + dx;
                const ny = best.gy + dy;
                const nk = key(nx, ny);

                if (closed.has(nk)) continue;
                if (obstacles.has(nk)) continue;

                const moveCost = (dx !== 0 && dy !== 0) ? 1.414 : 1;
                const g = best.g + moveCost;
                const existing = open.get(nk);

                if (!existing || g < existing.g) {
                    const node = { gx: nx, gy: ny, g, f: g + h(nx, ny), parent: best };
                    open.set(nk, node);
                }
            }
        }

        // Fallback – straight line
        return [{ x: toX, y: toY }];
    }

    /** Simple path smoothing – remove intermediate points that are line-of-sight visible */
    _smoothPath(waypoints) {
        if (waypoints.length <= 2) return waypoints;
        const result = [waypoints[0]];
        let i = 0;
        while (i < waypoints.length - 1) {
            let j = waypoints.length - 1;
            while (j > i + 1) {
                if (this._hasLOS(waypoints[i], waypoints[j])) break;
                j--;
            }
            result.push(waypoints[j]);
            i = j;
        }
        return result;
    }

    /** Bresenham LOS check on the grid obstacle set */
    _hasLOS(a, b) {
        if (!this._placement) return true;
        const gs = this._placement.gridSize;
        const placed = this._placement._placedTurrets || [];
        const obstacles = new Set();
        for (const t of placed) {
            obstacles.add(`${Math.floor(t.x / gs)},${Math.floor(t.y / gs)}`);
        }

        let x0 = Math.floor(a.x / gs), y0 = Math.floor(a.y / gs);
        const x1 = Math.floor(b.x / gs), y1 = Math.floor(b.y / gs);
        const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
        const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
        let err = dx - dy;

        while (true) {
            if (obstacles.has(`${x0},${y0}`)) return false;
            if (x0 === x1 && y0 === y1) break;
            const e2 = 2 * err;
            if (e2 > -dy) { err -= dy; x0 += sx; }
            if (e2 < dx)  { err += dx; y0 += sy; }
        }
        return true;
    }

    // ── Movement physics ──────────────────────────────────────────────────────

    _steerTowards(tx, ty, dt) {
        const dx = tx - this.x;
        const dy = ty - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 0.001) return;

        // Desired angle
        const desiredAngle = Math.atan2(dy, dx);

        // Smooth turn
        let diff = desiredAngle - this._angle;
        while (diff >  Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const maxTurn = this.turnSpeed * dt;
        this._angle += Math.max(-maxTurn, Math.min(maxTurn, diff));

        // Speed – decelerate near target
        const stopDist = (this.moveSpeed * this.moveSpeed) / (2 * this.deceleration);
        let desiredSpeed = dist < stopDist
            ? Math.sqrt(2 * this.deceleration * Math.max(dist, 0.01))
            : this.moveSpeed;
        desiredSpeed = Math.min(desiredSpeed, this.moveSpeed);

        const curSpeed = Math.sqrt(this._vx * this._vx + this._vy * this._vy);
        let newSpeed;
        if (desiredSpeed > curSpeed) {
            newSpeed = Math.min(curSpeed + this.acceleration * dt, desiredSpeed);
        } else {
            newSpeed = Math.max(curSpeed - this.deceleration * dt, desiredSpeed);
        }

        this._vx = Math.cos(this._angle) * newSpeed;
        this._vy = Math.sin(this._angle) * newSpeed;

        this.x += this._vx * dt;
        this.y += this._vy * dt;
    }

    _applyFriction(dt) {
        const decel = this.deceleration * dt;
        const speed = Math.sqrt(this._vx * this._vx + this._vy * this._vy);
        if (speed < decel) { this._vx = 0; this._vy = 0; }
        else {
            const factor = (speed - decel) / speed;
            this._vx *= factor;
            this._vy *= factor;
        }
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    _findPlacement() {
        const m = typeof findModule === 'function' ? findModule('TDPlacement') : null;
        if (m) {
            this._placement = m;
            this._placement._workerBuilder = this;
        }
    }

    _lighten(color, pct) {
        if (!color || !color.startsWith('#')) return color || '#fff';
        try {
            const num = parseInt(color.replace('#', ''), 16);
            const amt = Math.round(2.55 * pct);
            const R = Math.min(255, (num >> 16) + amt);
            const G = Math.min(255, ((num >> 8) & 0xff) + amt);
            const B = Math.min(255, (num & 0xff) + amt);
            return '#' + (0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1);
        } catch { return color; }
    }

    // ── Serialization ─────────────────────────────────────────────────────────

    toJSON() {
        const json = super.toJSON ? super.toJSON() : {};
        json.type           = 'TDWorkerBuilder';
        json.moveSpeed      = this.moveSpeed;
        json.acceleration   = this.acceleration;
        json.deceleration   = this.deceleration;
        json.turnSpeed      = this.turnSpeed;
        json.arrivalRadius  = this.arrivalRadius;
        json.buildRadius    = this.buildRadius;
        json.returnIdleTime = this.returnIdleTime;
        json.workerColor    = this.workerColor;
        json.workerSize     = this.workerSize;
        if (json.enabled !== undefined) json.enabled = this.enabled;
        return json;
    }

    static fromJSON(json) {
        const m = new TDWorkerBuilder();
        m.enabled        = json.enabled        ?? true;
        m.moveSpeed      = json.moveSpeed      ?? 120;
        m.acceleration   = json.acceleration   ?? 280;
        m.deceleration   = json.deceleration   ?? 320;
        m.turnSpeed      = json.turnSpeed      ?? 5.0;
        m.arrivalRadius  = json.arrivalRadius  ?? 14;
        m.buildRadius    = json.buildRadius    ?? 36;
        m.returnIdleTime = json.returnIdleTime ?? 10;
        m.workerColor    = json.workerColor    ?? '#e8c97a';
        m.workerSize     = json.workerSize     ?? 14;
        return m;
    }

    clone() {
        return TDWorkerBuilder.fromJSON(this.toJSON());
    }
}

// ── Register ──────────────────────────────────────────────────────────────────
if (typeof window !== 'undefined') {
    window.TDWorkerBuilder = TDWorkerBuilder;
}
if (typeof Module !== 'undefined' && Module.register) {
    Module.register('TDWorkerBuilder', TDWorkerBuilder);
}